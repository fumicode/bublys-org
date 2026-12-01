import {
  MonthlyStaffSchedule,
  CalendarMonthPeriod,
} from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルの勤務表（病院版）。1つだけ（2026年7月）。
 * 需要（必要人数）は空。勤務区分ベースの必要人数は今後のPhaseで設定する。
 */
export function createSampleSchedules(): MonthlyStaffSchedule[] {
  return [
    MonthlyStaffSchedule.create({
      id: "sched-2026-07",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 7),
    }),
  ];
}
