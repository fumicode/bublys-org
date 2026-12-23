'use client';
/**
 * 勤務表の「制約」と「シフトコマンド」の 2 枚を動かすもの。
 *
 * 2 枚は勤務表の中（表の上の段）にも、勤務表のまわりの別の泡にも置ける。どこに置いても
 * 同じ勤務表・同じ選択・同じメッセージを見るように、要るものは全部ここで勤務表 ID から引く
 * （泡は別々の React の木に描かれるので、勤務表の中の状態を props で配れない）。
 * 選択とメッセージは勤務表の作業台（`scheduleWorkbench.ts`）で分け合う。
 *
 * 呼ぶ側は `ScheduleWorld` の中で呼ぶこと（制約・勤務帯は勤務表の世界から読む）。
 */
import { useCallback, useMemo } from "react";
import {
  ConstraintSet,
  ConfirmedSchedule,
  AttendanceKindSet,
  SchedulingTable,
  StaffPeriodShiftWish,
  WorkShiftSet,
  fulfillWishesStep,
  makeMinDayOffStep,
  makeResolveAmbiguousLeaderSlotsStep,
  makeSatisfyLeaderRulesStep,
  AUTO_SHIFT_STEPS,
  type AutoShiftStep,
  ShiftVocabulary,
} from "@bublys-org/hotel-shift-puzzle-model";
import { useAppStore } from "@bublys-org/state-management";
import { shiftColorOfNames } from "../ui/ScheduleConstraintsBar.js";
import { useIsAbsent, useObject, useObjects } from "../objects/repository.js";
import { growScope, localScopeId, runCandidateBranches } from "../objects/commit.js";
import { autoShiftLimitsOf, runAutoShiftStep } from "./autoShift.js";
import { DAY_OFF_CANDIDATE_COUNT, resolvedDayOffStyleOf, scheduleConstraintsOf } from "./scheduleConstraints.js";
import { prioritizeStaffByStars } from "./starPriority.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { inheritedScoresOf, precedingConfirmedOf } from "./precedingMonth.js";
import { useWorkingStaff } from "./workingStaff.js";
import { recordConstraintEdit, recordScheduleMutation } from "./recordScheduleEdit.js";
import { useScheduleMessage, useScheduleSelection } from "./scheduleWorkbench.js";
import {
  CONFIRMED_SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  ATTENDANCE_KIND_SET_TYPE,
  SCHEDULE_TYPE,
  STAFF_SHIFT_WISH_TYPE,
  WORKSHIFT_SET_TYPE,
} from "../objects/hotelObjects.js";

/** 新しい責任者ルールの一意キーを生成する。 */
const newLeaderRuleKey = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `leader-${Date.now()}`;

export type SchedulePanelsOptions = {
  scheduleId?: string;
  /** 制約1つぶんのバブル URL を作る。制約のアイコンはこれで開く */
  bubbleUrlOf?: (
    kind: "leaderRule" | "shiftInterval" | "limit" | "affinity" | "personal",
    key: string
  ) => string;
  /** 責任者ルールを追加したあと、その編集バブルを開く。渡すと「＋」が有効になる */
  onOpenRule?: (ruleKey: string) => void;
  /** 世界線ビューを開く。解決案を作ったあとに開く */
  onOpenWorldLine?: () => void;
};

export const useSchedulePanels = ({
  scheduleId,
  bubbleUrlOf,
  onOpenRule,
  onOpenWorldLine,
}: SchedulePanelsOptions) => {
  const store = useAppStore();
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);
  const { staffList, group: staffGroup } = useWorkingStaff(scheduleId);
  const workShiftSet = useObject<WorkShiftSet>(WORKSHIFT_SET_TYPE, scheduleId);
  const workShifts = useMemo(() => workShiftSet?.shifts ?? [], [workShiftSet]);
  const attendanceKindSet = useObject<AttendanceKindSet>(ATTENDANCE_KIND_SET_TYPE, scheduleId);
  const attendanceKinds = useMemo(() => attendanceKindSet?.kinds, [attendanceKindSet]);
  const allWishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const constraints = useObject<ConstraintSet>(CONSTRAINT_SET_TYPE, scheduleId);
  /**
   * 「制約が本当に無い」か。**読んだのと同じスコープ**を見る。別のスコープ（グローバル台帳）を見ると、
   * 過去のノードへ時間移動したときに「読み込み中です」が永久に解けず、そこから編集できなくなる
   */
  const constraintsAbsent = useIsAbsent(CONSTRAINT_SET_TYPE, scheduleId);
  const leaderRules = useMemo(() => constraints?.leaderRules ?? [], [constraints]);
  // 表示用の空セット（保存はしない。保存の起点は constraintsBase が「本当に無い」と確かめてから作る）
  const barConstraintSet = useMemo(
    () => constraints ?? ConstraintSet.empty(scheduleId ?? ""),
    [constraints, scheduleId],
  );

  const { selectedStaffIds, setSelectedStaffIds } = useScheduleSelection(scheduleId);
  const [message, setMessage] = useScheduleMessage(scheduleId);

  // 責任者バッジのクリック: そのルールの担当者を選択に足す（全員入っていれば外す＝トグル）
  const selectRuleStaff = useCallback(
    (ids: string[]) =>
      setSelectedStaffIds((prev) => {
        const next = new Set(prev);
        const allIn = ids.length > 0 && ids.every((id) => next.has(id));
        if (allIn) ids.forEach((id) => next.delete(id));
        else ids.forEach((id) => next.add(id));
        return next;
      }),
    [setSelectedStaffIds],
  );

  // 🧲クリック: その人の相性ペア全員を選択に足す（全員入っていれば外す＝トグル）
  const selectAffinityStaff = useCallback(
    (staffId: string) => {
      const visible = new Set(staffList.map((s) => s.id));
      const peerIds = new Set<string>();
      for (const rule of barConstraintSet.affinityRules) {
        if (!rule.involves(staffId)) continue;
        const peerId = rule.peerOf(staffId);
        if (peerId && visible.has(peerId)) peerIds.add(peerId);
      }
      if (peerIds.size === 0) return;
      selectRuleStaff([staffId, ...peerIds]);
    },
    [staffList, barConstraintSet, selectRuleStaff],
  );

  // 自動シフトの操作対象（subset）: 選択があればその人たち、無ければ全員。並び順は勤務表順を保つ
  const subsetStaff = useMemo(
    () =>
      selectedStaffIds.size > 0 ? staffList.filter((s) => selectedStaffIds.has(s.id)) : staffList,
    [staffList, selectedStaffIds],
  );
  const selectedCount = useMemo(
    () => staffList.filter((s) => selectedStaffIds.has(s.id)).length,
    [staffList, selectedStaffIds],
  );

  // 操作対象に関係する責任者ルール（メンバー全員が subset に含まれるものだけ）＝解決案生成が解く制約
  const relevantRules = useMemo(() => {
    const idSet = new Set(subsetStaff.map((s) => s.id));
    return leaderRules.filter(
      (r) => r.leaderStaffIds.length > 0 && r.leaderStaffIds.every((id) => idSet.has(id)),
    );
  }, [leaderRules, subsetStaff]);
  const candidateLabel = useMemo(() => {
    const names = relevantRules.map((r) => r.label);
    return names.length > 0 ? `「${names.join("・")}」解決案生成` : "解決案生成";
  }, [relevantRules]);

  // 名前は絞り込み前の全スタッフから引く（部署フィルタで責任者が消えても名前を解決できるように）
  const nameOf = useMemo(() => {
    const map = new Map(staffList.map((s) => [s.id, s.name]));
    return (id: string) => map.get(id) ?? id;
  }, [staffList]);
  const shiftColorOf = useMemo(() => shiftColorOfNames(workShifts), [workShifts]);

  // 勤務表の言葉。希望はここで id で指す形にそろえて引く（古い記録の読み替え）
  const vocabulary = useMemo(
    () => ShiftVocabulary.of(workShifts, attendanceKinds ?? []),
    [workShifts, attendanceKinds]
  );
  const wishByStaff = useMemo(
    () => (schedule ? wishesOfPeriod(allWishes, schedule.period, vocabulary) : new Map<string, StaffPeriodShiftWish>()),
    [allWishes, schedule, vocabulary],
  );
  // 表の違反・自動シフトと同じ制約リスト（scheduleConstraintsOf の 1 箇所で組む）
  const allConstraints = useMemo(
    () => scheduleConstraintsOf({ constraintSet: constraints, workShifts, wishByStaff, staffGroup, attendanceKinds, staffList }),
    [workShifts, constraints, wishByStaff, staffGroup, attendanceKinds, staffList],
  );
  // その人がこの勤務表で使う休みの形（表と同じ引き方：制約セットの個人オーバーライド → その人の既定値）
  const dayOffStyleOf = useMemo(
    () => resolvedDayOffStyleOf(constraints, staffList),
    [constraints, staffList],
  );
  const limits = useMemo(() => autoShiftLimitsOf(constraints), [constraints]);
  const { minDayOff, maxDayOffPerDay: maxPerDay } = limits;

  // 前月の確定版から引き継いだ★（スイッチがオンのときだけ自動シフトの優先度に使う）
  const allReports = useObjects<ConfirmedSchedule>(CONFIRMED_SCHEDULE_TYPE);
  const precedingConfirmed = useMemo(
    () => (schedule ? precedingConfirmedOf(allReports, schedule) : undefined),
    [allReports, schedule],
  );
  const priorityStars = constraints?.useStarPriority
    ? inheritedScoresOf(schedule?.precedingTail, precedingConfirmed)
    : undefined;

  /**
   * 制約を編集するときの起点。まだ作られていないときだけ空の制約から始める。
   * 読めない理由が「メモリから追い出された」なら空から始めない（中身を消して保存してしまう）。
   */
  const constraintsBase = (): ConstraintSet | undefined => {
    if (constraints) return constraints;
    if (!scheduleId) return undefined;
    if (!constraintsAbsent) {
      setMessage("制約を読み込み中です。少し待ってからもう一度お試しください。");
      return undefined;
    }
    return ConstraintSet.empty(scheduleId);
  };

  // 責任者ルールを後から追加し、その場で編集バブルを開く。人の集合と時間帯はそこで編集する
  const handleAddRule = () => {
    if (!scheduleId) return;
    const key = newLeaderRuleKey();
    const base = constraintsBase();
    if (!base) return;
    const next = base.addRule({
      key,
      label: "新責任者",
      shiftId: workShifts[0]?.id ?? "",
      leaderStaffIds: [],
      minCount: 1,
    });
    recordConstraintEdit(store, { schedule, nextConstraints: next });
    onOpenRule?.(key);
  };

  // 自動シフト：操作対象（subset）だけを staffList として渡す → ステップが subset 限定になる。
  // ★が高い人を先に処理する。並び順が効くステップを実行したときだけ、優先したことを伝える
  const handleRunStep = (step: AutoShiftStep) => {
    if (!schedule) return;
    const { staffList: prioritizedStaff, note: priorityNote } = prioritizeStaffByStars(subsetStaff, priorityStars);
    const result = runAutoShiftStep(step, {
      schedule,
      staffList: prioritizedStaff,
      workShifts,
      wishByStaff,
      staffGroup,
      dayOffStyleOf,
      constraints: allConstraints,
      ...limits,
    });
    recordScheduleMutation(store, { schedule, transform: () => result.schedule });
    const note = step.grantsDayOffInStaffOrder ? priorityNote : null;
    setMessage([`${step.label}: ${result.message}`, note].filter(Boolean).join("\n"));
  };

  // 完成案の複数生成：世界線比較ツール。生成後は世界線ビューへ誘導する
  const handleGenerateCandidates = () => {
    if (!scheduleId || !schedule) return;
    const { staffList: prioritizedStaff, note: priorityNote } = prioritizeStaffByStars(subsetStaff, priorityStars);
    const scopeId = localScopeId(SCHEDULE_TYPE, scheduleId);
    const STEP_COUNT = 4;

    const makeOnPlace = (commandGroupId: string, stepIndex: number, stepLabel: string) => {
      let first = true;
      return (sched: SchedulingTable) => {
        growScope(store, scopeId, { save: [{ type: SCHEDULE_TYPE, obj: sched }] }, {
          commandGroupId,
          commandStepIndex: stepIndex,
          commandStepCount: STEP_COUNT,
          ...(first ? { intentLabel: stepLabel } : {}),
        });
        first = false;
      };
    };

    const commonParams = {
      staffList: prioritizedStaff,
      workShifts,
      wishByStaff,
      staffGroup,
      dayOffStyleOf,
      constraints: allConstraints,
      ...limits,
    };

    runCandidateBranches(store, scopeId, SCHEDULE_TYPE, schedule, DAY_OFF_CANDIDATE_COUNT, (phase, commandGroupId) => {
      let s = schedule;
      s = runAutoShiftStep(fulfillWishesStep, {
        ...commonParams, schedule: s, onPlace: makeOnPlace(commandGroupId, 0, fulfillWishesStep.label),
      }).schedule;

      const satisfyStep = makeSatisfyLeaderRulesStep(relevantRules, leaderRules);
      const leaderFill = runAutoShiftStep(satisfyStep, {
        ...commonParams, schedule: s, onPlace: makeOnPlace(commandGroupId, 1, satisfyStep.label),
      });
      s = leaderFill.schedule;

      const dayOffStep = makeMinDayOffStep(minDayOff, { maxPerDay, phase });
      s = runAutoShiftStep(dayOffStep, {
        ...commonParams, schedule: s, onPlace: makeOnPlace(commandGroupId, 2, dayOffStep.label),
      }).schedule;

      const resolveStep = makeResolveAmbiguousLeaderSlotsStep(leaderFill.ambiguousLeaderSlots ?? [], { phase });
      s = runAutoShiftStep(resolveStep, {
        ...commonParams, schedule: s, onPlace: makeOnPlace(commandGroupId, 3, resolveStep.label),
      }).schedule;

      return `案${phase + 1}`;
    });
    // 完成案は「月◯日休む」まで入れるので、並び順が休みの優先に効いている
    setMessage(
      [
        `世界線に比較用の完成案を${DAY_OFF_CANDIDATE_COUNT}つ置きました。世界線ビューで枝を切り替えて見比べてください。`,
        priorityNote,
      ]
        .filter(Boolean)
        .join("\n"),
    );
    onOpenWorldLine?.();
  };

  return {
    /** 勤務表（題名に期を出すため） */
    schedule,
    /** `ScheduleConstraintsBar` にそのまま渡す */
    constraintsBar: {
      constraintSet: barConstraintSet,
      nameOf,
      shiftColorOf,
      shiftLabelOf: (shiftId: string) => vocabulary.shiftLabelOf(shiftId),
      onSelectRule: selectRuleStaff,
      selectedStaffIds,
      bubbleUrlOf,
      onAddRule: scheduleId && onOpenRule ? handleAddRule : undefined,
      onSelectAffinity: selectAffinityStaff,
    },
    /** `ShiftCommandsBar` にそのまま渡す */
    commandsBar: {
      targetCount: subsetStaff.length,
      selectedCount,
      onClearSelection: selectedCount > 0 ? () => setSelectedStaffIds(new Set()) : undefined,
      steps: AUTO_SHIFT_STEPS,
      onRunStep: handleRunStep,
      onGenerateCandidates: handleGenerateCandidates,
      candidateLabel,
      candidateTitle: `この ${subsetStaff.length} 名について「毎日 責任者が入る＋全員 月${minDayOff}日休む（1日${maxPerDay}人まで）」完成案を ${DAY_OFF_CANDIDATE_COUNT} つくり、それぞれ別の世界線に書いて見比べます。`,
      message,
      onCloseMessage: () => setMessage(null),
    },
    /** 表の責任者バッジからも同じ選択を動かす */
    selectRuleStaff,
    /** 表の🧲からも同じ選択を動かす */
    selectAffinityStaff,
  };
};
