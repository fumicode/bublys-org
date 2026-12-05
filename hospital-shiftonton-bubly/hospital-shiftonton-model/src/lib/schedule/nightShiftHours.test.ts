import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { CalendarMonthPeriod } from "./SchedulePeriod.js";
import { WorkingDay } from "./WorkingDay.js";
import { DutyType } from "./DutyType.js";
import { computeNightShiftHours } from "./nightShiftHours.js";

const NIGHT_CATEGORIES = ["準夜", "深夜"];

const pNight = DutyType.of("p-night", "準夜", "←", {
  present: true,
  start: { hour: 16, minute: 0 },
  end: { hour: 24, minute: 30 },
  breakMinutes: 45,
  tallyContributions: [{ category: "準夜", weight: 1 }],
});
const dNight = DutyType.of("d-night", "深夜", "→", {
  present: true,
  start: { hour: 0, minute: 20 },
  end: { hour: 8, minute: 50 },
  breakMinutes: 45,
  tallyContributions: [{ category: "深夜", weight: 1 }],
});
const dayShift = DutyType.of("day", "日勤A", "A", {
  present: true,
  start: { hour: 8, minute: 30 },
  end: { hour: 17, minute: 0 },
  breakMinutes: 45,
  tallyContributions: [{ category: "日勤", weight: 1 }],
});

const dutyTypes = [dayShift, pNight, dNight];

describe("computeNightShiftHours", () => {
  const period = CalendarMonthPeriod.of(2026, 6);
  const d1 = WorkingDay.of(2026, 6, 1);
  const d2 = WorkingDay.of(2026, 6, 2);
  const d3 = WorkingDay.of(2026, 6, 3);

  const emptySchedule = MonthlyStaffSchedule.create({
    id: "s1",
    storeId: "store-1",
    period,
  });

  test("夜勤なしなら 0回・0時間", () => {
    const schedule = emptySchedule.assignShift("A", d1, "day");
    const [result] = computeNightShiftHours(schedule, ["A"], dutyTypes, NIGHT_CATEGORIES);
    expect(result.count).toBe(0);
    expect(result.totalMinutes).toBe(0);
    expect(result.totalHours).toBe(0);
  });

  test("準夜1回 = 465分 = 7.75h", () => {
    const schedule = emptySchedule.assignShift("A", d1, "p-night");
    const [result] = computeNightShiftHours(schedule, ["A"], dutyTypes, NIGHT_CATEGORIES);
    expect(result.count).toBe(1);
    expect(result.totalMinutes).toBe(465);
    expect(result.totalHours).toBe(7.75);
  });

  test("準夜1回 + 深夜1回 = 930分 = 15.5h", () => {
    const schedule = emptySchedule
      .assignShift("A", d1, "p-night")
      .assignShift("A", d2, "d-night");
    const [result] = computeNightShiftHours(schedule, ["A"], dutyTypes, NIGHT_CATEGORIES);
    expect(result.count).toBe(2);
    expect(result.totalMinutes).toBe(930);
    expect(result.totalHours).toBe(15.5);
  });

  test("日勤は夜勤時間に算入しない", () => {
    const schedule = emptySchedule
      .assignShift("A", d1, "day")
      .assignShift("A", d2, "p-night")
      .assignShift("A", d3, "day");
    const [result] = computeNightShiftHours(schedule, ["A"], dutyTypes, NIGHT_CATEGORIES);
    expect(result.count).toBe(1);
    expect(result.totalMinutes).toBe(465);
  });

  test("複数スタッフを個別に集計", () => {
    const schedule = emptySchedule
      .assignShift("A", d1, "p-night")
      .assignShift("A", d2, "p-night")
      .assignShift("B", d1, "d-night");
    const results = computeNightShiftHours(schedule, ["A", "B"], dutyTypes, NIGHT_CATEGORIES);
    expect(results[0].count).toBe(2);
    expect(results[0].totalMinutes).toBe(930);
    expect(results[1].count).toBe(1);
    expect(results[1].totalMinutes).toBe(465);
  });

  test("割当なし（未定）のスタッフは 0", () => {
    const [result] = computeNightShiftHours(emptySchedule, ["A"], dutyTypes, NIGHT_CATEGORIES);
    expect(result.count).toBe(0);
    expect(result.totalMinutes).toBe(0);
  });
});
