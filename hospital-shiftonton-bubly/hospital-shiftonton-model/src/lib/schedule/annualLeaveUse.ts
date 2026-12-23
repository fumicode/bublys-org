/**
 * 勤務表に入っている年休を、おやすみ財布へ渡す出入り（使用）として読む。
 *
 * ルール：**年休の勤務区分が入っている日は、その日数ぶん年休を使ったことになる。**
 * どの勤務区分が年休で何日ぶんかは、下の対応表 1 箇所で決める（勤務区分には効き目を持たせない）。
 * 既定の勤務区分の id で見分けるので、自分で足した「年休のような」勤務区分は数えない。
 */
import { Day } from "@bublys-org/toki-model";
import type { LeaveMovement } from "../leave/LeaveMovement.js";
import type { DutyType } from "./DutyType.js";
import { dutyTypeResolver } from "./dutyTally.js";
import type { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";

/** 年休の勤務区分の id → 使う日数 */
export const ANNUAL_LEAVE_DAYS: Readonly<Record<string, number>> = {
  "annual-leave": 1,
  "am-annual-leave": 0.5,
  "pm-annual-leave": 0.5,
};

/** その人が、この勤務表で使う年休（日の早い順） */
export function annualLeaveUseOf(
  schedule: MonthlyStaffSchedule,
  staffId: string,
  dutyTypes: readonly DutyType[],
  reason: string,
): LeaveMovement[] {
  const dutyTypeOf = dutyTypeResolver(dutyTypes);
  return schedule
    .assignmentsForStaff(staffId)
    .flatMap((a): LeaveMovement[] => {
      const dutyType = dutyTypeOf(a);
      const days = dutyType && ANNUAL_LEAVE_DAYS[dutyType.id];
      if (!days) return [];
      const day = Day.of(a.day.year, a.day.month, a.day.day);
      return [{ kind: "annual", direction: "use", days, day, reason }];
    })
    .sort((a, b) => a.day.compareTo(b.day));
}
