/**
 * 勤務表に入っている年休を、おやすみ財布へ渡す出入り（使用）として読む。
 *
 * ルール：**年休の勤怠区分が入っている日は、その日数ぶん年休を使ったことになる。**
 * どの区分が年休で何日ぶんかは、下の対応表 1 箇所で決める（勤怠区分には効き目を持たせない）。
 * 既定の区分の id で見分けるので、自分で足した「年休のような」区分は数えない。
 * セルは勤務と休暇を併せ持てるので、半日勤務＋半日年休の日も 0.5 日として数える。
 */
import { Day } from "@bublys-org/toki-model";
import type { LeaveMovement } from "../leave/LeaveMovement.js";
import type { SchedulingTable } from "../scheduling/schedule/SchedulingTable.js";
import type { ShiftVocabulary } from "../attendance/ShiftVocabulary.js";

/** 年休の勤怠区分の id → 使う日数 */
export const ANNUAL_LEAVE_DAYS: Readonly<Record<string, number>> = {
  "annual-leave": 1,
  "am-annual-leave": 0.5,
  "pm-annual-leave": 0.5,
};

/** その人が、この勤務表で使う年休（日の早い順）。古い記録の略号は vocabulary が id に読み替える */
export function annualLeaveUseOf(
  schedule: SchedulingTable,
  staffId: string,
  vocabulary: ShiftVocabulary,
  reason: string,
): LeaveMovement[] {
  return schedule
    .assignmentsForStaff(staffId)
    .flatMap((a) => {
      const day = Day.of(a.day.year, a.day.month, a.day.day);
      return a.slot.dayOffOrLeaveKindIds().flatMap((kindId): LeaveMovement[] => {
        const days = ANNUAL_LEAVE_DAYS[vocabulary.dayOffKindIdOf(kindId)];
        return days ? [{ kind: "annual", direction: "use", days, day, reason }] : [];
      });
    })
    .sort((a, b) => a.day.compareTo(b.day));
}
