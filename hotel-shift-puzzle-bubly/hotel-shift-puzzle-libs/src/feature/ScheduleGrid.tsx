'use client';

import { FC, HTMLAttributes, Ref, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import {
  ObjectView,
  useKeyBindings,
  BubblesContext,
  isSmallScreen,
} from "@bublys-org/bubbles-ui";
import GroupWorkOutlinedIcon from "@mui/icons-material/GroupWorkOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import {
  WorkShiftSet,
  SchedulingTable,
  DailyReservationInfo,
  StaffPeriodShiftWish,
  ConstraintSet,
  ConfirmedSchedule,
  AttendanceKindSet,
  type SchedulePeriod,
  fulfillWishesStep,
  makeSatisfyLeaderRulesStep,
  makeResolveAmbiguousLeaderSlotsStep,
  makeMinDayOffStep,
  WorkingDay,
  dayOffReasonOf as readDayOffReason,
  dayOffReasonText,
  AUTO_SHIFT_STEPS,
  type AutoShiftStep,
  type ScheduleRepair,
  type ShiftCell,
} from "@bublys-org/hotel-shift-puzzle-model";
import { useAppStore } from "@bublys-org/state-management";
import { ScheduleGridView } from "../ui/ScheduleGridView.js";
import { staffProfileResolver, useGlobalStaffById } from "./staffProfile.js";
import { useIsNarrow } from "../ui/useIsNarrow.js";
import type { CellChange, CellSelection } from "../ui/schedule-grid/types.js";
import {
  ScheduleConstraintsBar,
  shiftColorOfNames,
} from "../ui/ScheduleConstraintsBar.js";
import { ShiftCommandsBar } from "../ui/ShiftCommandsBar.js";
import { InheritanceView } from "../ui/InheritanceView.js";
import { DeadCellDiagnosisView } from "../ui/DeadCellDiagnosisView.js";
import {
  useObjects,
  useObject,
  useObjectRepo,
  useIsAbsent,
} from "../objects/repository.js";
import { runCandidateBranches, growScope, localScopeId } from "../objects/commit.js";
import {
  autoShiftLimitsOf,
  dayOffStyleResolver,
  decodeWishForStaff,
  runAutoShiftStep,
} from "./autoShift.js";
import { suggestNextUndecided } from "./shiftSuggestion/index.js";
import {
  useScheduleCandidates,
  orderForcedCells,
  nextForcedCellAfter,
} from "./candidates/index.js";
import { scheduleConstraintsOf, DAY_OFF_CANDIDATE_COUNT } from "./scheduleConstraints.js";
import { prioritizeStaffByStars } from "./starPriority.js";
import { buildReview } from "./buildReview.js";
import { useStore } from "./useStore.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { dayNotesOf } from "./rokuyoNote.js";
import { useKoyomiColumnBook } from "./KoyomiColumnContext.js";
import {
  captureInheritance,
  confirmedAtOf,
  inheritedScoresOf,
  pendingInheritanceOf,
  precedingConfirmedOf,
} from "./precedingMonth.js";
import { versionLabelFor } from "./versionLabel.js";
import { useConfirmedVersion } from "./confirmedVersion.js";
import { useScheduleHistory } from "./useScheduleHistory.js";
import { scheduleUndoBindings } from "./scheduleWorldLineKeys.js";
import { useCellClipboard } from "./cellClipboard/useCellClipboard.js";
import { useWorkingStaff } from "./workingStaff.js";
import {
  recordSetCell,
  recordSetCells,
  recordScheduleMutation,
  recordConstraintEdit,
} from "./recordScheduleEdit.js";
import {
  WORKSHIFT_SET_TYPE,
  ATTENDANCE_KIND_SET_TYPE,
  SCHEDULE_TYPE,
  WORKING_STAFF_GROUP_TYPE,
  SCHEDULE_RESERVATION_INFO_TYPE,
  CONSTRAINT_SET_TYPE,
  CONFIRMED_SCHEDULE_TYPE,
  STAFF_SHIFT_WISH_TYPE,
  getConstraintConfigDeserializer,
} from "../objects/hotelObjects.js";
import {
  SHIFT_WISH_MONTH_VIEW_TYPE,
  SCHEDULE_WORLD_LINE_VIEW_TYPE,
  SCHEDULE_WORLD_LINE_TREE_VIEW_TYPE,
  SHIFT_EXCEL_VIEW_TYPE,
} from "../ui/viewObjectTypes.js";
import { ScheduleWorld } from "./ScheduleWorld.js";

type ScheduleGridProps = {
  scheduleId?: string;
  /**
   * 世界線ビューを開く。候補集合を作ったあとの自動展開と、左下ボタンのダブルクリックの両方で使う。
   * 世界線ビューは勤務表に1つあれば足りるので、すでに開いていれば開かずに最前面へ出すのは
   * 開く側（app 層）の責務。
   */
  onOpenWorldLine?: () => void;
  /**
   * 各アクションバブルの URL（data-url アンカー用）。ボタンを UrledPlace で包むと、
   * そのボタンから link bubble が伸びる。openBubble する URL と一致させる。
   * URL スキームは app 層の関心事なので注入で受ける。
   */
  worldLineUrl?: string;
  treeUrl?: string;
  workingStaffUrl?: string;
  /**
   * この勤務表の月のシフト希望一覧（回収状況）バブルの URL を作る（年月を渡す）。
   * 年月は勤務表が持っているので、ここでビルダーとして受けて呼ぶ。
   */
  shiftWishesUrl?: (period: SchedulePeriod) => string;
  /**
   * 稼働日詳細バブルの URL を作る（稼働日キーを渡す）。URL スキームは app 層の関心事なので
   * バブルルート側から注入してもらう。グリッドはこれを ObjectView に渡すだけ。
   */
  dayBubbleUrl?: (dayKey: string) => string;
  /** 違反バブルの URL を作る（違反 key を渡す）。同上・app 層から注入。 */
  violationBubbleUrl?: (violationKey: string) => string;
  /**
   * 予約状況（宿泊人数・部屋数）編集バブルの URL。渡すと日付ヘッダの上に予約行を出し、
   * ダブルクリックでこの URL のバブルを開く。URL スキームは app 層の関心事なので注入で受ける。
   */
  reservationInfoUrl?: string;
  /** Excel入出力バブルの URL。渡すとフッターに Excel ボタンを出す。 */
  shiftExcelUrl?: string;
  /**
   * 制約1つぶんのバブル URL を作る。上部ルール行の全アイコンがこれで開く。
   * URL スキームは app 層の関心事なので、種類とキーだけ渡して作ってもらう。
   */
  bubbleUrlOf?: (
    kind: "leaderRule" | "shiftInterval" | "limit" | "affinity",
    key: string
  ) => string;
  /**
   * スタッフ名から開くスタッフ詳細バブルの URL を作る（staffId を渡す）。この勤務表の文脈を
   * 持った URL を渡すと、詳細にこの勤務表の前月の振り返りが出る。同上・app 層から注入。
   */
  staffBubbleUrl?: (staffId: string) => string;
  /**
   * 責任者ルールを追加したあと、その編集バブルを開くハンドラ（ロールキーを渡す）。
   * 渡すと「＋ 責任者ルールを追加」が有効になる。URL/開き方は app 層の関心事なので注入で受ける。
   */
  onOpenRule?: (ruleKey: string) => void;
  /**
   * 候補集合を計算する worker を作る。worker の作り方は bundler 依存なので app 層から
   * 注入する（URL スキームと同じ流儀）。渡さなければ main thread で同期計算する。
   */
  createCandidatesWorker?: () => Worker;
  /** 振り返りバブルの URL（data-url アンカー用）。「振り返りを開く」ボタンから link bubble が伸びる */
  reviewUrl?: string;
  /** 振り返りバブルを開く。確定後に自動で開くときもこれを使う */
  onOpenReview?: () => void;
  /** 前月の振り返りバブルの URL を作る（前月の勤務表IDを渡す）。引き継ぎ欄から開く */
  precedingReviewUrl?: (scheduleId: string) => string;
};

/** 新しい責任者ルールの一意キーを生成する。 */
const newLeaderRuleKey = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `leader-${Date.now()}`;

/**
 * 勤務表グリッド。セル編集・自動ステップ等は recordScheduleEdit 経由で
 * この勤務表の世界線に記録する。
 */
const ScheduleGridBody: FC<ScheduleGridProps> = ({
  scheduleId,
  onOpenWorldLine,
  worldLineUrl,
  treeUrl,
  workingStaffUrl,
  shiftWishesUrl,
  dayBubbleUrl,
  violationBubbleUrl,
  bubbleUrlOf,
  staffBubbleUrl,
  reservationInfoUrl,
  shiftExcelUrl,
  onOpenRule,
  createCandidatesWorker,
  reviewUrl,
  onOpenReview,
  precedingReviewUrl,
}) => {
  const store = useAppStore();
  const { scope } = useScheduleHistory();
  // Ctrl/Cmd+Z で世界線を1つ戻す・Shift 付きで進む（世界線ビューと同じ割り当て。#165）。
  // セルを打っている途中はグリッドが data-text-editing を付けるので奪わない（打ち込みの取り消しになる）
  useKeyBindings(scheduleUndoBindings(scope));
  const apex = scope.graph.getApex();
  const [autoMessage, setAutoMessage] = useState<string | null>(null);

  // ★ 狭い表示（スマホなど）では表が主役。
  //   - 表の上の段（シフト希望・参照レポート・制約・シフトコマンド）は1行に畳み、押したときだけ
  //     開く。畳むのは、このバブルの幅が狭いとき**か、画面が小さいとき**（横持ちは幅があっても
  //     高さが無く、上の段だけで画面が埋まる）
  //   - 表のスタッフ列を細くする（compact）のは、このバブルの幅が狭いときだけ（useIsNarrow）
  const { ref: containerRef, narrow } = useIsNarrow<HTMLDivElement>();
  const { pageSize } = useContext(BubblesContext);
  const foldPanels = narrow || (!!pageSize && isSmallScreen(pageSize));
  const [panelsOpen, setPanelsOpen] = useState(false);
  const showPanels = !foldPanels || panelsOpen;
  // キーボードのカーソル（スタッフ行のセル or 必要人数のセル。カーソルは1つ）
  const [cellSelection, setCellSelection] = useState<CellSelection | null>(null);
  // 勤務表の行＝この勤務表で働く人たち（勤務スタッフ群）。世界に居るスタッフ全員ではない。
  const { staffList, group: staffGroup } = useWorkingStaff(scheduleId);
  // 候補集合は勤務表の全行について計算する（表示のフィルタとは無関係）
  const staffIds = useMemo(() => staffList.map((s) => s.id), [staffList]);
  // この勤務表の勤務帯セット（id=scheduleId）。開始時刻昇順の勤務帯を得る。
  const workShiftSet = useObject<WorkShiftSet>(WORKSHIFT_SET_TYPE, scheduleId);
  const workShifts = useMemo(() => workShiftSet?.shifts ?? [], [workShiftSet]);
  // 稼働日ごとの予約状況（宿泊人数・部屋数）。未作成なら undefined（予約行は空表示）。
  const reservationInfo = useObject<DailyReservationInfo>(
    SCHEDULE_RESERVATION_INFO_TYPE,
    scheduleId
  );
  const allWishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);
  // storeId は人に見せない。見せるのは店舗の名前（記録が無ければ ID のまま）
  const resolvedStore = useStore(schedule?.storeId);
  const storeName = resolvedStore?.name ?? "";
  // この勤務表の勤怠区分セット（行政版で使う。AttendanceKindSet から希望表示・ドロップダウンを導出）
  const attendanceKindSet = useObject<AttendanceKindSet>(ATTENDANCE_KIND_SET_TYPE, scheduleId);
  const attendanceKinds = useMemo(() => attendanceKindSet?.kinds, [attendanceKindSet]);

  // 行政版: そのスタッフが入れる勤怠区分の ID（ドロップダウンのフィルタに使う）
  const allowedAttendanceKindIdsOf = useMemo(() => {
    if (!attendanceKinds || attendanceKinds.length === 0 || !staffGroup) return undefined;
    return (staffId: string) => staffGroup.allowedShiftIdsOf(staffId);
  }, [attendanceKinds, staffGroup]);

  // ----- 部署フィルタ / グルーピング状態 -----
  const [groupByDept, setGroupByDept] = useState(false);
  // 日付の見出しに六曜を添えるか（見え方の切り替え。ドメインのデータは変わらない。既定は切る）
  const [showRokuyo, setShowRokuyo] = useState(false);
  // 繁忙日設定モード（オンのとき日付ヘッダのクリックで繁忙日をトグルできる）
  const [busyDayMode, setBusyDayMode] = useState(false);
  // こよみバブリのカテゴリ列（Context から受け取る。app.tsx が Provider を置く）
  const koyomiCtx = useKoyomiColumnBook();
  const columnBook = koyomiCtx?.columnBook;
  const [deptFilter, setDeptFilter] = useState<string>(""); // "" = 全部署

  // ----- 抽出のためのスタッフ選択状態 -----
  const [selectedStaffIds, setSelectedStaffIds] = useState<Set<string>>(new Set());
  const toggleStaffSelected = (staffId: string) =>
    setSelectedStaffIds((prev) => {
      const next = new Set(prev);
      if (next.has(staffId)) next.delete(staffId);
      else next.add(staffId);
      return next;
    });
  // 選択中スタッフID（勤務表の並び順を保つ。URL/抽出の引数を安定させる）
  const selectedIds = useMemo(
    () => staffList.filter((s) => selectedStaffIds.has(s.id)).map((s) => s.id),
    [staffList, selectedStaffIds]
  );

  // 重複なしの部署一覧（未設定を除く）
  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const s of staffList) {
      if (s.department) set.add(s.department);
    }
    return Array.from(set).sort();
  }, [staffList]);

  // フィルタ適用後のスタッフ一覧
  const filteredStaffList = useMemo(() => {
    if (!deptFilter) return staffList;
    return staffList.filter((s) => s.department === deptFilter);
  }, [staffList, deptFilter]);

  // 責任者ルール（早責/夜責）は勤務表ごとの制約オブジェクトから読む（世界線に載る）。
  const constraints = useObject<ConstraintSet>(
    CONSTRAINT_SET_TYPE,
    scheduleId
  );
  const leaderRules = useMemo(() => constraints?.leaderRules ?? [], [constraints]);
  /**
   * 制約バーに渡す制約セット。まだ読めていない間は既定値だけの空セットを描く
   * （**表示用に作るだけで保存はしない**。保存の起点は useConstraintSetEditor が
   * 「本当に無い」と確かめてから作る）。
   */
  const barConstraintSet = useMemo(
    () => constraints ?? ConstraintSet.empty(scheduleId ?? "", getConstraintConfigDeserializer()),
    [constraints, scheduleId]
  );

  // 前月の確定版（同じ店舗の1か月前。店舗×月で1つなので選ぶ余地は無い）と、そこから引き継いだもの。
  // 引き継ぎ（月末の勤務と★）は勤務表に焼き付いている（precedingMonth.ts）。
  const allReports = useObjects<ConfirmedSchedule>(CONFIRMED_SCHEDULE_TYPE);
  const reportRepo = useObjectRepo<ConfirmedSchedule>(CONFIRMED_SCHEDULE_TYPE);
  const precedingConfirmed = useMemo(
    () => (schedule ? precedingConfirmedOf(allReports, schedule) : undefined),
    [allReports, schedule]
  );
  const inherited = schedule?.precedingTail;
  // 作った後に前月の確定版が置き換わっても、あとから確定しても、勝手には取り込まない。知らせるだけ
  const pendingInheritance = pendingInheritanceOf(precedingConfirmed, inherited);
  // 引き継いだ★は、スイッチがオンのときだけ自動シフトの優先度（と★の表示）に使う
  const priorityStars = constraints?.useStarPriority
    ? inheritedScoresOf(inherited, precedingConfirmed)
    : undefined;
  const [importingInheritance, setImportingInheritance] = useState(false);
  // この勤務表が持っている確定版（あれば振り返りを出す）と、その版のノードの名前
  const confirmedVersion = useConfirmedVersion(scheduleId);
  // 確定版の読み出しは非同期なので、記録するときは待っている間の編集を含む最新の値へ載せる
  const latestRef = useRef({ schedule, constraints });
  latestRef.current = { schedule, constraints };

  // 自動シフトが置く休みの目標（月◯日・1日◯人まで）。集約から（世界線に載る）。
  // 自動シフトを呼ぶところは必ずこれを丸ごと渡す（個別に書くと渡し忘れる）。
  // 守る制約（連勤・遅番明け…）は allConstraints で渡す。
  const limits = useMemo(() => autoShiftLimitsOf(constraints), [constraints]);
  const { minDayOff, maxDayOffPerDay: maxPerDay } = limits;

  // 責任者バッジのクリック: そのルールの担当者を選択に足す（全員入っていれば外す＝トグル）。
  const selectRuleStaff = (ids: string[]) =>
    setSelectedStaffIds((prev) => {
      const next = new Set(prev);
      const allIn = ids.length > 0 && ids.every((id) => next.has(id));
      if (allIn) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });

  // 自動シフトの操作対象（subset）: 選択があればその人たち、無ければ全員。並び順は勤務表順を保つ。
  const subsetStaff = useMemo(
    () =>
      selectedStaffIds.size > 0
        ? staffList.filter((s) => selectedStaffIds.has(s.id))
        : staffList,
    [staffList, selectedStaffIds]
  );

  // 操作対象に関係する責任者ルール（メンバー全員が subset に含まれるものだけ）。
  // 選択が空＝全員のときは、担当者のいるルールすべてが対象になる。＝解決案生成が解く制約。
  const relevantRules = useMemo(() => {
    const idSet = new Set(subsetStaff.map((s) => s.id));
    return leaderRules.filter(
      (r) => r.leaderStaffIds.length > 0 && r.leaderStaffIds.every((id) => idSet.has(id))
    );
  }, [leaderRules, subsetStaff]);

  // 解決案ボタンのラベルには「いま解こうとしている制約の名前」を入れる（例:「早責」解決案生成）。
  // 何案つくるか・世界線に書くことは説明（tooltip）に回し、ボタンは目的だけを短く言う。
  const candidateLabel = useMemo(() => {
    const names = relevantRules.map((r) => r.label);
    return names.length > 0 ? `「${names.join("・")}」解決案生成` : "解決案生成";
  }, [relevantRules]);

  // 責任者ルールを人が読める形で描く用。名前は絞り込み前の全スタッフから引く
  // （部署フィルタで責任者が消えても名前を解決できるように）。
  const nameOf = useMemo(() => {
    const map = new Map(staffList.map((s) => [s.id, s.name]));
    return (id: string) => map.get(id) ?? id;
  }, [staffList]);

  // グローバル名簿（相性・タグの最新値を持つ）。pinned の焼き付けは古い可能性があるので
  // APP スコープの最新値を使う。制約（相性チェック）とプロファイル（タグ表示）の両方が参照する。
  const globalStaffById = useGlobalStaffById();
  // この勤務表と同じ年月のシフト希望を staffId 別に引けるようにする
  const wishByStaff = useMemo(
    () =>
      schedule
        ? wishesOfPeriod(allWishes, schedule.period)
        : new Map<string, StaffPeriodShiftWish>(),
    [allWishes, schedule]
  );

  // 制約チェックは変更のたびに再計算する（割当・希望が変わるたび）。
  // 連勤・希望に加え、責任者ルールの未充足（担当勤務帯に minCount 未満の日）も同じ違反
  // パイプラインで拾う。責任者違反は「日単位（staffId なし）」で、列の警告として表に出る。
  // この勤務表に効く「すべての制約」を宣言的オブジェクトとして1本に組み立てる。
  // 表示（上部ルール）も違反も、この同じ制約リストから導出する（手書き文字列なし）。
  // ※ handleDropReportUrl / handleAddRule より前に定義する（use-before-define 回避）。
  // 自動シフトも同じリストを使う（置くたびに、これに新しい違反が出ないかを見る）。
  const allConstraints = useMemo(
    () =>
      scheduleConstraintsOf({ constraintSet: constraints, workShifts, wishByStaff, staffGroup, attendanceKinds, staffList }),
    [workShifts, constraints, wishByStaff, staffGroup, attendanceKinds, staffList]
  );

  /**
   * 「制約が本当に無い」か。**読んだのと同じスコープ**を見る。
   * ここで別のスコープ（グローバル台帳）を見ると、過去のノードへ時間移動したときに
   * 「読み込み中です」が永久に解けず、そのノードからは二度と編集できなくなる。
   */
  const constraintsAbsent = useIsAbsent(CONSTRAINT_SET_TYPE, scheduleId);

  /**
   * 制約を編集するときの起点を返す。まだ作られていないときだけ空の制約から始める。
   *
   * `constraints ?? new ConstraintSet(...)` と書いてはいけない。値が読めないのには
   * 「本当に無い」と「メモリ上の CAS から追い出された」の2つの理由があり、後者で空から
   * 始めると責任者ルールや上限を丸ごと消して保存してしまう。
   * 存在の判定は参照で行い、読み込み待ちのあいだは編集させない。
   */
  const constraintsBase = (): ConstraintSet | undefined => {
    if (constraints) return constraints;
    if (!scheduleId) return undefined;
    if (!constraintsAbsent) {
      setAutoMessage("制約を読み込み中です。少し待ってからもう一度お試しください。");
      return undefined;
    }
    return ConstraintSet.empty(scheduleId);
  };

  // 前月の確定版を取り込む：確定版から引き継ぐもの（月末の勤務と★）を写し取り、勤務表に焼き付ける。
  // 確定版が読めなければ取り込まない（いまの引き継ぎのまま）。
  const handleImportInheritance = async () => {
    if (!schedule || !pendingInheritance) return;
    setImportingInheritance(true);
    try {
      const inheritance = await captureInheritance(
        store,
        pendingInheritance,
        barConstraintSet.maxConsecutiveWorkdays
      );
      if (!inheritance) {
        setAutoMessage(
          `${pendingInheritance.period.label}の確定版を読み出せなかったので、取り込めませんでした。`
        );
        return;
      }
      const current = latestRef.current.schedule;
      if (!current) return;
      recordScheduleMutation(store, {
        schedule: current,
        transform: (s) => s.withPrecedingTail(inheritance),
      });
    } finally {
      setImportingInheritance(false);
    }
  };
  // 責任者ルールを後から追加する。新しいルール（担当勤務帯は先頭の勤務帯・候補者は空）を
  // 制約集約に足して保存し、その場で編集バブルを開く。人の集合と時間帯はそこで編集する。
  const handleAddRule = () => {
    if (!scheduleId) return;
    const key = newLeaderRuleKey();
    const base = constraintsBase();
    if (!base) return;
    const next = base.addRule({
      key,
      label: "新責任者",
      shiftName: workShifts[0]?.name ?? "",
      leaderStaffIds: [],
      minCount: 1,
    });
    recordConstraintEdit(store, { schedule, nextConstraints: next });
    onOpenRule?.(key);
  };

  const violations = useMemo(
    () => (schedule ? schedule.checkConstraints(allConstraints) : []),
    [schedule, allConstraints]
  );

  // まだ決まっていないセルに入れられる値（候補集合）。確定のたびに影響範囲だけ計算し直す。
  const { candidates, computing, diagnoseDeadCell, diagnosis, diagnosing } =
    useScheduleCandidates({
    schedule,
    constraints,
    checkShiftWish: constraints?.checkShiftWish ?? true,
    wishByStaff,
    workShifts,
    staffIds,
    staffGroup,
    staffList,
    attendanceKinds,
    createWorker: createCandidatesWorker,
  });

  /** セルの値 → 人が読むラベル（"早番" / "休み"） */
  const cellLabelOf = useCallback(
    (cell: ShiftCell) =>
      cell.kind === "work"
        ? (workShifts.find((w) => w.id === cell.shiftId)?.name ?? cell.shiftId)
        : cell.kind === "day-off"
          ? "休み"
          : "未定",
    [workShifts]
  );

  const candidateHintOf = useCallback(
    (staffId: string, day: WorkingDay): string | undefined => {
      const options = candidates.candidatesOf(staffId, day);
      if (!options) return undefined; // 確定済み（候補集合は未定セルの分だけ持つ）
      if (options.length === 0) return "候補なし（このままではこのセルを埋められません）";
      const labelOf = cellLabelOf;
      const values = options.map(labelOf).join(" / ");
      return options.length === 1
        ? `候補は${values}だけ（ここは一意に決まります）`
        : `候補${options.length}件: ${values}`;
    },
    [candidates, cellLabelOf]
  );

  // その人がこの勤務表で使う休みの形（勤務メンバーの上書き → スタッフの既定値）。
  // 自動シフトと同じ引き方で引く（名前の横の印・休みの役目の説明が、置き方と食い違わない）。
  const dayOffStyleOf = useMemo(
    () => dayOffStyleResolver(staffList, staffGroup),
    [staffList, staffGroup]
  );

  // 名前の横の記号（🔰・責任者・休みの形…）＝スタッフプロファイル（#236）。
  // 休みの形は上の dayOffStyleOf と同じ引き方（メンバーの上書き → その人の既定値）で読む。
  // タグ・相性は APP スコープの最新値を使う（pinned の焼き付けは古い可能性がある）。
  const affinityRules = barConstraintSet.affinityRules;
  const profileOf = useMemo(
    () =>
      staffProfileResolver({
        staffList,
        staffGroup,
        leaderRules,
        affinityRules,
        globalStaffById,
      }),
    [staffList, staffGroup, leaderRules, affinityRules, globalStaffById]
  );

  // 絵文字タグのクリック: 同じタグを持つ人を選択に足す（全員入っていれば外す＝トグル）。
  const selectTagStaff = useCallback(
    (emoji: string) => {
      const ids = staffList
        .filter((s) => {
          const global = globalStaffById.get(s.id);
          return global?.tags.some((t) => t.emoji === emoji);
        })
        .map((s) => s.id);
      if (ids.length === 0) return;
      setSelectedStaffIds((prev) => {
        const next = new Set(prev);
        const allIn = ids.every((id) => next.has(id));
        if (allIn) ids.forEach((id) => next.delete(id));
        else ids.forEach((id) => next.add(id));
        return next;
      });
    },
    [staffList, globalStaffById]
  );

  // 🧲クリック: その人の相性ペア全員を選択に足す（全員入っていれば外す＝トグル）。
  const selectAffinityStaff = useCallback(
    (staffId: string) => {
      const rules = barConstraintSet.affinityRules;
      const visible = new Set(staffList.map((s) => s.id));
      const peerIds = new Set<string>();
      for (const rule of rules) {
        if (!rule.involves(staffId)) continue;
        const peerId = rule.peerOf(staffId);
        if (peerId && visible.has(peerId)) peerIds.add(peerId);
      }
      if (peerIds.size === 0) return;
      const ids = [staffId, ...peerIds];
      setSelectedStaffIds((prev) => {
        const next = new Set(prev);
        const allIn = ids.every((id) => next.has(id));
        if (allIn) ids.forEach((id) => next.delete(id));
        else ids.forEach((id) => next.add(id));
        return next;
      });
    },
    [staffList, barConstraintSet]
  );

  // 休みのセルに触れたときの説明：その休みがいまの表で何の役目を果たしているか。
  // 置いたときの経緯は保存せず、いまの表（前月の末尾ともひと続き）から読み解く。
  const shiftIdByName = useMemo(
    () => new Map(workShifts.map((w) => [w.name, w.id])),
    [workShifts]
  );
  const dayOffReasonOf = useCallback(
    (staffId: string, day: WorkingDay): string | undefined => {
      if (!schedule) return undefined;
      const style = dayOffStyleOf(staffId);
      const wish = wishByStaff.get(staffId);
      const reason = readDayOffReason({
        schedule,
        staffId,
        day,
        wishOf: (d) => decodeWishForStaff(wish, d, shiftIdByName),
        style,
        maxConsecutiveWorkdays: limits.maxConsecutiveWorkdays,
        minDayOff: limits.minDayOff,
        maxDayOffPerDay: limits.maxDayOffPerDay,
      });
      return (
        reason &&
        dayOffReasonText(reason, style, {
          maxDayOffPerDay: limits.maxDayOffPerDay,
          words: schedule.period.words,
        })
      );
    },
    [schedule, shiftIdByName, dayOffStyleOf, wishByStaff, limits]
  );

  // 候補が1つに絞られたセル＝制約から一意に決まる手。承認するまで勤務表には入れない。
  // 再計算中は前回の（古いかもしれない）提案を出さない。承認直後に古い値を書かないため。
  const orderedForcedCells = useMemo(
    () => (computing ? [] : orderForcedCells(candidates.forcedCells(), staffIds)),
    [candidates, computing, staffIds]
  );

  const forcedCellOf = useMemo(() => {
    const byCell = new Map(
      orderedForcedCells.map((forced) => [
        `${forced.staffId}:${forced.day.key}`,
        forced.cell,
      ])
    );
    return (staffId: string, day: WorkingDay) => byCell.get(`${staffId}:${day.key}`);
  }, [orderedForcedCells]);

  // 候補が0件のセル＝もうどの値も入れられない（詰み）。確定提案と同じく、再計算中は
  // 前回の（古いかもしれない）判定で赤くしない。
  const deadCells = useMemo(
    () => (computing ? [] : candidates.deadCells()),
    [candidates, computing]
  );

  const isDeadCell = useMemo(() => {
    const keys = new Set(deadCells.map((cell) => `${cell.staffId}:${cell.day.key}`));
    return (staffId: string, day: WorkingDay) => keys.has(`${staffId}:${day.key}`);
  }, [deadCells]);

  // 選択が無いときだけ、キーボード操作の起点として先頭の未定セルへ置く。
  useEffect(() => {
    if (!schedule || cellSelection) return;
    const next = suggestNextUndecided(
      schedule,
      staffList.map((s) => s.id)
    );
    if (next) {
      setCellSelection({ kind: "staff", staffId: next.staffId, day: next.day });
    }
  }, [schedule, cellSelection, staffList]);

  // 責任者アイコンの流れを「担当勤務帯の色」で塗るための解決関数（勤務帯名 → id → 色）。
  const shiftColorOf = useMemo(() => shiftColorOfNames(workShifts), [workShifts]);

  // セルのコピー・カット・貼り付け（#166）。貼れなかった分はメッセージ欄で知らせる
  const clipboard = useCellClipboard({
    store,
    schedule,
    workShifts,
    attendanceKinds,
    onMessage: setAutoMessage,
  });

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>勤務表を読み込み中…</div>;
  }

  // セル編集: この勤務表の世界線に記録。
  // 選択の移動は UI 層（打った値は押したキーの向きへ）と handleApproveForced（Enter / Tab）に任せる。
  const handleChangeCell = (staffId: string, day: WorkingDay, to: ShiftCell) => {
    recordSetCell(store, { schedule, staffId, day, to });
  };
  // 範囲選択でまとめて入れた分も1ノードに（#157）
  const handleChangeCells = (changes: CellChange[]) => {
    recordSetCells(store, { schedule, changes });
  };

  // 確定提案の承認（何も打っていないときの Enter＝下 / Tab＝右）。承認した値を書き込み、
  // 押したキーの向きの次の提案セルへフォーカスを送る。押し続けるだけで提案を順に潰していける。
  // 次の確定提案が無ければ false を返し、UI 層がその向きへ1マス動かす（Excel の Enter / Tab と同じ）。
  const handleApproveForced = (
    staffId: string,
    day: WorkingDay,
    cell: ShiftCell,
    direction: "right" | "down"
  ): boolean => {
    const ordered =
      direction === "down"
        ? orderForcedCells(orderedForcedCells, staffIds, "column")
        : orderedForcedCells;
    const next = nextForcedCellAfter(ordered, { staffId, dayKey: day.key });
    recordSetCell(store, { schedule, staffId, day, to: cell });
    if (!next) return false;
    setCellSelection({ kind: "staff", staffId: next.staffId, day: next.day });
    return true;
  };

  // 詰みの解消案を勤務表に書き込む。人が選んで押した手なので、通常のセル編集と同じ扱い。
  const handleApplyRepair = (repair: ScheduleRepair) => {
    handleChangeCell(repair.staffId, repair.day, repair.to);
  };

  // 自動シフト：操作対象（subset＝選択 or 全員）だけを staffList として渡す → ステップが subset 限定になる。
  // 前月の確定版から引き継いだ★が高い人を先に処理する（休みの取得優先権に効く。詳しくは starPriority.ts）。
  // 並び順が効くステップ（grantsDayOffInStaffOrder）を実行したときだけ、優先したことを伝える。
  const handleRunStep = (step: AutoShiftStep) => {
    const { staffList: prioritizedStaff, note: priorityNote } = prioritizeStaffByStars(
      subsetStaff,
      priorityStars
    );
    const result = runAutoShiftStep(step, {
      schedule,
      staffList: prioritizedStaff,
      workShifts,
      wishByStaff,
      staffGroup,
      // 置くたびに勤務表の制約（連勤・遅番明け・希望…）に新しい違反が出ないかを見る
      constraints: allConstraints,
      // 「必要人数を埋める」は先に各自の休み（月◯日／1日◯人まで）を確保してから埋める
      ...limits,
    });
    recordScheduleMutation(store, { schedule, transform: () => result.schedule });
    const note = step.grantsDayOffInStaffOrder ? priorityNote : null;
    setAutoMessage([`${step.label}: ${result.message}`, note].filter(Boolean).join("\n"));
  };

  // 完成案の複数生成：世界線比較ツール。生成後は世界線ビューへ誘導する。
  const handleGenerateCandidates = () => {
    if (!scheduleId) return;
    // 前月の確定版から引き継いだ★が高い人を先に処理する（handleRunStep と同じ優先度づけ）。
    const { staffList: prioritizedStaff, note: priorityNote } = prioritizeStaffByStars(
      subsetStaff,
      priorityStars
    );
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
      constraints: allConstraints,
      ...limits,
    };

    runCandidateBranches(
      store,
      scopeId,
      SCHEDULE_TYPE,
      schedule,
      DAY_OFF_CANDIDATE_COUNT,
      (phase, commandGroupId) => {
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

        const resolveStep = makeResolveAmbiguousLeaderSlotsStep(
          leaderFill.ambiguousLeaderSlots ?? [], { phase }
        );
        s = runAutoShiftStep(resolveStep, {
          ...commonParams, schedule: s, onPlace: makeOnPlace(commandGroupId, 3, resolveStep.label),
        }).schedule;

        return `案${phase + 1}`;
      }
    );
    // 完成案は「月◯日休む」まで入れるので、並び順が休みの優先に効いている
    setAutoMessage(
      [
        `世界線に比較用の完成案を${DAY_OFF_CANDIDATE_COUNT}つ置きました。世界線ビューで枝を切り替えて見比べてください。`,
        priorityNote,
      ]
        .filter(Boolean)
        .join("\n")
    );
    onOpenWorldLine?.();
  };

  // 必要スタッフ数の編集（その日・全日）。範囲選択でまとめて入れた分も1ノードに（#157）
  const handleChangeRequired = (
    changes: { day: WorkingDay; shiftName: string; count: number }[]
  ) => {
    recordScheduleMutation(store, {
      schedule,
      transform: (s) =>
        changes.reduce((acc, c) => acc.setRequired(c.day, c.shiftName, c.count), s),
    });
  };
  const handleChangeRequiredAllDays = (shiftName: string, count: number) => {
    recordScheduleMutation(store, {
      schedule,
      transform: (s) => s.setRequiredForAllDays(shiftName, count),
    });
  };

  // 「確定する」: いま見ている版（apex）を、この店舗×月の確定版にする（#231）。
  // 確定版は店舗×月で1つなので、すでにあれば置き換わる（別の勤務表の版でも）。置き換えても
  // 手で書いた部分（タイトル・配慮メモ・重み）は引き継ぐ（ConfirmedSchedule.confirm）。
  // apex には「◯月◯日版」の名前を付ける（既に名前があれば尊重して残す）。
  // 確定したら振り返りバブルを開く。いまの版がすでに確定版なら作り直さず開くだけ。
  // 世界線のノードから状態を取り出すので resolveObjectsAt を使う（同期の getObjectAt だと
  // メモリから追い出されたぶんが黙って読めず、何も起きないボタンになる）。
  const handleConfirm = async () => {
    if (!scheduleId || !apex || !schedule) return;

    const currentConfirmed = allReports.find(
      (r) => r.id === ConfirmedSchedule.idFor(schedule.storeId, schedule.period)
    );
    if (currentConfirmed?.isVersion({ scheduleId, worldLineNodeId: apex.id })) {
      onOpenReview?.();
      return;
    }

    // ここは useObject の同期読みで済ませない。確定はスナップショットを永続化する操作で、
    // 値がメモリから追い出されていると「無い」と区別がつかず、間違った振り返りを焼いてしまう。
    // 永続ストアからの取得を待てる resolveObjectsAt を使う（読み対称化とは別の理由で必要）。
    // なお staffIds はこの世界の固定メンバー（＝確定時点の名簿）から取る。
    const resolved = await scope.resolveObjectsAt(apex.id);
    const apexSchedule = resolved.find(
      (r) => r.type === SCHEDULE_TYPE && r.id === scheduleId
    )?.obj as SchedulingTable | undefined;
    if (!apexSchedule) return;

    const wishByStaffForApex = wishesOfPeriod(allWishes, apexSchedule.period);
    const reportConstraints = scheduleConstraintsOf({
      constraintSet: constraints,
      workShifts,
      wishByStaff: wishByStaffForApex,
      staffGroup,
      attendanceKinds,
      staffList,
    });

    const draft = buildReview({
      schedule: apexSchedule,
      staffIds: staffList.map((s) => s.id),
      constraints: reportConstraints,
    });

    const confirmedAt = Date.now();
    const report = ConfirmedSchedule.confirm(
      {
        scheduleId,
        worldLineNodeId: apex.id,
        period: apexSchedule.period,
        storeId: apexSchedule.storeId,
        ...draft,
        confirmedAt,
      },
      currentConfirmed
    );
    reportRepo.save(report);

    if (!apex.label) {
      const labels = Object.values(scope.graph.state.nodes).flatMap((n) => (n.label ? [n.label] : []));
      scope.setNodeLabel(apex.id, versionLabelFor(new Date(confirmedAt), labels));
    }

    onOpenReview?.();
  };

  // 行＝勤務スタッフ群のメンバーなので、その並びの続きに導線を置く（ヘッダには出さない）
  const workingStaffSlot = workingStaffUrl ? (
    <ObjectView
      type={WORKING_STAFF_GROUP_TYPE}
      url={workingStaffUrl}
      label="勤務スタッフ"
      openingPosition="bubble-side-left"
    >
      <span
        className="e-staff-foot-link"
        title="ダブルクリックでこの勤務表の勤務スタッフを開く（追加・除外・並び替え・可能勤務帯）"
      >
        勤務スタッフ
      </span>
    </ObjectView>
  ) : undefined;

  // スタッフ列（左列）の見え方を切り替える操作。年月を出す左上のコーナーセル＝スタッフ列の
  // 真上に置いて、何に効くのかを位置で示す（ScheduleGridView の staffColumnActions スロット）。
  const staffColumnActions = (
    <>
      {/* 部署別グルーピングトグル */}
      <button
        type="button"
        className={`e-icon-btn${groupByDept ? " is-active" : ""}`}
        onClick={() => setGroupByDept((v) => !v)}
        title="部署別にグループ化して表示"
        aria-label="部署別にグループ化して表示"
        aria-pressed={groupByDept}
      >
        <GroupWorkOutlinedIcon fontSize="inherit" />
      </button>

      {/* 部署フィルタ（ドロップダウン）。選んでいる部署名は読めないと困るので、
          アイコンは目印に添えるだけにして select 自体は残す。 */}
      {departments.length > 0 && (
        <label className="e-dept-filter" title="表示する部署を絞り込む">
          <FilterAltOutlinedIcon fontSize="inherit" />
          <select
            className="e-dept-select"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            aria-label="表示する部署を絞り込む"
          >
            <option value="">全部署</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </label>
      )}

      {/* 日付の見出しに六曜を添える（#235）。表の左上の角は、スタッフ列と日付の見出しが
          交わる所なので、日付の見え方の切り替えもここに置く */}
      <button
        type="button"
        className={`e-icon-btn e-text-btn${showRokuyo ? " is-active" : ""}`}
        onClick={() => setShowRokuyo((v) => !v)}
        title="日付の見出しに六曜（大安・仏滅など）を出す"
        aria-label="日付の見出しに六曜を出す"
        aria-pressed={showRokuyo}
      >
        六曜
      </button>
      <button
        type="button"
        className={`e-icon-btn e-text-btn${busyDayMode ? " is-active" : ""}`}
        onClick={() => setBusyDayMode((v) => !v)}
        title="繁忙日の設定モード。オンにして日付の見出しをクリックすると繁忙日をトグルできる"
        aria-label="繁忙日の設定"
        aria-pressed={busyDayMode}
      >
        繁忙日
      </button>
    </>
  );

  const confirmArea = (
    <div className="e-confirm-area">
      <button
        type="button"
        className="e-confirm"
        onClick={() => void handleConfirm()}
        title={
          `いま見ている版を、この${schedule.period.words.unit}の確定版にします（すでに確定版があれば置き換わります）。` +
          `${schedule.period.words.next}の勤務表は、確定版から引き継いで始まります`
        }
      >
        🏁 確定する
      </button>
      {confirmedVersion && reviewUrl && (
        <ObjectView
          type={CONFIRMED_SCHEDULE_TYPE}
          id={confirmedVersion.id}
          url={reviewUrl}
          label={`${schedule.period.label}の振り返り`}
          openingPosition="bubble-side-left"
        >
          <span className="e-review-opener" title="ダブルクリックで振り返りを開く">
            振り返り
          </span>
        </ObjectView>
      )}
    </div>
  );

  return (
    <StyledContainer ref={containerRef} className={foldPanels ? "is-narrow" : undefined}>
      <div className="e-header">
        <h3>
          {schedule.period.label}の勤務表{" "}
          <span className="e-sub">{storeName}</span>
        </h3>

        {foldPanels && (
          <button
            type="button"
            className="e-panels-toggle"
            aria-expanded={panelsOpen}
            title="シフト希望・参照レポート・制約・シフトコマンド"
            onClick={() => setPanelsOpen((open) => !open)}
          >
            {panelsOpen ? "▴ 閉じる" : "▾ 制約・コマンド"}
          </button>
        )}

        {/* 見出し行には、スタッフ列の見え方ではなく勤務表（この月）そのものに紐づくものを置く */}
        {showPanels && (
        <div className="e-actions e-actions-left">
          {/* この期のシフト希望（回収状況）。押す前から在るものなのでダブルクリックで開く。 */}
          {shiftWishesUrl && (
            <ObjectView
              type={SHIFT_WISH_MONTH_VIEW_TYPE}
              url={shiftWishesUrl(schedule.period)}
              label={`${schedule.period.label}のシフト希望`}
              openingPosition="bubble-side-right"
            >
              <span className="e-link" title="ダブルクリックでこの期のシフト希望を開く">
                シフト希望
              </span>
            </ObjectView>
          )}

          {/* Excel入出力。ダブルクリックでバブルを開く */}
          {shiftExcelUrl && (
            <ObjectView
              type={SHIFT_EXCEL_VIEW_TYPE}
              url={shiftExcelUrl}
              label="Excel入出力"
              openingPosition="bubble-side-right"
            >
              <span className="e-link" title="ダブルクリックでExcel入出力を開く">
                Excel
              </span>
            </ObjectView>
          )}

          {/* 前月の確定版からの引き継ぎ。新しい確定版があれば取り込みを促す（precedingMonth.ts）。
              ★を休みの優先度に使うかは制約欄の「★優先」（limitSpecs）で切り替える。 */}
          <InheritanceView
            words={schedule.period.words}
            inherited={
              // 引き継ぎ元は、この勤務表の前の期（末尾はその最終日で終わっている）
              inherited?.lastDay && {
                period: schedule.period.previous(),
                confirmedAt: inherited.confirmedAt,
              }
            }
            pending={
              pendingInheritance && {
                period: pendingInheritance.period,
                confirmedAt: confirmedAtOf(store, pendingInheritance),
              }
            }
            onImport={() => void handleImportInheritance()}
            busy={importingInheritance}
            wrapSource={(node) =>
              inherited && precedingReviewUrl ? (
                <ObjectView
                  type={CONFIRMED_SCHEDULE_TYPE}
                  id={precedingConfirmed?.id ?? inherited.source.scheduleId}
                  url={precedingReviewUrl(inherited.source.scheduleId)}
                  label={`${schedule.period.previous().label}の振り返り`}
                  openingPosition="origin-side"
                  draggable={false}
                >
                  {node}
                </ObjectView>
              ) : (
                node
              )
            }
          />
        </div>
        )}
        {/* 右上：確定する＋振り返り */}
        {confirmArea}
      </div>

      {/* 左: 適用中の制約を動的アイコンで描く（稼働日ごと↕ / 人ごと↔ / 全体）
          右: それを満たすためのシフトコマンド（制約を見ながら打てるように隣へ置く） */}
      {showPanels && (
      <div className="e-rules-strip">
        <ScheduleConstraintsBar
          constraintSet={barConstraintSet}
          nameOf={nameOf}
          shiftColorOf={shiftColorOf}
          onSelectRule={selectRuleStaff}
          selectedStaffIds={selectedStaffIds}
          bubbleUrlOf={bubbleUrlOf}
          onAddRule={scheduleId && onOpenRule ? handleAddRule : undefined}
          onSelectAffinity={selectAffinityStaff}
        />
        <ShiftCommandsBar
          targetCount={subsetStaff.length}
          selectedCount={selectedIds.length}
          onClearSelection={
            selectedIds.length > 0 ? () => setSelectedStaffIds(new Set()) : undefined
          }
          steps={AUTO_SHIFT_STEPS}
          onRunStep={handleRunStep}
          onGenerateCandidates={handleGenerateCandidates}
          candidateLabel={candidateLabel}
          candidateTitle={`この ${subsetStaff.length} 名について「毎日 責任者が入る＋全員 月${minDayOff}日休む（1日${maxPerDay}人まで）」完成案を ${DAY_OFF_CANDIDATE_COUNT} つくり、それぞれ別の世界線に書いて見比べます。`}
          message={autoMessage}
          onCloseMessage={() => setAutoMessage(null)}
        />
      </div>
      )}

      {/* グリッド領域 */}
      <div className="e-grid-area">
        <ScheduleGridView
          compact={narrow}
          reservationFolded={foldPanels}
          schedule={schedule}
          staffList={filteredStaffList}
          workShifts={workShifts}
          reservationInfo={reservationInfo}
          reservationInfoUrl={reservationInfoUrl}
          staffColumnActions={staffColumnActions}
          dayNotesOf={showRokuyo ? (day) => dayNotesOf(day, columnBook) : undefined}
          isBusyDay={(day) => schedule.isBusyDay(day)}
          onToggleBusyDay={busyDayMode ? (day) => {
            recordScheduleMutation(store, {
              schedule,
              transform: (s) => s.toggleBusyDay(day),
            });
          } : undefined}
          wishByStaff={wishByStaff}
          violations={violations}
          affinityRules={barConstraintSet.affinityRules}
          constraints={allConstraints}
          groupByDepartment={groupByDept}
          workingStaffSlot={workingStaffSlot}
          leaderRules={leaderRules}
          inheritedScores={priorityStars}
          staffUrlOf={staffBubbleUrl}
          selectedStaffIds={selectedStaffIds}
          onToggleStaffSelected={toggleStaffSelected}
          onSelectRule={selectRuleStaff}
          onSelectTag={selectTagStaff}
          onSelectAffinity={selectAffinityStaff}
          minDayOff={constraints?.minMonthlyDayOff}
          maxConsecutiveWorkdays={barConstraintSet.maxConsecutiveWorkdays}
          dayOffTarget={minDayOff}
          maxDayOffPerDay={constraints?.maxDayOffPerDay}
          onChangeCells={handleChangeCells}
          onChangeRequired={handleChangeRequired}
          onChangeRequiredAllDays={handleChangeRequiredAllDays}
          dayBubbleUrl={dayBubbleUrl ? (day) => dayBubbleUrl(day.key) : undefined}
          violationUrl={
            violationBubbleUrl ? (v) => violationBubbleUrl(v.key) : undefined
          }
          selection={cellSelection}
          onSelectionChange={setCellSelection}
          clipboard={clipboard}
          candidateHintOf={candidateHintOf}
          dayOffReasonOf={dayOffReasonOf}
          profileOf={profileOf}
          forcedCellOf={forcedCellOf}
          isDeadCell={isDeadCell}
          onApproveForced={handleApproveForced}
          attendanceKinds={attendanceKinds}
          allowedAttendanceKindIdsOf={allowedAttendanceKindIdsOf}
        />
      </div>

      {/* 詰みの通知。セル1つの赤ハッチだけでは月末に埋もれるので、盤面の総数をここで出し、
          最初の詰みセルへ飛べるようにする。 */}
      {deadCells.length > 0 && (
        <div className="e-dead-notice">
          <span>
            埋められないセルが {deadCells.length} 件あります（どの値を入れても制約に反します）
          </span>
          <button
            type="button"
            className="e-dead-jump"
            onClick={() =>
              setCellSelection({
                kind: "staff",
                staffId: deadCells[0].staffId,
                day: deadCells[0].day,
              })
            }
          >
            最初のセルへ
          </button>
          <button
            type="button"
            className="e-dead-jump"
            disabled={diagnosing}
            title="どこを書き換えればこのセルが埋まるかを、盤面を総当たりして探します（少し時間がかかります）"
            onClick={() =>
              diagnoseDeadCell({
                staffId: deadCells[0].staffId,
                dayKey: deadCells[0].day.key,
              })
            }
          >
            {diagnosing ? "探しています…" : "解消案を探す"}
          </button>
        </div>
      )}

      {diagnosis && (
        <div className="e-dead-diagnosis">
          <DeadCellDiagnosisView
            diagnosis={diagnosis}
            nameOf={nameOf}
            labelOf={cellLabelOf}
            onApply={handleApplyRepair}
          />
        </div>
      )}

      {/* 左下：世界線ビュー。ボタンから link bubble が伸びる（bubble-side で開く）。
          表が長くても開いた瞬間に見えるよう、バブルの下端に貼り付ける（.e-footer の sticky） */}
      <div className="e-footer">
          {worldLineUrl && (
              <ObjectView
                type={SCHEDULE_WORLD_LINE_VIEW_TYPE}
                url={worldLineUrl}
                label="世界線ビュー"
                openingPosition="bubble-side-bottom"
                onDoubleClick={onOpenWorldLine}
              >
                <span
                  className="e-link e-worldline"
                  title="ダブルクリックでこの勤務表の世界線ビューを開く"
                >
                  🌐 世界線ビュー
                </span>
              </ObjectView>
          )}
          {treeUrl && (
              <ObjectView
                type={SCHEDULE_WORLD_LINE_TREE_VIEW_TYPE}
                url={treeUrl}
                label="キセキの木"
                openingPosition="bubble-side-bottom"
              >
                <span className="e-link" title="ダブルクリックでキセキの木を開く">
                  🌳 キセキの木で見る
                </span>
              </ObjectView>
          )}
      </div>

    </StyledContainer>
  );
};

const StyledContainer = styled.div<HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> }>`
  /* 狭い表示で、表の上の段を開け閉めするボタン */
  .e-panels-toggle {
    margin-left: auto;
    border: 1px solid #cfd8dc;
    border-radius: 999px;
    background: #fff;
    color: #455a64;
    font-size: 0.8em;
    padding: 4px 10px;
    cursor: pointer;
  }
  &.is-narrow .e-header {
    gap: 8px;
    h3 {
      font-size: 1em;
    }
  }

  .e-header {
    display: flex;
    align-items: center;
    flex-wrap: wrap; /* 引き継ぎ欄が長くなっても溢れず折り返す */
    gap: 12px;
    margin-bottom: 8px;

    h3 {
      margin: 0;
    }
    .e-sub {
      font-weight: normal;
      font-size: 0.8em;
      color: #777;
    }
    /* 見出しの右の操作（引き継ぎ欄など）。見出しと1行に収めて縦を抑える */
    .e-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      min-width: 0;
    }
  }

  /* 左上コーナーセル（年月）に入れた操作。スタッフ列の幅（STAFF_COL_WIDTH）に収める必要が
     あるので、意味はアイコンで示し、言葉は title（ホバー）に逃がす。 */
  .e-corner-actions {
    /* アイコンボタン（部署別グルーピング） */
    .e-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 2px;
      border: 1px solid #cfd8dc;
      border-radius: 5px;
      background: #fff;
      color: #546e7a;
      font-size: 16px; /* アイコンのサイズ（fontSize="inherit"）を直接決める */
      line-height: 1;
      cursor: pointer;
      transition: background 0.1s, border-color 0.1s, color 0.1s;

      &:hover {
        background: #eceff1;
        border-color: #90a4ae;
      }
      /* 押されている状態（部署別グルーピングが ON） */
      &.is-active {
        background: #e8eaf6;
        border-color: #3949ab;
        color: #3949ab;
      }
    }

    /* 文字で示す切り替え（六曜）。アイコンと同じ枠に、小さな文字を入れる */
    .e-text-btn {
      font-size: 11px;
      padding: 2px 4px;
    }

    /* 部署フィルタ。目印のアイコン＋部署名の select を1つの枠に見せる */
    .e-dept-filter {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 1px 4px 1px 3px;
      border: 1px solid #cfd8dc;
      border-radius: 5px;
      background: #fff;
      color: #546e7a;
      font-size: 16px; /* アイコンのサイズ */
      cursor: pointer;

      &:hover {
        border-color: #90a4ae;
      }
      &:focus-within {
        border-color: #3949ab;
      }
    }
    .e-dept-select {
      border: none;
      background: transparent;
      color: #37474f;
      font-size: 11px;
      padding: 0;
      cursor: pointer;
      outline: none;
      max-width: 72px;
    }
  }

  /* 適用ルールの帯（左）＋ シフトコマンド（右）。横に並べて、制約を見ながら操作できるようにする */
  .e-rules-strip {
    display: flex;
    align-items: stretch;
    gap: 8px;
    margin-bottom: 8px;
    flex-wrap: wrap;
  }

  /* グリッド領域。抽出フロートの absolute 基準 */
  .e-grid-area {
    position: relative;
  }

  /* 自動シフト操作バー（グリッド下）。対象＝選択スタッフ（無ければ全員）に対して実行する */
  .e-auto-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;

    .e-auto-target {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 0.8em;
      color: #455a64;
      margin-right: 2px;
    }
    .e-auto-clear {
      border: 1px solid #cfd8dc;
      border-radius: 999px;
      background: #fff;
      color: #607d8b;
      font-size: 0.85em;
      line-height: 1;
      padding: 2px 8px;
      cursor: pointer;
      &:hover {
        background: #eceff1;
        border-color: #90a4ae;
      }
    }

    .e-auto {
      border: 1px solid #b39ddb;
      border-radius: 6px;
      background: #fff;
      color: #5e35b1;
      font-size: 0.8em;
      font-weight: 600;
      padding: 4px 10px;
      cursor: pointer;
      transition: background 0.1s, border-color 0.1s;

      &:hover {
        background: #ede7f6;
        border-color: #9575cd;
      }
    }

    /* 複数案（世界線）生成ボタン */
    .e-candidate-run {
      border: 1px solid #a5d6a7;
      border-radius: 6px;
      background: #e8f5e9;
      color: #2e7d32;
      font-size: 0.8em;
      font-weight: 600;
      padding: 4px 10px;
      cursor: pointer;
      transition: background 0.1s, border-color 0.1s;

      &:hover {
        background: #c8e6c9;
        border-color: #66bb6a;
      }
    }
  }

  .e-dead-notice {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    padding: 6px 10px;
    background: #fdecea;
    border: 1px solid #f5c6c2;
    border-radius: 6px;
    color: #b71c1c;
    font-size: 0.82em;

    .e-dead-jump {
      border: 1px solid #ef9a9a;
      border-radius: 4px;
      background: #fff;
      color: #b71c1c;
      font-size: 0.95em;
      line-height: 1.6;
      cursor: pointer;
      padding: 0 8px;

      &:hover {
        background: #ffebee;
      }

      &:disabled {
        opacity: 0.6;
        cursor: default;
      }

      &:first-of-type {
        margin-left: auto;
      }
    }
  }

  .e-dead-diagnosis {
    margin-top: 8px;
    padding: 8px 10px;
    border: 1px solid #f5c6c2;
    border-radius: 6px;
    background: #fffaf9;
  }


  /* 左下：世界線ビュー・キセキの木。
     バブルの中身がスクロールしても、バブルの下端に貼り付いて見えている
     （以前は表の下にあり、開いた直後はバブルの中を下までスクロールしないと見えなかった） */
  .e-footer {
    position: sticky;
    /* バブルの中身には下に 16px の余白（bubbles-ui の .e-bubble-content の padding）がある。
       sticky は余白の内側に貼り付くので、そのぶん下げて中身の下端に付け、下の行が覗かないようにする */
    bottom: -16px;
    z-index: 10;
    margin-top: 8px;
    padding: 6px 0 22px;
    display: flex;
    align-items: center;
    gap: 8px;
    /* 下に重なった表の行が透けないよう、不透明にする */
    background: #fff;
    box-shadow: 0 -6px 8px -6px rgba(0, 0, 0, 0.15);
  }

  /* 右上：確定する＋振り返り展開口 */
  .e-confirm-area {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto; /* ヘッダの右端へ寄せる */
  }

  .e-review-opener {
    display: inline-flex;
    align-items: center;
    border: 1px solid #2e7d32;
    border-radius: 6px;
    background: #e8f5e9;
    color: #2e7d32;
    font-size: 0.8em;
    font-weight: 600;
    padding: 4px 10px;
    cursor: pointer;
    transition: background 0.1s, border-color 0.1s;

    &:hover {
      background: #c8e6c9;
      border-color: #388e3c;
    }
  }

  /* 確定する（いま見ている版をこの月の確定版にする） */
  .e-confirm {
    border: 1px solid #2e7d32;
    border-radius: 6px;
    background: #fff;
    color: #2e7d32;
    font-size: 0.8em;
    font-weight: 600;
    padding: 4px 10px;
    cursor: pointer;
    transition: background 0.1s, border-color 0.1s;

    &:hover {
      background: #e8f5e9;
      border-color: #388e3c;
    }
  }

  /* ヘッダ・フッタ共通のリンク風ボタン */
  .e-link {
    /* 「すでに在るものを開く」ボタンは ObjectView の中の <span> になった。
       <button> と同じ見え方にするため、行揃えを明示する */
    display: inline-flex;
    align-items: center;
    border: 1px solid #cfd8dc;
    border-radius: 6px;
    background: #fff;
    color: #37474f;
    font-size: 0.8em;
    padding: 4px 10px;
    cursor: pointer;
    transition: background 0.1s, border-color 0.1s;

    &:hover {
      background: #eceff1;
      border-color: #90a4ae;
    }

    &.is-active {
      background: #e8eaf6;
      border-color: #3949ab;
      color: #3949ab;
      font-weight: bold;
    }
  }
`;

/**
 * この勤務表の世界に入ってから中身を描く。
 * 中の useObjects / useObject は、型の membership に従ってこの世界かグローバルかを選ぶ。
 */
export const ScheduleGrid: FC<ScheduleGridProps> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <ScheduleGridBody {...props} />
  </ScheduleWorld>
);
