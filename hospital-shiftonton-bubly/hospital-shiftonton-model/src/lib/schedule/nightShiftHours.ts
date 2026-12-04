/**
 * nightShiftHours — スタッフごとの夜勤時間集計
 *
 * DutyType の tallyContributions で夜勤カテゴリに寄与する勤務区分を見つけ、
 * その workingMinutes を合算する。72時間ルールの参考値として使う。
 *
 * 純粋関数。React も Redux も import しない。
 */
import type { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import type { DutyType } from "./DutyType.js";

/** スタッフ1人の夜勤時間集計 */
export type StaffNightShiftHours = {
  staffId: string;
  /** 夜勤回数 */
  count: number;
  /** 夜勤の合計実働時間（分） */
  totalMinutes: number;
  /** 夜勤の合計実働時間（時間。端数は小数） */
  totalHours: number;
};

/**
 * DutyType が夜勤カテゴリに寄与するかを判定し、寄与する場合の実働分を返す。
 * 寄与しなければ undefined。
 */
function nightWorkingMinutes(
  dt: DutyType,
  nightCategories: ReadonlySet<string>,
): number | undefined {
  const isNight = dt.tallyContributions.some((c) =>
    nightCategories.has(c.category),
  );
  if (!isNight) return undefined;
  return dt.workingMinutes ?? 0;
}

/**
 * DutyType ID → 夜勤実働分のマップを構築する。
 * 夜勤カテゴリに属さない DutyType は含まない。
 * 自動シフトの候補ソート（夜勤時間のバランシング）で使う。
 */
export function buildNightWorkMinutesById(
  dutyTypes: readonly DutyType[],
  nightCategories: readonly string[],
): ReadonlyMap<string, number> {
  const nightCatSet = new Set(nightCategories);
  const result = new Map<string, number>();
  for (const dt of dutyTypes) {
    const mins = nightWorkingMinutes(dt, nightCatSet);
    if (mins !== undefined) result.set(dt.id, mins);
  }
  return result;
}

/**
 * 勤務表の全スタッフの夜勤時間を集計する。
 *
 * @param nightCategories 夜勤とみなすタリーカテゴリ（例: ["準夜", "深夜"]）
 */
export function computeNightShiftHours(
  schedule: MonthlyStaffSchedule,
  staffIds: readonly string[],
  dutyTypes: readonly DutyType[],
  nightCategories: readonly string[],
): StaffNightShiftHours[] {
  const nightCatSet = new Set(nightCategories);

  const byId = new Map<string, DutyType>();
  for (const dt of dutyTypes) {
    byId.set(dt.id, dt);
  }

  return staffIds.map((staffId) => {
    let count = 0;
    let totalMinutes = 0;

    for (const a of schedule.assignmentsForStaff(staffId)) {
      if (!a.shiftId) continue;
      const dt = byId.get(a.shiftId);
      if (!dt) continue;
      const mins = nightWorkingMinutes(dt, nightCatSet);
      if (mins === undefined) continue;
      count++;
      totalMinutes += mins;
    }

    return {
      staffId,
      count,
      totalMinutes,
      totalHours: totalMinutes / 60,
    };
  });
}
