'use client';

import { FC, Fragment, ReactNode, useMemo, useState } from "react";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { SCHEDULE_DAY_VIEW_TYPE } from "./viewObjectTypes.js";
import {
  Staff,
  SchedulingTable,
  WorkShift,
  WorkingDay,
  DailyReservationInfo,
  ConstraintViolation,
  StaffPeriodShiftWish,
  type AttendanceKind,
  type ShiftCell,
  type ShiftSuggestion,
  type ScheduleConstraint,
  ShiftLeaderRule,
  SHIFT_LEADER_CONSTRAINT,
  previewCellValues,
  type CellValuePreview,
  type StarEntry,
  type StaffProfile,
  tallyCategories as computeTallyCategories,
  computeAttendanceTally,
  hasTotalColumn as hasTallyTotal,
  type TallyCategory,
  parseAffinityConstraintType,
  AffinityRule,
  precedingTailDisplayDays,
  ShiftVocabulary,
} from "../domain/index.js";
import {
  STAFF_COL_WIDTH_COMPACT,
  DAY_COL_WIDTH,
  PREV_COL_WIDTH,
  OFF_COL_WIDTH,
  EARLY_COL_WIDTH,
  TALLY_COL_WIDTH,
  EARLY_SHIFT_NAME,
  DEMAND_CELL_KEY_PREFIX,
  requiredCellKey,
} from "./schedule-grid/constants.js";
import { DAY_NOTE_COLOR, BUSY_DAY_BG, type DayNote } from "./schedule-grid/cellSymbols.js";
import { StyledWrap } from "./schedule-grid/styles.js";
import { wishEntriesFor } from "./schedule-grid/wishSummary.js";
import { buildSummaryRows } from "./schedule-grid/summaryModel.js";
import { SchedulingTableRow } from "./schedule-grid/SchedulingTableRow.js";
import {
  ConstraintHoverOverlay,
  type ConstraintHoverGroup,
} from "./schedule-grid/ConstraintHoverOverlay.js";
import { AffinityLinesOverlay, type AffinityHoverPair } from "./schedule-grid/AffinityLinesOverlay.js";
import { SummaryRow } from "./schedule-grid/SummaryRow.js";
import { ReservationInfoRows } from "./schedule-grid/ReservationInfoRows.js";
import { PrecedingHeadCells } from "./schedule-grid/PrecedingCells.js";
import { RequiredEditMenu } from "./schedule-grid/EditMenus.js";
import {
  ShiftSuggestionDropdown,
  type ShiftOptionFace,
} from "./schedule-grid/ShiftSuggestionDropdown.js";
import { optionFaceOf, optionKeyOf } from "./schedule-grid/optionFace.js";
import {
  useCellKeyboardEditing,
  suggestionToCell,
  type ApproveDirection,
} from "./schedule-grid/useCellKeyboardEditing.js";
import type {
  CellChange,
  CellClipboardHandlers,
  CellSelection,
  EditingRequired,
  RequiredChange,
} from "./schedule-grid/types.js";
import { EditableDepartmentName } from "./departments.js";

/**
 * 表のどこを描くか。勤務表は 3 つの部分から成る：シフト表（人×日）・日ごとの集計（下の行）・人ごとの集計（右の列）。
 * - `all`    … 3 つとも 1 枚に（これまでどおり）
 * - `table`  … シフト表だけ。集計は別の泡に出す（曼荼羅UI）
 * - `days`   … 日ごとの集計だけ（日付の見出し＋集計の行）
 * - `staff`  … 人ごとの集計だけ（スタッフの列＋集計の列）
 * 分けて描いても、列（日）・行（人）は `data-tie` で名乗るので、泡どうしは海が糸でつなぐ
 */
export type ScheduleGridPart = "all" | "table" | "days" | "staff";

type ScheduleGridViewProps = {
  /** 表のどこを描くか（既定は全部） */
  part?: ScheduleGridPart;
  /**
   * 狭い表示（スマホなど、勤務表バブルの幅が狭いとき）。表を読むのを優先して、スタッフ列は
   * 名前だけに細くし、右の「休」「早」の列は固定せずに日の列と一緒に流す（styles.ts）。
   */
  compact?: boolean;
  /**
   * 予約情報を畳んで始めるか（表が主役の表示。スマホの縦持ち・横持ち）。
   * 一度開け閉めしたら、その選択に従う。
   */
  reservationFolded?: boolean;
  schedule: SchedulingTable;
  staffList: Staff[];
  /** 勤務帯（独立集約）。勤務帯ID の解決に使う */
  workShifts: WorkShift[];
  /**
   * 稼働日ごとの予約状況（宿泊人数・部屋数）。あれば日付ヘッダの上に読み取り専用の行を出す。
   * 店ごとに付け替える想定の姉妹モジュール。未指定なら予約行を出さない。
   */
  reservationInfo?: DailyReservationInfo;
  /**
   * 予約状況の編集バブル URL。渡すと予約行のセルがダブルクリックで編集バブルを開く。
   * URL スキームは app 層の関心事なので注入で受ける（dayBubbleUrl と同じ流儀）。
   */
  reservationInfoUrl?: string;
  /**
   * スタッフ列（左列）に関わる操作（部署別グルーピング・部署フィルタ・可能勤務帯）。
   * 年月を出す左上のコーナーセル（＝スタッフ列の真上）に入れて、何に効く操作なのかを
   * 位置で示す。表の外の見出し行には置かない。中身は app/feature 層が決める。
   */
  staffColumnActions?: ReactNode;
  /** スタッフID → その月のシフト希望。各セル隅にマーカーで表示する */
  wishByStaff?: Map<string, StaffPeriodShiftWish>;
  /** 制約違反の一覧。該当セルに赤線を引き、クリックで違反バブルを開く */
  violations?: ConstraintViolation[];
  /** 相性ルール（斥力ペア。ConstraintSet から渡す。空なら相性リボンを出さない） */
  affinityRules?: readonly AffinityRule[];
  /** true のとき部署別にグループ化して表示する */
  groupByDepartment?: boolean;
  /**
   * メンバー行の一番下に置く導線（勤務スタッフバブルを開くボタンなど）。
   * 行＝勤務スタッフ群のメンバーなので、その並びの続きに置く。渡されたときだけ行が出る。
   */
  workingStaffSlot?: ReactNode;
  /** 責任者の宣言的ルール（解決済み）。footer 先頭に早責/夜責などの ◯/✕ 行を出す */
  leaderRules?: ShiftLeaderRule[];
  /** true なら footer を責任者ルールの ◯/✕ 行だけにする（必要人数・休み行を出さない）。抽出ビュー用 */
  leaderRulesOnlyFooter?: boolean;
  /**
   * 日付に添える注記（六曜など）。渡すと日付の見出しの下に小さく出す。何を添えるかは
   * feature 層が決める（表は中身を知らない）。省略すると何も添えない
   */
  dayNotesOf?: (day: WorkingDay) => DayNote[];
  /** その稼働日が繁忙日かどうか。渡すと日付ヘッダの背景色が変わる */
  isBusyDay?: (day: WorkingDay) => boolean;
  /** 繁忙日の設定をトグルする */
  onToggleBusyDay?: (day: WorkingDay) => void;
  /** 前月の確定版から引き継いだ★。渡すと、スコアのある人の名前の横に出す（＝休みの優先度） */
  inheritedScores?: readonly StarEntry[];
  /**
   * スタッフ名から開くバブルの URL。省略時はスタッフの正規 URL（どの勤務表でもないスタッフ詳細）。
   * 勤務表から開くときは、その勤務表の文脈を持った URL を渡す。
   */
  staffUrlOf?: (staffId: string) => string;
  /**
   * セルの勤務割当を変更する。範囲選択でまとめて入れたときも1回で渡る（1回の操作＝世界線の1ノード）。
   * 可能勤務帯に無い勤務帯のセルは除いてある。
   */
  onChangeCells: (changes: CellChange[]) => void;
  /** 必要スタッフ数を変更する（その日・その勤務帯名）。範囲選択でまとめて入れたときも1回で渡る */
  onChangeRequired?: (changes: { day: WorkingDay; shiftName: string; count: number }[]) => void;
  /** 必要スタッフ数を全稼働日にまとめて変更する（その勤務帯名） */
  onChangeRequiredAllDays?: (shiftName: string, count: number) => void;
  /**
   * 稼働日詳細バブルの URL。日付ヘッダの ObjectView に渡す（ダブルクリックで開く＋
   * origin-side で近くに出す data-url）。URL スキームは app 層の関心事なので注入で受ける。
   */
  dayBubbleUrl?: (day: WorkingDay) => string;
  /**
   * セル（スタッフ×日）が名乗る URL。名乗るだけで何も開かない（右クリックでコメントを付ける）。
   * URL スキームは app 層の関心事なので注入で受ける。
   */
  cellUrl?: (staffId: string, day: WorkingDay) => string;
  /** 違反バブルの URL。違反マーカーの ObjectView に渡す（同上・app 層から注入）。 */
  violationUrl?: (violation: ConstraintViolation) => string;
  /** 抽出対象として選択中のスタッフID。onToggleStaffSelected があるとき名前左にチェックを出す */
  selectedStaffIds?: ReadonlySet<string>;
  /** スタッフの抽出選択をトグルする */
  onToggleStaffSelected?: (staffId: string) => void;
  /** 責任者バッジのクリックで、そのルールの関係者を選択させるコールバック */
  onSelectRule?: (staffIds: string[]) => void;
  /** 絵文字タグのクリックで、同じタグの人を選択させるコールバック */
  onSelectTag?: (emoji: string) => void;
  /** 🧲クリックで、相性ペアの人を選択させるコールバック */
  onSelectAffinity?: (staffId: string) => void;
  /** 月の最低休日数。これ未満のスタッフは右端の休み合計を赤くする（制約の可視化） */
  minDayOff?: number;
  /** 連勤の上限。選択中のスタッフの行に連勤・連休の線を引く色の基準（無ければ線を引かない） */
  maxConsecutiveWorkdays?: number;
  /** 月の休みの目標日数。これだけ休みが入った人は、連勤・連休の線で未定を出勤とみなす（試行中） */
  dayOffTarget?: number;
  /** 1日の休み人数の上限。footer の休み行でこれを超えた日を赤くする */
  maxDayOffPerDay?: number;
  /** feature 層と共有する現在セル。キーボード選択と同じ状態にする。 */
  selection?: CellSelection | null;
  onSelectionChange?: (selection: CellSelection | null) => void;
  /** セルのコピー・カット・貼り付け（#166）。渡さなければ扱わない */
  clipboard?: CellClipboardHandlers;
  /**
   * セルに反映している制約（violations を出したのと同じリスト）。渡すと、勤務割当の
   * ドロップダウンの各選択肢に「それに替えたら新しく出る違反」を添える。
   */
  constraints?: ScheduleConstraint[];
  /**
   * 未定セルに入れられる値（候補集合）の説明文。セルの title に添えて中身を確認できるようにする。
   * 確定済みセルには何も返さない。
   */
  candidateHintOf?: (staffId: string, day: WorkingDay) => string | undefined;
  /** 休みのセルの役目の説明。セルに触れたときに title で出す */
  dayOffReasonOf?: (staffId: string, day: WorkingDay) => string | undefined;
  /**
   * その人のスタッフプロファイル（#236）。名前の横の記号（🔰・責任者・休みの形…）はこれから描く。
   * 渡さなければ名前の横には何も出さない
   */
  profileOf?: (staffId: string) => StaffProfile;
  /**
   * 候補が1つに絞られた未定セルの、その値（確定提案）。無ければ undefined。
   * セルに薄く描かれ、何も打っていないときの Enter（下の次の提案へ）/ Tab（右の次の提案へ）で承認できる。
   */
  forcedCellOf?: (staffId: string, day: WorkingDay) => ShiftCell | undefined;
  /**
   * そのセルが詰み（候補が1つも無い＝何を入れても制約に反する）か。
   * 埋められないセルを抱えたまま作業が進むのを防ぐため、セル自身に描く。
   */
  isDeadCell?: (staffId: string, day: WorkingDay) => boolean;
  /**
   * 選択セルの確定提案を承認する（Enter＝"down" / Tab＝"right"）。
   * その向きの次の提案セルへ選択を移したら true。false なら、その向きへ1マス動く。
   */
  onApproveForced?: (
    staffId: string,
    day: WorkingDay,
    cell: ShiftCell,
    direction: ApproveDirection
  ) => boolean;
  /** 勤怠区分（行政用）。ドロップダウンの候補と希望表示に使う */
  attendanceKinds?: readonly AttendanceKind[];
  /** 行政版: そのスタッフが入れる勤怠区分の ID。undefined なら全勤怠区分。 */
  allowedAttendanceKindIdsOf?: (staffId: string) => string[] | undefined;
};

/**
 * スタッフを部署（の id）でグループ化した配列（順序付き）を返す。
 * 部署未設定のスタッフは最後の "（未設定）" グループに入る。
 */
function groupStaffByDepartment(
  staffList: Staff[]
): Array<{ dept: string; members: Staff[] }> {
  const map = new Map<string, Staff[]>();
  for (const staff of staffList) {
    const dept = staff.departmentId;
    if (!map.has(dept)) map.set(dept, []);
    map.get(dept)!.push(staff);
  }
  // 未設定を末尾に
  const groups: Array<{ dept: string; members: Staff[] }> = [];
  let unset: Staff[] | undefined;
  for (const [dept, members] of map) {
    if (dept === "") {
      unset = members;
    } else {
      groups.push({ dept, members });
    }
  }
  if (unset) groups.push({ dept: "", members: unset });
  return groups;
}

/**
 * 勤務表グリッド（行=スタッフ / 列=日）のオーケストレーター。
 * 派生データの算出と描画に徹し、キーボード操作（選択・入力・候補）は
 * useCellKeyboardEditing に、見た目は schedule-grid/ 配下の子コンポーネントに委ねる。
 */
export const ScheduleGridView: FC<ScheduleGridViewProps> = ({
  part = "all",
  compact = false,
  reservationFolded = false,
  schedule,
  staffList,
  workShifts,
  reservationInfo,
  reservationInfoUrl,
  staffColumnActions,
  wishByStaff,
  violations = [],
  affinityRules = [],
  groupByDepartment = false,
  workingStaffSlot,
  leaderRules = [],
  leaderRulesOnlyFooter = false,
  inheritedScores,
  staffUrlOf,
  onChangeCells,
  onChangeRequired,
  onChangeRequiredAllDays,
  dayBubbleUrl,
  cellUrl,
  violationUrl,
  selectedStaffIds,
  onToggleStaffSelected,
  onSelectRule,
  onSelectTag,
  onSelectAffinity,
  minDayOff,
  maxConsecutiveWorkdays,
  dayOffTarget,
  maxDayOffPerDay,
  selection,
  onSelectionChange,
  clipboard,
  constraints,
  candidateHintOf,
  dayNotesOf,
  isBusyDay,
  onToggleBusyDay,
  dayOffReasonOf,
  profileOf,
  forcedCellOf,
  isDeadCell,
  onApproveForced,
  attendanceKinds,
  allowedAttendanceKindIdsOf,
}) => {
  const days = schedule.workingDays();

  // 予約情報ブロック（日付の上の 中/夕/泊・備考・婚礼）の折りたたみ状態
  // 予約情報の折りたたみ。触るまでは reservationFolded に従う（表が主役の表示では畳んで始める）。
  // 一度開け閉めしたら、その選択に従う。
  const [reservationChoice, setReservationChoice] = useState<boolean | null>(null);
  const reservationCollapsed = reservationChoice ?? reservationFolded;
  const setReservationCollapsed = (toggle: (collapsed: boolean) => boolean) =>
    setReservationChoice(toggle(reservationCollapsed));

  // 選択モード（誰か選択中）か。選択中は対象行を強調し、対象外の行を減光する。
  const focusActive = (selectedStaffIds?.size ?? 0) > 0;

  // いまフォーカス中の責任者ルール（担当者が全員選ばれているルール）。
  // スタッフ行と同じ考え方で、集計行も「そのルールの行だけをはっきり見せ、他は退かせる」。
  const focusedRuleKeys = useMemo(() => {
    if (!focusActive || !selectedStaffIds) return new Set<string>();
    return new Set(
      leaderRules
        .filter(
          (r) =>
            r.leaderStaffIds.length > 0 &&
            r.leaderStaffIds.every((id) => selectedStaffIds.has(id))
        )
        .map((r) => r.key)
    );
  }, [focusActive, selectedStaffIds, leaderRules]);

  // 勤務帯ID → WorkShift の解決マップ（独立集約から渡される）
  const shiftMap = new Map(workShifts.map((w) => [w.id, w]));

  // 早番日数列: 名前が「早番」の勤務帯 ID を合算する（同名複数 ID もまとめる）
  const earlyShiftIds = useMemo(
    () =>
      new Set(
        workShifts.filter((w) => w.name === EARLY_SHIFT_NAME).map((w) => w.id)
      ),
    [workShifts]
  );

  // 勤怠区分ベースのカテゴリ別集計（行政用）
  const tallyCats = useMemo<TallyCategory[]>(
    () => (attendanceKinds && attendanceKinds.length > 0 ? computeTallyCategories(attendanceKinds) : []),
    [attendanceKinds],
  );
  const showTallyTotal = useMemo(() => hasTallyTotal(tallyCats), [tallyCats]);
  const tallyByStaff = useMemo(() => {
    if (!attendanceKinds || attendanceKinds.length === 0 || tallyCats.length === 0) return undefined;
    const staffIds = staffList.map((s) => s.id);
    const tallies = computeAttendanceTally(schedule, staffIds, attendanceKinds, tallyCats);
    const m = new Map<string, { byCategory: ReadonlyMap<string, number>; total: number }>();
    for (const t of tallies) m.set(t.staffId, { byCategory: t.byCategory, total: t.total });
    return m;
  }, [schedule, staffList, attendanceKinds, tallyCats]);

  // 責任者ルールは担当の勤務帯を id で指す。色と呼び名はそこから引く
  const shiftVocabulary = useMemo(() => ShiftVocabulary.of(workShifts), [workShifts]);

  // ホバー中セル（"staffId:dayKey"）。制約関係オーバーレイの起点。
  const [hoveredCell, setHoveredCell] = useState<string | null>(null);
  // ホバー中セルの人が属する責任者ルールごとに、担当勤務帯（早番など）から全メンバーへ
  // ブレースを描くための情報を導く。制約がその日に満たされているかも添える。
  const hoverInfo = useMemo(() => {
    if (!hoveredCell || hoveredCell.startsWith(DEMAND_CELL_KEY_PREFIX)) return null;
    const sep = hoveredCell.indexOf(":");
    if (sep < 0) return null;
    const staffId = hoveredCell.slice(0, sep);
    const dayKey = hoveredCell.slice(sep + 1);
    const day = days.find((d) => d.key === dayKey);
    const visible = new Set(staffList.map((s) => s.id));
    const groups: ConstraintHoverGroup[] = [];
    for (const rule of leaderRules) {
      if (!rule.leaderStaffIds.includes(staffId)) continue;
      // 起点は「勤務帯」なので、本人も含めた表示中の全メンバーへ等しく線を伸ばす。
      const memberIds = rule.leaderStaffIds.filter((id) => visible.has(id));
      if (memberIds.length === 0) continue;
      // 各メンバーについて「その日に担当勤務帯へ入っているか（充足に寄与しているか）」と
      // 「これから入れるか（まだ未定か）」を添える。後者が点滅の対象を決める：休みや別の
      // 勤務帯で確定している人に「誰か入って」と点滅で促しても仕方がない。
      const ruleShiftIds = shiftVocabulary.shiftIdsOf(rule.shiftId);
      const members = memberIds.map((id) => {
        const st = day ? schedule.statusOf(id, day) : { kind: "undecided" as const };
        const covering =
          st.kind === "work" && ruleShiftIds.includes(st.shiftId);
        return { staffId: id, covering, available: st.kind === "undecided" };
      });
      // その日に責任者ルールが未充足なら違反が立つ（列警告と同じ導出）。無ければ充足。
      const vtype = `${SHIFT_LEADER_CONSTRAINT}:${rule.key}`;
      const satisfied = day
        ? !violations.some((v) => v.constraintType === vtype && v.coversDay(day))
        : true;
      // 入れる人が誰も残っていない＝この日は絶対に満たせない（黄色・同時点滅で警告）。
      // 全員が休みの日だけでなく、全員が別の勤務帯で確定している日もここに入る。
      const unfillable = !satisfied && !members.some((m) => m.available);
      groups.push({
        shiftId: shiftVocabulary.shiftIdsOf(rule.shiftId)[0],
        shiftName: shiftVocabulary.shiftLabelOf(rule.shiftId),
        ruleLabel: rule.label,
        minCount: rule.minCount,
        members,
        satisfied,
        unfillable,
      });
    }
    if (groups.length === 0) return null;
    return { dayKey, groups };
  }, [hoveredCell, leaderRules, staffList, shiftVocabulary, days, violations, schedule, workShifts]);

  // ホバー中セルの人が関わる相性ペアを、違反＋制約セットの AffinityRule から導く。
  // 違反があるペアは⚠️（点滅）、満たされているペアは✅（静止）で描く。
  const affinityHoverInfo = useMemo((): { dayKey: string; pairs: AffinityHoverPair[] } | null => {
    if (affinityRules.length === 0) return null;
    if (!hoveredCell || hoveredCell.startsWith(DEMAND_CELL_KEY_PREFIX)) return null;
    const sep = hoveredCell.indexOf(":");
    if (sep < 0) return null;
    const staffId = hoveredCell.slice(0, sep);
    const dayKey = hoveredCell.slice(sep + 1);
    const day = days.find((d) => d.key === dayKey);
    if (!day) return null;

    // この日にこの人が関わる相性違反ペアを集める（violated = true）
    const violatedKeys = new Set<string>();
    for (const v of violations) {
      if (!v.coversDay(day)) continue;
      const parsed = parseAffinityConstraintType(v.constraintType);
      if (!parsed) continue;
      if (v.staffId === staffId) {
        violatedKeys.add([staffId, parsed.peerStaffId].sort().join(":"));
      } else if (parsed.peerStaffId === staffId && v.staffId) {
        violatedKeys.add([staffId, v.staffId].sort().join(":"));
      }
    }

    // 制約セットの AffinityRule からこの人が関わるペアを集める（表に居る相手のみ）
    const visible = new Set(staffList.map((s) => s.id));
    const pairs: AffinityHoverPair[] = [];

    for (const rule of affinityRules) {
      if (!rule.involves(staffId)) continue;
      const peerId = rule.peerOf(staffId);
      if (!peerId || !visible.has(peerId)) continue;
      const pairKey = [staffId, peerId].sort().join(":");
      pairs.push({
        staffIdA: staffId,
        staffIdB: peerId,
        kind: "repulsion",
        violated: violatedKeys.has(pairKey),
      });
    }

    const violatedPairs = pairs.filter((p) => p.violated);
    if (violatedPairs.length === 0) return null;
    return { dayKey, pairs: violatedPairs };
  }, [hoveredCell, days, violations, affinityRules, staffList]);

  // この勤務表で選べる勤務帯（勤務表の WorkShiftSet から渡される。開始時刻昇順）
  const shiftOptions = workShifts;

  // 各稼働日の勤務帯ID別人数 / 休み人数（集約のクエリ）→ 集計行を組み立てる。
  const countsByDay = days.map((day) => schedule.countWorkingByShift(day));
  const dayOffByDay = days.map((day) => schedule.countDayOffOn(day));
  const summaryRows = buildSummaryRows(
    schedule,
    days,
    shiftOptions,
    countsByDay,
    dayOffByDay,
    leaderRules,
    leaderRulesOnlyFooter,
    maxDayOffPerDay
  );

  // 日単位の違反（責任者不在など、staffId なし）を稼働日キーごとにまとめる。日付ヘッダの
  // 列警告に使う（スタッフ×日の違反は従来どおり行の赤線で出る）。
  const dayWarnings = useMemo(() => {
    const m = new Map<string, ConstraintViolation[]>();
    for (const v of violations) {
      if (!v.isDayScoped) continue;
      for (const d of v.days) {
        const arr = m.get(d.key) ?? [];
        arr.push(v);
        m.set(d.key, arr);
      }
    }
    return m;
  }, [violations]);

  // 責任者行の未充足 ✕（rule×day）に対応する違反 → その URL を引く。footer の ✕ の導線に使う。
  const leaderViolationUrl = useMemo(() => {
    if (!violationUrl) return undefined;
    return (ruleKey: string, day: WorkingDay): string | undefined => {
      const type = `${SHIFT_LEADER_CONSTRAINT}:${ruleKey}`;
      const v = violations.find(
        (x) => x.constraintType === type && x.coversDay(day)
      );
      return v ? violationUrl(v) : undefined;
    };
  }, [violations, violationUrl]);

  // 勤務帯の id → 勤務帯。希望を「実際の割当と同じ1文字（開始時刻の時）」で出すために渡す。
  const shiftById = useMemo(() => new Map(workShifts.map((w) => [w.id, w])), [workShifts]);

  const attendanceKindMap = useMemo(() => {
    if (!attendanceKinds || attendanceKinds.length === 0) return undefined;
    const m = new Map(attendanceKinds.map((t) => [t.id, t]));
    return (kindId: string) => m.get(kindId);
  }, [attendanceKinds]);

  // 休みの理由は勤怠区分の id で持つ。セルに出す文字はそこから引く（古い記録の略号も同じ文字になる）
  const dayOffLabelOf = useMemo(() => {
    const vocabulary = ShiftVocabulary.of(workShifts, attendanceKinds ?? []);
    return (reason: string | undefined) => vocabulary.dayOffLabelOf(reason);
  }, [workShifts, attendanceKinds]);

  const getWishEntries = (staffId: string, day: WorkingDay) =>
    wishEntriesFor(wishByStaff, staffId, day, (shiftId) => shiftById.get(shiftId), attendanceKindMap);

  // ----- 必要人数 -----
  const [editingRequired, setEditingRequired] = useState<EditingRequired | null>(null);
  // 必要人数として選べる最大値（スタッフ総数まで）
  const maxRequired = Math.max(staffList.length, 1);
  const requiredEditable = !!(onChangeRequired || onChangeRequiredAllDays);
  // キーボードのカーソルが入れる必要人数の行（勤務帯名）。責任者行・休み行は並べない＝飛ばす
  const requiredShiftNames = requiredEditable
    ? summaryRows.filter((r) => r.required).map((r) => r.label)
    : [];

  /** 必要人数を確定する。見出し（day が null）は全日まとめて、日のセルは1回にまとめて渡す */
  const changeRequired = (changes: RequiredChange[]) => {
    const perDay: { day: WorkingDay; shiftName: string; count: number }[] = [];
    for (const { shiftName, day, count } of changes) {
      if (day) perDay.push({ day, shiftName, count });
      else onChangeRequiredAllDays?.(shiftName, count);
    }
    if (perDay.length > 0) onChangeRequired?.(perDay);
  };

  // キーボード操作（セル選択・矢印移動・打ち込みでの確定）はフックに委譲
  const kb = useCellKeyboardEditing({
    staffList,
    days,
    shiftOptions,
    attendanceKinds: attendanceKinds as AttendanceKind[] | undefined,
    allowedAttendanceKindIdsOf,
    slotOf: (staffId, day) => schedule.slotOf(staffId, day),
    onChangeCells,
    selection,
    onSelectionChange,
    forcedCellOf,
    onApproveForced,
    requiredShiftNames,
    maxRequired,
    onChangeRequiredCells: changeRequired,
    clipboard,
    onOpenRequiredList: (shiftName, day) => {
      // カーソルのいるセルをアンカーに、今の値でメニューを開く（クリックと同じメニュー）
      const anchor = kb.gridRef.current?.querySelector<HTMLElement>(
        `[data-required-key="${requiredCellKey(shiftName, day?.key ?? null)}"]`
      );
      const row = summaryRows.find((r) => r.label === shiftName);
      if (!anchor || !row?.required) return;
      const dayIndex = day ? days.findIndex((d) => d.key === day.key) : 0;
      setEditingRequired({
        anchor,
        shiftName,
        day,
        current: row.required(Math.max(dayIndex, 0)),
      });
    },
  });

  // ドロップダウンの選択肢は「それを入れたときのセルの姿」で描く（CellFace＝勤務表のセルと同じ部品）。
  // 判定はセルに反映している制約リストそのもの（可能勤務帯を名指ししない）。
  // 開いているセル1つぶん（勤務帯＋休み＋未定）だけ、開いたときに計算する。打ち込みで絞っても計算し直さない。
  const editingCell = kb.editing && kb.selection?.kind === "staff" ? kb.selection : null;
  const previewByOption = useMemo(() => {
    if (!editingCell || !constraints) return new Map<string, CellValuePreview>();
    const allowedIds = allowedAttendanceKindIdsOf?.(editingCell.staffId);
    const visibleKinds = attendanceKinds
      ? attendanceKinds.filter((ak) => !ak.present || !allowedIds || allowedIds.includes(ak.id))
      : undefined;
    const cells: ShiftCell[] = visibleKinds && visibleKinds.length > 0
      ? [
          ...visibleKinds.map((dt): ShiftCell =>
            dt.present
              ? { kind: "work", shiftId: dt.id }
              : { kind: "day-off", reason: dt.id }
          ),
          { kind: "undecided" },
        ]
      : [
          ...shiftOptions.map((w): ShiftCell => ({ kind: "work", shiftId: w.id })),
          { kind: "day-off" },
          { kind: "undecided" },
        ];
    const previews = previewCellValues(
      schedule,
      constraints,
      editingCell.staffId,
      editingCell.day,
      cells
    );
    return new Map(previews.map((p) => [optionKeyOf(p.cell), p]));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- セルは staffId と日で同定する
  }, [editingCell?.staffId, editingCell?.day.key, constraints, schedule, shiftOptions, attendanceKinds, allowedAttendanceKindIdsOf]);
  const optionFaceFor = (s: ShiftSuggestion): ShiftOptionFace => {
    const cell = suggestionToCell(s);
    if (!editingCell) {
      return optionFaceOf(cell, undefined, {
        staffId: "",
        day: days[0],
        shiftMap,
        wishEntries: [],
      });
    }
    return optionFaceOf(cell, previewByOption.get(optionKeyOf(cell)), {
      staffId: editingCell.staffId,
      day: editingCell.day,
      shiftMap,
      wishEntries: getWishEntries(editingCell.staffId, editingCell.day),
      forced: forcedCellOf?.(editingCell.staffId, editingCell.day),
    });
  };

  // メニューで選んだ値で確定する（ルール2：留まる）。範囲を選んでいれば範囲の全セルへ。
  // 閉じたらキー操作へ戻れるようグリッドへフォーカス
  const applyRequired = (count: number) => {
    if (editingRequired && !kb.applyRequiredCount(count)) {
      changeRequired([{ shiftName: editingRequired.shiftName, day: editingRequired.day, count }]);
    }
    closeRequiredMenu();
  };
  const closeRequiredMenu = () => {
    setEditingRequired(null);
    kb.gridRef.current?.focus();
  };

  // 前月の確定版から写し取った末尾（月跨ぎのつなぎ）。スタッフ列と今月1日の間に並べる
  const precedingTail = schedule.precedingTail;
  const allPrecedingDays = precedingTail?.days ?? [];
  const displayCount = precedingTailDisplayDays(maxConsecutiveWorkdays ?? 5);
  // 描く部分（part）：日の列・右の集計の列・スタッフの行・下の集計の行
  const showDays = part !== "staff";
  const showRight = part === "all" || part === "staff";
  const showStaffRows = part !== "days";
  const showSummary = part === "all" || part === "days";
  const showTableExtras = part === "all" || part === "table";
  // 前月の末尾はシフト表の話。集計だけの泡には並べない
  const precedingDays = showTableExtras ? allPrecedingDays.slice(-displayCount) : [];
  const precedingCols =
    precedingDays.length > 0 ? `repeat(${precedingDays.length}, ${PREV_COL_WIDTH}px) ` : "";
  const staffCol = compact ? `${STAFF_COL_WIDTH_COMPACT}px` : "max-content";
  const hasGovTally = tallyCats.length > 0;
  const tallyTotalCols = showTallyTotal ? 1 : 0;
  const rightCols = hasGovTally
    ? `repeat(${tallyCats.length + tallyTotalCols}, ${TALLY_COL_WIDTH}px)`
    : `${OFF_COL_WIDTH}px ${EARLY_COL_WIDTH}px`;
  const dayCols = showDays ? `repeat(${days.length}, ${DAY_COL_WIDTH}px)` : "";
  const gridTemplateColumns = `${staffCol} ${precedingCols}${dayCols} ${showRight ? rightCols : ""}`;
  // スタッフ列の右から、前月の列＋日列＋右端列を覆う span（部署セパレータ・予約トグル帯）
  const rightColCount = !showRight ? 0 : hasGovTally ? tallyCats.length + tallyTotalCols : 2;
  const daysThroughSummarySpan = `2 / ${precedingDays.length + (showDays ? days.length : 0) + 2 + rightColCount}`;

  // 部署グルーピング時は department ヘッダー行を挿入してスタッフ行を並べる
  const renderStaffRows = () => {
    if (!groupByDepartment) {
      return staffList.map((staff) => (
        <SchedulingTableRow
          key={staff.id}
          staff={staff}
          days={days}
          precedingTail={precedingTail}
          schedule={schedule}
          shiftMap={shiftMap}
          violations={violations}
          getWishEntries={getWishEntries}
          selection={kb.selection}
          inputBuffer={kb.inputBuffer}
          onPressCell={kb.pressCell}
          onDragToCell={kb.dragToCell}
          isCutSource={clipboard?.isCutSource}
          isInRange={kb.isInRange}
          onOpenEditor={kb.openEditor}
          violationUrl={violationUrl}
          cellUrl={cellUrl}
          selected={selectedStaffIds?.has(staff.id)}
          onToggleSelected={onToggleStaffSelected}
          profile={profileOf?.(staff.id)}
          onSelectRule={onSelectRule}
          onSelectTag={onSelectTag}
          onSelectAffinity={onSelectAffinity}
          inheritedScores={inheritedScores}
          staffUrl={staffUrlOf?.(staff.id)}
          focused={focusActive && !!selectedStaffIds?.has(staff.id)}
          dimmed={focusActive && !selectedStaffIds?.has(staff.id)}
          minDayOff={minDayOff}
          maxConsecutive={maxConsecutiveWorkdays}
          dayOffTarget={dayOffTarget}
          earlyShiftIds={earlyShiftIds}
          candidateHintOf={candidateHintOf}
          dayOffReasonOf={dayOffReasonOf}
          dayOffLabelOf={dayOffLabelOf}
          forcedCellOf={forcedCellOf}
          isDeadCell={isDeadCell}
          tallyCounts={tallyByStaff?.get(staff.id)?.byCategory}
          tallyTotal={tallyByStaff?.get(staff.id)?.total}
          tallyCategories={tallyCats.length > 0 ? tallyCats : undefined}
          showTallyTotal={showTallyTotal}
          showDays={showDays}
          showRight={showRight}
        />
      ));
    }

    const groups = groupStaffByDepartment(staffList);
    // Fragment を使って grid の直接の子として展開する（span で包むとグリッドが崩れる）
    return groups.flatMap(({ dept, members }) => [
      <Fragment key={`dept-header:${dept || "__none__"}`}>
        {/* 部署名（左固定） ＋ 日列分のセパレーター */}
        <div className="e-dept-label">
          <EditableDepartmentName id={dept} fallback="（部署未設定）" />
        </div>
        <div
          className="e-dept-sep"
          style={{ gridColumn: daysThroughSummarySpan }}
        />
      </Fragment>,
      ...members.map((staff) => (
        <SchedulingTableRow
          key={staff.id}
          staff={staff}
          days={days}
          precedingTail={precedingTail}
          schedule={schedule}
          shiftMap={shiftMap}
          violations={violations}
          getWishEntries={getWishEntries}
          selection={kb.selection}
          inputBuffer={kb.inputBuffer}
          onPressCell={kb.pressCell}
          onDragToCell={kb.dragToCell}
          isCutSource={clipboard?.isCutSource}
          isInRange={kb.isInRange}
          onOpenEditor={kb.openEditor}
          violationUrl={violationUrl}
          cellUrl={cellUrl}
          selected={selectedStaffIds?.has(staff.id)}
          onToggleSelected={onToggleStaffSelected}
          profile={profileOf?.(staff.id)}
          onSelectRule={onSelectRule}
          onSelectTag={onSelectTag}
          onSelectAffinity={onSelectAffinity}
          inheritedScores={inheritedScores}
          staffUrl={staffUrlOf?.(staff.id)}
          focused={focusActive && !!selectedStaffIds?.has(staff.id)}
          dimmed={focusActive && !selectedStaffIds?.has(staff.id)}
          minDayOff={minDayOff}
          maxConsecutive={maxConsecutiveWorkdays}
          dayOffTarget={dayOffTarget}
          earlyShiftIds={earlyShiftIds}
          candidateHintOf={candidateHintOf}
          dayOffReasonOf={dayOffReasonOf}
          dayOffLabelOf={dayOffLabelOf}
          forcedCellOf={forcedCellOf}
          isDeadCell={isDeadCell}
          tallyCounts={tallyByStaff?.get(staff.id)?.byCategory}
          tallyTotal={tallyByStaff?.get(staff.id)?.total}
          tallyCategories={tallyCats.length > 0 ? tallyCats : undefined}
          showTallyTotal={showTallyTotal}
          showDays={showDays}
          showRight={showRight}
        />
      )),
    ]);
  };

  return (
    <StyledWrap>
      <div
        className={`e-grid${compact ? " is-compact" : ""}`}
        style={{ gridTemplateColumns }}
        ref={kb.gridRef}
        tabIndex={0}
        role="grid"
        // 打っている最中はショートカット（Ctrl/Cmd+Z の世界線移動など）にキーを奪わせない
        data-text-editing={kb.editing ? "" : undefined}
        onKeyDown={kb.handleKeyDown}
        onCopy={kb.handleCopy}
        onCut={kb.handleCut}
        onPaste={kb.handlePaste}
        onMouseOver={(e) => {
          const el = (e.target as HTMLElement).closest("[data-cell-key]");
          const key = el?.getAttribute("data-cell-key") ?? null;
          setHoveredCell((prev) => (prev === key ? prev : key));
        }}
        onMouseLeave={() => setHoveredCell(null)}
      >
        {/* 予約情報（中/夕/泊・備考・婚礼）を日付ヘッダの「上」に読み取り専用で出す。
            嵩張るので折りたためるようにする。入力は専用バブルで行う（reservationInfoUrl を
            渡すとダブルクリックで開く）。行政版（hasGovTally）では不要。 */}
        {showTableExtras && reservationInfoUrl && !hasGovTally && (
          <>
            <div
              className="e-res-toggle"
              role="button"
              title="予約情報の表示/折りたたみ"
              onClick={() => setReservationCollapsed((v) => !v)}
            >
              <span className="e-res-caret">{reservationCollapsed ? "▶" : "▼"}</span>
              予約情報
            </div>
            <div
              className="e-res-toggle-bar"
              style={{ gridColumn: daysThroughSummarySpan }}
              title="予約情報の表示/折りたたみ"
              onClick={() => setReservationCollapsed((v) => !v)}
            />
            {!reservationCollapsed && (
              <ReservationInfoRows
                days={days}
                precedingCount={precedingDays.length}
                reservationInfo={reservationInfo}
                reservationInfoUrl={reservationInfoUrl}
                tallyColumnCount={tallyCats.length}
              />
            )}
          </>
        )}

        {/* ヘッダ行: 左上の角 + 日付ヘッダ + 休合計 + 早番日数 */}
        <div className="e-corner">
          <span className="e-corner-title">
            {schedule.period.label}
          </span>
          {/* スタッフ列に効く操作（部署別・部署フィルタ・可能勤務帯）。スタッフ列の真上＝
              このコーナーセルに入れて、何に効く操作なのかを位置で示す。 */}
          {showTableExtras && staffColumnActions && (
            <span className="e-corner-actions">{staffColumnActions}</span>
          )}
        </div>
        <PrecedingHeadCells days={precedingDays} previous={schedule.period.words.previous} />
        {showDays && days.map((day) => {
          const wd = day.weekday; // 0=日 6=土
          const warns = dayWarnings.get(day.key);
          const notes = dayNotesOf?.(day) ?? [];
          const busy = isBusyDay?.(day) ?? false;
          const inner = (
            <span
              className="e-day-inner"
              // 違反マーク（⚠）は嵩張るのでヘッダ色だけで示し、理由は title で読めるようにする
              title={[
                ...(warns ? warns.map((v) => v.message) : []),
                ...notes.flatMap((n) => (n.title ? [n.title] : [])),
                ...(busy ? ["繁忙日"] : []),
                `${day.label} の詳細を開く（ダブルクリック）`,
              ].join("\n")}
            >
              <span className="e-day-num">{day.day}</span>
              <span className="e-day-wd">{["日", "月", "火", "水", "木", "金", "土"][wd]}</span>
              {notes.map((note, i) => (
                <span
                  key={i}
                  className="e-day-note"
                  style={note.tone ? { color: DAY_NOTE_COLOR[note.tone] } : undefined}
                >
                  {note.label}
                </span>
              ))}
            </span>
          );
          return (
            <div
              key={day.key}
              // この列が「どの勤務表の、何日か」を名乗る（別の泡に出した日ごとの集計と、海が糸でつなぐ）。
              // 勤務表まで言う：日だけだと、別の勤務表の同じ日の列ともつながってしまう
              data-tie={`schedule:${schedule.id}/day:${day.key}`}
              data-tie-axis="x"
              className={`e-day-head${dayBubbleUrl ? " is-clickable" : ""}${
                wd === 0 ? " is-sun" : wd === 6 ? " is-sat" : ""
              }${warns ? " is-warn" : ""}${busy ? " is-busy" : ""}${onToggleBusyDay ? " is-busy-mode" : ""}`}
              style={busy ? { background: BUSY_DAY_BG } : undefined}
              onClick={onToggleBusyDay ? (e) => {
                e.stopPropagation();
                onToggleBusyDay(day);
              } : undefined}
            >
              {/* ObjectView がダブルクリックでの展開・data-url（origin-side で近くに出す）を担う。
                  展開先 URL は app 層から注入される（dayBubbleUrl）。
                  繁忙日モード中はクリックをトグルに使うので ObjectView を外す。 */}
              {dayBubbleUrl && !onToggleBusyDay ? (
                <ObjectView
                  type={SCHEDULE_DAY_VIEW_TYPE}
                  url={dayBubbleUrl(day)}
                  label={day.key}
                  openingPosition="origin-side"
                  fullWidth
                >
                  {inner}
                </ObjectView>
              ) : (
                inner
              )}
            </div>
          );
        })}
        {!showRight ? null : hasGovTally ? (
          <>
            {tallyCats.map((cat) => (
              <div key={`tally-h:${cat.name}`} className="e-tally-head" title={`月間の${cat.name}`}>
                {cat.name}
              </div>
            ))}
            {showTallyTotal && (
              <div className="e-tally-head is-total" title="月間休暇日数の計（週＋祝・代）">
                計
              </div>
            )}
          </>
        ) : (
          <>
            <div className="e-off-head" title="月間の休み日数">
              休
            </div>
            <div className="e-early-head" title="月間の早番日数">
              早
            </div>
          </>
        )}

        {/* スタッフ行（部署グルーピングあり/なし） */}
        {showStaffRows && renderStaffRows()}

        {/* メンバーの続き。行を足す・外す・並べ替えるのは勤務スタッフバブルの仕事 */}
        {showTableExtras && workingStaffSlot && (
          <>
            <div className="e-staff-foot">{workingStaffSlot}</div>
            <div
              className="e-staff-foot-bar"
              style={{ gridColumn: daysThroughSummarySpan }}
            />
          </>
        )}

        {/* 勤務帯ごと＋休みの人数集計（スタッフ行の後） */}
        {showSummary && summaryRows.map((row, rowIndex) => (
          <SummaryRow
            key={`sum:${row.key}`}
            row={row}
            days={days}
            precedingCount={precedingDays.length}
            rowIndex={rowIndex}
            editable={!!row.required && requiredEditable}
            // 減光するのは責任者ロール行だけ。フォーカス中のルールの行を残して他ロール行を退かせる。
            // 人数の行（必要人数・休み）はどのロールを見ているときも充足を読み取る土台なので減光しない。
            dimmed={focusActive && !!row.ruleKey && !focusedRuleKeys.has(row.ruleKey)}
            trailingSpan={rightColCount}
            onPressCell={kb.pressCell}
            isInRange={kb.isInRange}
            onEditRequired={(params) => {
              // クリックでもカーソルをそのセルに置いてからメニューを開く（居場所を揃える）
              kb.selectRequired(params.shiftName, params.day);
              setEditingRequired(params);
            }}
            selection={kb.selection}
            inputBuffer={kb.selection?.kind === "required" ? kb.inputBuffer : null}
            leaderViolationUrl={leaderViolationUrl}
          />
        ))}

        {/* ホバー中セルの制約関係（同じ責任者ルールの相手へ線を引く）を重ねる。
            .e-grid を基準に content 座標で絶対配置するので、スクロールに追従する。 */}
        {hoverInfo && (
          <ConstraintHoverOverlay
            gridRef={kb.gridRef}
            dayKey={hoverInfo.dayKey}
            groups={hoverInfo.groups}
          />
        )}

        {affinityHoverInfo && (
          <AffinityLinesOverlay
            gridRef={kb.gridRef}
            dayKey={affinityHoverInfo.dayKey}
            pairs={affinityHoverInfo.pairs}
          />
        )}

      </div>

      <RequiredEditMenu
        editingRequired={editingRequired}
        maxRequired={maxRequired}
        onClose={closeRequiredMenu}
        onApply={applyRequired}
      />

      {/* 勤務割当を選ぶ統合ドロップダウン（キーボード入力の候補 / ダブルクリックの選択肢を一本化） */}
      <ShiftSuggestionDropdown
        open={kb.editing}
        anchorEl={kb.anchorEl}
        suggestions={kb.suggestions}
        activeIndex={kb.activeIndex}
        onPick={kb.applySuggestion}
        onToggle={kb.toggleSuggestion}
        isInCell={kb.isInCells}
        faceOf={optionFaceFor}
        dayOffLabelOf={dayOffLabelOf}
      />
    </StyledWrap>
  );
};
