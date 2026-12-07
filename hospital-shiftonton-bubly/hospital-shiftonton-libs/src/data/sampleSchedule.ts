import {
  MonthlyStaffSchedule,
  CalendarMonthPeriod,
  RequiredStaffing,
} from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルの勤務表（病院版）。1つだけ（2026年7月）。
 *
 * 必要人数は fromDayTypePatterns で平日/休日を分けて設定する。
 * 値は合成データ（実運用の必要最低配置と断定しない）。
 */
export function createSampleSchedules(): MonthlyStaffSchedule[] {
  const period = CalendarMonthPeriod.of(2026, 7);
  const days = period.days();

  const requiredStaffing = RequiredStaffing.fromDayTypePatterns(days, {
    weekday: { "日勤": 12, "準夜": 3, "深夜": 3 },
    weekend: { "日勤": 5, "準夜": 3, "深夜": 3 },
  });

  return [
    MonthlyStaffSchedule.create({
      id: "sched-2026-07",
      storeId: "store-1",
      period,
      requiredStaffing,
    }),
  ];
}
