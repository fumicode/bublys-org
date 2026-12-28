import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { ShiftLeaderRule } from "./ShiftLeaderRule.js";
import { ShiftLeaderConstraint } from "./ShiftLeaderConstraint.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";
import { WorkingDay } from "../../period/WorkingDay.js";

describe("ShiftLeaderConstraint の違反の要約", () => {
  const schedule = SchedulingTable.create({
    id: "sched-1",
    storeId: "store-1",
    period: CalendarMonthPeriod.of(2026, 6),
  });
  const rule = (minCount: number) =>
    new ShiftLeaderRule({
      key: "early",
      label: "早責",
      shiftId: "early",
      leaderStaffIds: ["L1", "L2"],
      minCount,
    });

  test("ルール名だけにせず、どうなっているか（不在）を添える", () => {
    const [v] = new ShiftLeaderConstraint(rule(1), ["early"]).check(schedule);
    expect(v.summary).toBe("早責が不在");
  });

  test("最低人数が2人以上なら、今の人数と最低人数を添える", () => {
    const [v] = new ShiftLeaderConstraint(rule(2), ["early"]).check(schedule);
    expect(v.summary).toBe("早責が0/2人");
  });

  test("要約は plain を通しても残り、無ければ message を使う", () => {
    const [v] = new ShiftLeaderConstraint(rule(1), ["early"]).check(schedule);
    expect(ConstraintViolation.fromPlain(v.toPlain()).summary).toBe(v.summary);
    const plain = { ...v.toPlain(), summary: undefined };
    expect(ConstraintViolation.fromPlain(plain).summary).toBe(v.message);
  });
});

describe("ShiftLeaderConstraint の dayTypeFilter", () => {
  const schedule = SchedulingTable.create({
    id: "sched-1",
    storeId: "store-1",
    period: CalendarMonthPeriod.of(2026, 6),
  });
  const allDays = schedule.workingDays();

  test("dayTypeFilter=weekday のルールは土日に違反を出さない", () => {
    const weekdayRule = new ShiftLeaderRule({
      key: "day-leader-a",
      label: "日勤L(A)",
      shiftId: "leader",
      leaderStaffIds: [],
      minCount: 1,
      dayTypeFilter: "weekday",
    });
    const constraint = new ShiftLeaderConstraint(weekdayRule, ["leader"]);
    const violations = constraint.check(schedule);
    const violatedDayKeys = new Set(violations.map((v) => v.days[0].key));

    const weekdays = allDays.filter((d) => d.isWeekday);
    const weekends = allDays.filter((d) => d.isWeekend);

    expect(weekdays.length).toBeGreaterThan(0);
    expect(weekends.length).toBeGreaterThan(0);

    for (const wd of weekdays) {
      expect(violatedDayKeys.has(wd.key)).toBe(true);
    }
    for (const we of weekends) {
      expect(violatedDayKeys.has(we.key)).toBe(false);
    }
  });

  test("dayTypeFilter=weekend のルールは平日に違反を出さない", () => {
    const weekendRule = new ShiftLeaderRule({
      key: "weekend-leader",
      label: "休日L",
      shiftId: "leader",
      leaderStaffIds: [],
      minCount: 1,
      dayTypeFilter: "weekend",
    });
    const constraint = new ShiftLeaderConstraint(weekendRule, ["leader"]);
    const violations = constraint.check(schedule);
    const violatedDayKeys = new Set(violations.map((v) => v.days[0].key));

    const weekdays = allDays.filter((d) => d.isWeekday);
    const weekends = allDays.filter((d) => d.isWeekend);

    for (const wd of weekdays) {
      expect(violatedDayKeys.has(wd.key)).toBe(false);
    }
    for (const we of weekends) {
      expect(violatedDayKeys.has(we.key)).toBe(true);
    }
  });

  test("dayTypeFilter 未設定のルールは全日に違反を出す", () => {
    const allDayRule = new ShiftLeaderRule({
      key: "all-leader",
      label: "全日L",
      shiftId: "leader",
      leaderStaffIds: [],
      minCount: 1,
    });
    const constraint = new ShiftLeaderConstraint(allDayRule, ["leader"]);
    const violations = constraint.check(schedule);
    expect(violations.length).toBe(allDays.length);
  });

  test("祝日フラグ付きの平日は weekday ルールの対象外", () => {
    const day = WorkingDay.of(2026, 6, 1); // 月曜
    const holiday = day.withHoliday(true);

    const weekdayRule = new ShiftLeaderRule({
      key: "day-leader",
      label: "日勤L",
      shiftId: "leader",
      leaderStaffIds: [],
      minCount: 1,
      dayTypeFilter: "weekday",
    });

    expect(weekdayRule.appliesToDay(schedule, day)).toBe(true);
    expect(weekdayRule.appliesToDay(schedule, holiday)).toBe(false);
  });
});
