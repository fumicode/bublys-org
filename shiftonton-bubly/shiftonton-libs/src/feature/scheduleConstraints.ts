/**
 * scheduleConstraints — 勤務表に適用する制約のリスト（単一ソース）
 *
 * グリッド（赤線表示）と違反バブル（詳細表示）の両方が、ここで定義した同じ制約で
 * checkConstraints する。制約は勤務表の state には保存せず、ここから注入する。
 *
 * 制約の生成は ConstraintSet.allConstraints(sources) に集約されている。
 * この関数は ConstraintSet が無い場合（まだ読めないとき）のフォールバックと、
 * AttendanceKind[] → shiftIdsOf / shiftNameById の変換を担う薄いアダプタ。
 */
import {
  ConstraintSet,
  type ConstraintSources,
  type AttendanceKind,
  DayOffStyle,
  type ScheduleConstraint,
  type Staff,
  type StaffPeriodShiftWish,
  type WorkingStaffGroup,
  ShiftVocabulary,
} from "@bublys-org/shiftonton-model";

/** 休みの複数案を何案つくるか（世界線で見比べる） */
export const DAY_OFF_CANDIDATE_COUNT = 3;

/**
 * その人がこの勤務表で使う休みの形を引く関数を作る（解決済み）。
 * 優先順: ConstraintSet の個人オーバーライド → Staff の既定値 → ConstraintSet の全体デフォルト。
 * 自動シフト・名前の横の印・休みの役目の読み解きが、全部同じ引き方で引く。
 */
export const resolvedDayOffStyleOf = (
  constraintSet: ConstraintSet | undefined,
  staffList: readonly Staff[]
): ((staffId: string) => DayOffStyle) | undefined => {
  if (!constraintSet?.checkDayOffPlacement) return undefined;
  const byId = new Map(staffList.map((s) => [s.id, s]));
  return (staffId) => {
    const override = constraintSet.dayOffStyleOverrideOf(staffId);
    if (override) return override;
    const staff = byId.get(staffId);
    if (staff?.dayOffStyle && !staff.dayOffStyle.equals(DayOffStyle.DEFAULT)) {
      return staff.dayOffStyle;
    }
    return constraintSet.defaultDayOffStyle;
  };
};

/**
 * AttendanceKind[] から ConstraintSources の shiftIdsOf / shiftNameById を組む。
 * scheduleConstraintsOf と、候補計算・自動シフトの両方から使うヘルパー。
 */
export const buildShiftLookups = (
  workShifts: AttendanceKind[]
): Pick<ConstraintSources, "shiftIdsOf" | "shiftNameById"> => ({
  shiftIdsOf: (shiftName: string) =>
    workShifts.filter((w) => w.name === shiftName).map((w) => w.id),
  shiftNameById: new Map(workShifts.map((w) => [w.id, w.name])),
});

/**
 * **その勤務表に効く制約リスト。** 違反表示（赤線・違反バブル）と自動シフトは、これで組んだ
 * 同じリストを使う。別々に組むと「画面は違反と言うのに自動シフトはそれを作る」がずれて起きる。
 *
 * 内部では ConstraintSet.allConstraints(sources) に委譲する。
 * ConstraintSet がまだ読めないときは既定値で空のセットを作り、既定の ON/OFF で返す。
 */
export const scheduleConstraintsOf = (args: {
  constraintSet: ConstraintSet | undefined;
  workShifts: AttendanceKind[];
  wishByStaff: Map<string, StaffPeriodShiftWish>;
  staffGroup: WorkingStaffGroup | undefined;
  attendanceKinds?: readonly AttendanceKind[];
  staffList?: readonly Staff[];
}): ScheduleConstraint[] => {
  const { constraintSet, workShifts, wishByStaff, staffGroup, attendanceKinds, staffList } = args;
  const set = constraintSet ?? ConstraintSet.empty("fallback");
  const { shiftIdsOf, shiftNameById } = buildShiftLookups(workShifts);
  const dayOffStyleOf = staffList
    ? (() => {
        const byId = new Map(staffList.map((s) => [s.id, s]));
        return (staffId: string) => byId.get(staffId)?.dayOffStyle ?? DayOffStyle.DEFAULT;
      })()
    : undefined;
  const staffNameById = staffList
    ? new Map(staffList.map((s) => [s.id, s.name]))
    : undefined;
  return set.allConstraints({
    shiftIdsOf,
    shiftNameById,
    vocabulary: ShiftVocabulary.of(workShifts, attendanceKinds ?? []),
    wishByStaff,
    staffGroup,
    attendanceKinds,
    staffNameById,
    dayOffStyleOf,
  });
};
