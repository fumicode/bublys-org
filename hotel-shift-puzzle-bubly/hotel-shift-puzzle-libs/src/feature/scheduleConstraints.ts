/**
 * scheduleConstraints — 勤務表に適用する制約のリスト（単一ソース）
 *
 * グリッド（赤線表示）と違反バブル（詳細表示）の両方が、ここで定義した同じ制約で
 * checkConstraints する。制約は勤務表の state には保存せず、ここから注入する。
 *
 * 制約の生成は ConstraintSet.allConstraints(sources) に集約されている。
 * この関数は ConstraintSet が無い場合（まだ読めないとき）のフォールバックと、
 * WorkShift[] → shiftIdsOf / shiftNameById の変換を担う薄いアダプタ。
 */
import {
  ConstraintSet,
  type ConstraintSources,
  type DutyType,
  type ScheduleConstraint,
  type StaffMonthlyShiftWish,
  type WorkShift,
  type WorkingStaffGroup,
} from "@bublys-org/hotel-shift-puzzle-model";

/** 休みの複数案を何案つくるか（世界線で見比べる） */
export const DAY_OFF_CANDIDATE_COUNT = 3;

/**
 * WorkShift[] から ConstraintSources の shiftIdsOf / shiftNameById を組む。
 * scheduleConstraintsOf と、候補計算・自動シフトの両方から使うヘルパー。
 */
export const buildShiftLookups = (
  workShifts: WorkShift[]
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
  workShifts: WorkShift[];
  wishByStaff: Map<string, StaffMonthlyShiftWish>;
  staffGroup: WorkingStaffGroup | undefined;
  dutyTypes?: readonly DutyType[];
}): ScheduleConstraint[] => {
  const { constraintSet, workShifts, wishByStaff, staffGroup, dutyTypes } = args;
  const set = constraintSet ?? ConstraintSet.empty("fallback");
  const { shiftIdsOf, shiftNameById } = buildShiftLookups(workShifts);
  return set.allConstraints({
    shiftIdsOf,
    shiftNameById,
    wishByStaff,
    staffGroup,
    dutyTypes,
  });
};

// --- 後方互換 ---

/** @deprecated ConstraintSet.allConstraints(sources) を直接使うこと。 */
export type ScheduleConstraintContext = {
  wishByStaff: Map<string, StaffMonthlyShiftWish>;
  shiftNameById: Map<string, string>;
};

/** @deprecated ConstraintSet.allConstraints(sources) を直接使うこと。 */
export type BuildScheduleConstraintsArgs = {
  modelConstraints?: ScheduleConstraint[];
  wish?: ScheduleConstraintContext;
  allowedShift?: {
    staffGroup: WorkingStaffGroup;
    shiftNameById: Map<string, string>;
  };
};

/** @deprecated ConstraintSet.allConstraints(sources) を直接使うこと。 */
export { buildScheduleConstraints } from "./scheduleConstraintsCompat.js";
