'use client';

/**
 * useScheduleCandidates — 勤務表の候補集合を保持するフック
 *
 * 候補集合は勤務表から導出できる派生データなので、世界線にも Redux にも載せず、ここで持つ。
 *
 * 勤務表が変わったら、前回計算したときの勤務表との差分（diffScheduleCells）を取り、
 * 変わったセルの影響範囲だけを計算し直す。制約・勤務帯・対象スタッフが変わったときだけ
 * 全計算に戻す。
 *
 * 計算は重い（未定セル数 × 候補数 × 盤面全体の制約チェック）ので、worker を注入できる。
 * worker の作り方は bundler 依存なので app 層から createWorker で渡す。渡されなければ
 * 同じ計算を main thread で同期に行う（結果は同じ・体感が変わるだけ）。
 *
 * worker パスは plain 境界を越えるため CandidateRequest（plain DTO）を使う。
 * 同期パスは ScheduleContext を直接組んでドメインロジックを呼ぶ（plain 迂回なし）。
 *
 * 詰みセルの診断（解消案の探索）も同じ worker で受ける。こちらは盤面を総当たりするので
 * 候補集合の計算よりさらに重く、編集のたびには走らせない。人が求めたときだけ
 * diagnoseDeadCell() で依頼する。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  deadCellDiagnosisFromPlain,
  SchedulingTable,
  ScheduleCandidates,
  ConstraintSet,
  StaffPeriodShiftWish,
  Staff,
  AttendanceKind,
  WorkShift,
  WorkingDay,
  WorkingStaffGroup,
  computeAllCandidates,
  recomputeCandidates,
  findRepairsForDeadCell,
  diffScheduleCells,
  dayOffWishReason,
  type DeadCellDiagnosis,
  type ScheduleContext,
} from "@bublys-org/hotel-shift-puzzle-model";
import {
  type CandidateCellRefPlain,
  type CandidateRequest,
} from "./candidateRequest.js";
import { scheduleConstraintsOf } from "../scheduleConstraints.js";
import type {
  CandidateWorkerRequest,
  CandidateWorkerResponse,
} from "./candidateWorkerProtocol.js";

export type UseScheduleCandidatesParams = {
  schedule?: SchedulingTable;
  /** 勤務表ごとの制約集約（未作成なら希望チェックだけ） */
  constraints?: ConstraintSet;
  /** 希望との食い違いも制約として見るか */
  checkShiftWish: boolean;
  wishByStaff: Map<string, StaffPeriodShiftWish>;
  workShifts: WorkShift[];
  staffIds: string[];
  /** 勤務スタッフ群（可能勤務帯で候補を絞る）。群がまだ無い勤務表なら省略 */
  staffGroup?: WorkingStaffGroup;
  /** スタッフ一覧（違反メッセージの名前解決と、休みの形制約の解決に使う） */
  staffList?: readonly Staff[];
  /**
   * 勤怠区分（使う形態だけ）。違反表示の制約リストと同じものを渡す。
   * 休日の区分は休みの候補になり、素の休み（種別なし）は候補から外れる
   */
  attendanceKinds?: readonly AttendanceKind[];
  /** 候補集合 worker を作る（app 層から注入）。省略時は main thread で同期計算する */
  createWorker?: () => Worker;
};

export type ScheduleCandidatesResult = {
  candidates: ScheduleCandidates;
  /** worker の応答待ちか */
  computing: boolean;
  /** 実際に走っている計算経路 */
  mode: "worker" | "sync";
  /**
   * 詰みセルの診断を依頼する（重いので押されたときだけ走る）。
   * 勤務表が変わると結果は破棄される（別の盤面についての診断になってしまうため）。
   */
  diagnoseDeadCell: (cell: CandidateCellRefPlain) => void;
  /** 直近の診断結果。まだ依頼していない・盤面が変わったなら null */
  diagnosis: DeadCellDiagnosis | null;
  /** 診断の応答待ちか */
  diagnosing: boolean;
};

/** 希望と勤怠区分から、候補に加える休みの種別（区分の id）を集める */
function collectDayOffReasons(
  wishByStaff: Map<string, StaffPeriodShiftWish>,
  schedule: SchedulingTable,
  attendanceKinds?: readonly AttendanceKind[],
): string[] | undefined {
  const reasonSet = new Set<string>();
  for (const wish of wishByStaff.values()) {
    for (const day of schedule.workingDays()) {
      const wishes = wish.wishesOn(day);
      for (const key of Object.keys(wishes)) {
        const reason = dayOffWishReason(key);
        if (reason) reasonSet.add(reason);
      }
    }
  }
  if (attendanceKinds) {
    for (const kind of attendanceKinds) {
      if (kind.category === "dayOff") reasonSet.add(kind.id);
    }
  }
  return reasonSet.size > 0 ? [...reasonSet] : undefined;
}

/** 同期パス用: ドメインオブジェクトから直接 ScheduleContext を組む（plain 迂回なし） */
function buildScheduleContext(
  params: Required<Pick<UseScheduleCandidatesParams,
    "schedule" | "workShifts" | "staffIds" | "wishByStaff"
  >> & Pick<UseScheduleCandidatesParams,
    "constraints" | "staffGroup" | "staffList" | "attendanceKinds"
  >,
  dayOffReasons: string[] | undefined,
  excludePlainDayOff?: boolean,
): ScheduleContext {
  return {
    schedule: params.schedule,
    workShifts: params.workShifts,
    staffIds: params.staffIds,
    dayOffReasons,
    excludePlainDayOff,
    constraints: scheduleConstraintsOf({
      constraintSet: params.constraints,
      workShifts: params.workShifts,
      wishByStaff: params.wishByStaff,
      staffGroup: params.staffGroup,
      staffList: params.staffList,
      attendanceKinds: params.attendanceKinds,
    }),
  };
}

/** worker パス用: plain DTO を組み立てる */
function buildWorkerRequest(
  params: Required<Pick<UseScheduleCandidatesParams,
    "schedule" | "workShifts" | "staffIds" | "wishByStaff" | "checkShiftWish"
  >> & Pick<UseScheduleCandidatesParams,
    "constraints" | "staffGroup" | "attendanceKinds"
  >,
  dayOffReasons: string[] | undefined,
  excludePlainDayOff: boolean,
  reusable: { candidates: ScheduleCandidates } | null,
  changed: { staffId: string; day: WorkingDay }[] | undefined
): CandidateRequest {
  return {
    schedule: params.schedule.toPlain(),
    staffIds: params.staffIds,
    workShifts: params.workShifts.map((w) => w.state),
    constraints: params.constraints?.toPlain() ?? null,
    wishes: [...params.wishByStaff.values()].map((w) => w.toPlain()),
    staffGroup: params.staffGroup?.toPlain() ?? null,
    attendanceKinds: params.attendanceKinds?.map((k) => k.state),
    dayOffReasons,
    excludePlainDayOff,
    previous: reusable?.candidates.toPlain(),
    changed: changed?.map((cell) => ({
      staffId: cell.staffId,
      dayKey: cell.day.key,
    })),
  };
}

export function useScheduleCandidates({
  schedule,
  constraints,
  checkShiftWish,
  wishByStaff,
  workShifts,
  staffIds,
  staffGroup,
  staffList,
  attendanceKinds,
  createWorker,
}: UseScheduleCandidatesParams): ScheduleCandidatesResult {
  const [candidates, setCandidates] = useState(() => ScheduleCandidates.empty(""));
  const [computing, setComputing] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [diagnosis, setDiagnosis] = useState<DeadCellDiagnosis | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);

  /** 今の candidates を計算したときの勤務表（差分の基準） */
  const baselineRef = useRef<{
    schedule: SchedulingTable;
    candidates: ScheduleCandidates;
  } | null>(null);
  const requestIdRef = useRef(0);
  const diagnoseIdRef = useRef(0);
  /** 直近に投げた依頼の素材（worker 用 plain）。診断は同じ素材を使い回す */
  const lastRequestRef = useRef<CandidateRequest | null>(null);
  /** 直近の ScheduleContext（同期パス用）。診断で使い回す */
  const lastContextRef = useRef<ScheduleContext | null>(null);
  const requestScheduleRef = useRef(new Map<number, SchedulingTable>());
  const workerRef = useRef<Worker | null>(null);

  // 応答の取り込み。連番が最新でないものは古い計算結果なので捨てる。
  const acceptRef = useRef<(response: CandidateWorkerResponse) => void>(() => undefined);
  acceptRef.current = (response: CandidateWorkerResponse) => {
    if (response.kind === "diagnose") {
      if (response.requestId !== diagnoseIdRef.current) return;
      setDiagnosis(deadCellDiagnosisFromPlain(response.diagnosis));
      setDiagnosing(false);
      return;
    }
    const { requestId, candidates: plain } = response;
    if (requestId !== requestIdRef.current) return;
    const requested = requestScheduleRef.current.get(requestId);
    requestScheduleRef.current.clear();
    const next = ScheduleCandidates.fromPlain(plain);
    if (requested) baselineRef.current = { schedule: requested, candidates: next };
    setCandidates(next);
    setComputing(false);
  };

  useEffect(() => {
    if (!createWorker) return;
    let worker: Worker;
    try {
      worker = createWorker();
    } catch (error) {
      console.warn("候補集合 worker を作れませんでした。同期計算に切り替えます。", error);
      return;
    }
    workerRef.current = worker;
    setWorkerReady(true);
    worker.onmessage = (event: MessageEvent<CandidateWorkerResponse>) =>
      acceptRef.current(event.data);
    return () => {
      worker.terminate();
      workerRef.current = null;
      setWorkerReady(false);
    };
  }, [createWorker]);

  // 制約・勤務帯・対象スタッフ・希望・可能勤務帯のいずれかが変わったら全計算に戻すための識別子。
  const contextVersion = useMemo(
    () => ({}),
    [constraints, workShifts, staffIds, checkShiftWish, wishByStaff, staffGroup]
  );
  const lastContextVersionRef = useRef<object | null>(null);
  const lastSignatureRef = useRef<string | null>(null);
  const lastTargetRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (!schedule) {
      baselineRef.current = null;
      setCandidates(ScheduleCandidates.empty(""));
      return;
    }

    const contextChanged = lastContextVersionRef.current !== contextVersion;
    lastContextVersionRef.current = contextVersion;

    const baseline = baselineRef.current;
    const reusable =
      !contextChanged && baseline && baseline.schedule.id === schedule.id
        ? baseline
        : null;
    const changed = reusable
      ? diffScheduleCells(reusable.schedule, schedule)
      : undefined;

    const dayOffReasons = collectDayOffReasons(wishByStaff, schedule, attendanceKinds);
    const excludePlainDayOff = !!(attendanceKinds && attendanceKinds.length > 0);

    const target = workerRef.current;

    if (target) {
      // --- worker パス: plain DTO を組んで worker に送る ---
      const request = buildWorkerRequest(
        { schedule, workShifts, staffIds, wishByStaff, checkShiftWish, constraints, staffGroup, attendanceKinds },
        dayOffReasons,
        excludePlainDayOff,
        reusable,
        changed
      );

      const signature = JSON.stringify([
        request.schedule,
        request.staffIds,
        request.workShifts,
        request.constraints,
        request.wishes,
        request.staffGroup,
        request.attendanceKinds,
      ]);
      if (signature === lastSignatureRef.current && target === lastTargetRef.current) {
        return;
      }
      lastSignatureRef.current = signature;
      lastTargetRef.current = target;

      const requestId = ++requestIdRef.current;
      requestScheduleRef.current.set(requestId, schedule);
      lastRequestRef.current = request;
      lastContextRef.current = null;
      setDiagnosis(null);
      setDiagnosing(false);
      setComputing(true);
      const message: CandidateWorkerRequest = { kind: "candidates", requestId, request };
      target.postMessage(message);
    } else {
      // --- 同期パス: ScheduleContext を直接組んで計算（plain 迂回なし） ---
      const ctx = buildScheduleContext(
        { schedule, workShifts, staffIds, wishByStaff, constraints, staffGroup, staffList, attendanceKinds },
        dayOffReasons,
        excludePlainDayOff
      );

      // 同期パスの重複歯止め（signature は plain にせず JSON で比較）
      const signature = JSON.stringify([
        schedule.toPlain(),
        staffIds,
        workShifts.map((w) => w.state),
        constraints?.toPlain() ?? null,
        [...wishByStaff.values()].map((w) => w.toPlain()),
        staffGroup?.toPlain() ?? null,
        attendanceKinds?.map((k) => k.state) ?? null,
      ]);
      if (signature === lastSignatureRef.current && target === lastTargetRef.current) {
        return;
      }
      lastSignatureRef.current = signature;
      lastTargetRef.current = target;

      const requestId = ++requestIdRef.current;
      requestScheduleRef.current.set(requestId, schedule);
      lastRequestRef.current = null;
      lastContextRef.current = ctx;
      setDiagnosis(null);
      setDiagnosing(false);

      let next: ScheduleCandidates;
      if (reusable && changed) {
        next = recomputeCandidates(reusable.candidates, ctx, changed);
      } else {
        next = computeAllCandidates(ctx);
      }
      baselineRef.current = { schedule, candidates: next };
      setCandidates(next);
    }
  }, [
    schedule,
    contextVersion,
    staffIds,
    workShifts,
    constraints,
    checkShiftWish,
    wishByStaff,
    staffGroup,
    attendanceKinds,
  ]);

  const diagnoseDeadCell = useCallback((cell: CandidateCellRefPlain) => {
    const requestId = ++diagnoseIdRef.current;
    setDiagnosing(true);

    const worker = workerRef.current;
    if (worker) {
      const request = lastRequestRef.current;
      if (!request) return;
      const message: CandidateWorkerRequest = {
        kind: "diagnose",
        requestId,
        request,
        deadCell: cell,
      };
      worker.postMessage(message);
      return;
    }

    // 同期パス: ScheduleContext から直接診断
    const ctx = lastContextRef.current;
    if (!ctx) return;
    const result = findRepairsForDeadCell(ctx, {
      staffId: cell.staffId,
      day: WorkingDay.fromKey(cell.dayKey),
    });
    setDiagnosis(result);
    setDiagnosing(false);
  }, []);

  return {
    candidates,
    computing,
    mode: workerReady ? "worker" : "sync",
    diagnoseDeadCell,
    diagnosis,
    diagnosing,
  };
}
