import { useMemo } from "react";
import {
  Staff,
  staffProfileOf,
  type AffinityRule,
  type DayOffStyle,
  type ShiftLeaderRule,
  type StaffProfile,
  type WorkingStaffGroup,
  ShiftVocabulary,
  type AttendanceKind,
} from "../domain/index.js";
import { useWorld } from "../objects/world.js";
import { STAFF_TYPE } from "../objects/shiftontonObjects.js";

/**
 * その勤務表での、人ごとのスタッフプロファイルを引く関数を作る（#236）。
 * 勤務表・日別バブルの名前の横の記号は、どれもこれで引く（描くのは ui/ProfileMarks）。
 *
 * - 絵文字タグ … Staff.tags（フリーフォーム）
 * - 責任者     … 勤務表の制約セット（leaderRules）
 * - 相性       … 制約セットの AffinityRule[]
 * - 休みの形   … Staff の既定 → WorkingStaffMember で上書き
 *
 * globalStaffById: タグは pinned の焼き付けが古い可能性があるので、
 * APP スコープの最新 Staff を渡すとそちらのタグを使う。
 */
export const staffProfileResolver = ({
  staffList,
  staffGroup,
  leaderRules,
  affinityRules,
  globalStaffById,
  dayOffStyleOf,
  workShifts,
}: {
  staffList: readonly Staff[];
  staffGroup?: WorkingStaffGroup;
  leaderRules?: readonly ShiftLeaderRule[];
  affinityRules?: readonly AffinityRule[];
  globalStaffById?: ReadonlyMap<string, Staff>;
  dayOffStyleOf?: (staffId: string) => DayOffStyle;
  /** 勤務帯（責任者マークの説明に呼び名を出すため。ルールは勤務帯を id で指す） */
  workShifts?: readonly AttendanceKind[];
}): ((staffId: string) => StaffProfile) => {
  const vocabulary = workShifts ? ShiftVocabulary.of(workShifts) : undefined;
  const shiftLabelOf = vocabulary ? (shiftId: string) => vocabulary.shiftLabelOf(shiftId) : undefined;
  const byId = new Map(staffList.map((s) => [s.id, s]));
  const cache = new Map<string, StaffProfile>();
  return (staffId) => {
    const cached = cache.get(staffId);
    if (cached) return cached;
    let staff = byId.get(staffId);
    // タグは APP スコープの最新値を使う（pinned の焼き付けは古い可能性がある）
    if (staff && globalStaffById) {
      const global = globalStaffById.get(staffId);
      if (global && global.tags !== staff.tags) {
        staff = new Staff({
          ...staff.state,
          tags: global.tags.length > 0 ? [...global.tags] : undefined,
        });
      }
    }
    const staffNameOf = globalStaffById
      ? (id: string) => globalStaffById.get(id)?.name ?? byId.get(id)?.name
      : (id: string) => byId.get(id)?.name;
    const profile = staffProfileOf(staffId, {
      staff,
      member: staffGroup?.memberOf(staffId),
      leaderRules,
      affinityRules,
      staffNameOf,
      shiftLabelOf,
      dayOffStyleOf,
    });
    cache.set(staffId, profile);
    return profile;
  };
};

/**
 * APP スコープの Staff を ID → インスタンスのマップで返す。
 * pinned の焼き付けが古い場合にタグの最新値を引くために使う。
 */
export function useGlobalStaffById(): ReadonlyMap<string, Staff> {
  const world = useWorld();
  const shells = world.app.shells<Staff>(STAFF_TYPE);
  return useMemo(
    () => new Map(shells.map((s) => [s.object.id, s.object])),
    [shells]
  );
}
