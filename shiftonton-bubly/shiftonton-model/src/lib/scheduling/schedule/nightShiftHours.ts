/**
 * nightShiftHours — スタッフごとの夜勤時間集計
 *
 * AttendanceKind の tallyContributions で夜勤カテゴリに寄与する勤怠区分を見つけ、
 * その夜勤時間を合算する。72時間ルールの参考値として使う。
 *
 * 夜勤時間の数え方:
 *   - 勤務時間の詳細（workHours）を持つ勤怠区分は、夜勤時間帯（毎日 16:30〜翌8:30）と
 *     重なる実働だけを数える。休憩と、帯の外の実働は数えない
 *   - 持たない勤怠区分は、開始〜終了の時間をまるごと数える
 *
 * 病院版固有。FormatId = "hospital" で有効になる。
 *
 * 純粋関数。React も Redux も import しない。
 */
import type { SchedulingTable } from "./SchedulingTable.js";
import type { AttendanceKind } from "../../attendance/AttendanceKind.js";
import { TimeRange } from "../work-hours/TimeRange.js";
import type { WorkHours } from "../work-hours/WorkHours.js";

/** 夜勤時間帯（16:30〜翌8:30）。毎日くり返す */
export const NIGHT_BAND = new TimeRange({ start: 16 * 60 + 30, end: 24 * 60 + 8 * 60 + 30 });

/**
 * 夜勤時間帯と重なる実働（分）。帯は毎日くり返すので、前日・当日・翌日の帯と比べる。
 * 例: 0:20〜8:50 の深夜は「前日 16:30〜当日 8:30」の帯と重なる。
 */
export function nightWorkMinutesOf(hours: WorkHours, band: TimeRange = NIGHT_BAND): number {
  return [-1440, 0, 1440].reduce((sum, d) => sum + hours.workMinutesWithin(band.shift(d)), 0);
}

/** スタッフ1人の夜勤時間集計 */
export type StaffNightShiftHours = {
  staffId: string;
  count: number;
  totalMinutes: number;
  totalHours: number;
};

/**
 * AttendanceKind が夜勤カテゴリに寄与するかを判定し、寄与する場合の実働分を返す。
 * 寄与しなければ undefined。
 *
 * AttendanceKind は workHours を直接持たないため、開始〜終了の時間から概算する。
 * workHours が AttendanceKind に追加されたらここを差し替える。
 */
function nightWorkingMinutes(
  ak: AttendanceKind,
  nightCategories: ReadonlySet<string>,
): number | undefined {
  const isNight = ak.tallyContributions.some((c) =>
    nightCategories.has(c.category),
  );
  if (!isNight) return undefined;
  if (ak.startMinute != null && ak.endMinute != null && ak.startMinute < ak.endMinute) {
    const range = new TimeRange({ start: ak.startMinute, end: ak.endMinute });
    return [-1440, 0, 1440].reduce((sum, d) => {
      const overlap = range.intersect(NIGHT_BAND.shift(d));
      return sum + (overlap?.minutes ?? 0);
    }, 0);
  }
  return 0;
}

/**
 * AttendanceKind ID → 夜勤実働分のマップを構築する。
 * 夜勤カテゴリに属さない区分は含まない。
 */
export function buildNightWorkMinutesById(
  attendanceKinds: readonly AttendanceKind[],
  nightCategories: readonly string[],
): ReadonlyMap<string, number> {
  const nightCatSet = new Set(nightCategories);
  const result = new Map<string, number>();
  for (const ak of attendanceKinds) {
    const mins = nightWorkingMinutes(ak, nightCatSet);
    if (mins !== undefined) result.set(ak.id, mins);
  }
  return result;
}

/**
 * 勤務表の全スタッフの夜勤時間を集計する。
 *
 * @param nightCategories 夜勤とみなすタリーカテゴリ（例: ["準夜", "深夜"]）
 */
export function computeNightShiftHours(
  schedule: SchedulingTable,
  staffIds: readonly string[],
  attendanceKinds: readonly AttendanceKind[],
  nightCategories: readonly string[],
): StaffNightShiftHours[] {
  const nightCatSet = new Set(nightCategories);

  const byId = new Map<string, AttendanceKind>();
  for (const ak of attendanceKinds) {
    byId.set(ak.id, ak);
  }

  return staffIds.map((staffId) => {
    let count = 0;
    let totalMinutes = 0;

    for (const a of schedule.assignmentsForStaff(staffId)) {
      if (!a.shiftId) continue;
      const ak = byId.get(a.shiftId);
      if (!ak) continue;
      const mins = nightWorkingMinutes(ak, nightCatSet);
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
