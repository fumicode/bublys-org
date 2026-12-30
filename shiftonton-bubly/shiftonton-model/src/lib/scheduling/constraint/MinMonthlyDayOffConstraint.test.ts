import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { MinMonthlyDayOffConstraint } from "./MinMonthlyDayOffConstraint.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";
import { AttendanceKind } from "../../attendance/AttendanceKind.js";

describe("MinMonthlyDayOffConstraint", () => {
  it("空の勤務表（全員未定）は違反にしない（まだ達成不可能ではない）", () => {
    const schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6), // 30日
    });
    const constraints = [new MinMonthlyDayOffConstraint(8)];
    expect(schedule.checkConstraints(constraints)).toEqual([]);
  });

  it("1セルだけ出勤/休みにしても、残り日数でまだ届く見込みなら違反にしない", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, 1), {
      kind: "work",
      shiftId: "early",
    });
    const constraints = [new MinMonthlyDayOffConstraint(8)];
    expect(schedule.checkConstraints(constraints)).toEqual([]);
  });

  it("残りの未定日を全部休みにしても最低日数に届かなければ違反にする", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6), // 30日
    });
    // 1〜25日を出勤済みにする → 残り5日（26〜30）を全部休みにしても5日にしかならず、8日に届かない
    for (let d = 1; d <= 25; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "work",
        shiftId: "early",
      });
    }
    const constraints = [new MinMonthlyDayOffConstraint(8)];
    const violations = schedule.checkConstraints(constraints);
    expect(violations.length).toBe(1);
    expect(violations[0].staffId).toBe("s1");
    expect(violations[0].days).toEqual([]);
  });

  it("既に最低日数に届いていれば違反にしない", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    for (let d = 1; d <= 8; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "day-off",
      });
    }
    const constraints = [new MinMonthlyDayOffConstraint(8)];
    expect(schedule.checkConstraints(constraints)).toEqual([]);
  });
});

// --- 行政版: AttendanceKind の集計「計」で判定 ---

const govKinds: AttendanceKind[] = [
  AttendanceKind.of("dt-day", "日勤", "日", { category: "work", start: { hour: 8, minute: 30 }, end: { hour: 17, minute: 15 }, tallyContributions: [] }),
  AttendanceKind.of("dt-weekly", "週休", "週休", { category: "dayOff", tallyContributions: [{ category: "週", weight: 1.0 }] }),
  AttendanceKind.of("dt-holiday-sub", "祝日・代休", "祝代", { category: "dayOff", tallyContributions: [{ category: "祝・代", weight: 1.0 }] }),
  AttendanceKind.of("dt-annual", "年休", "年休", { category: "leave", tallyContributions: [{ category: "年休", weight: 1.0, countsTowardTotal: false }] }),
  AttendanceKind.of("dt-am-annual", "AM年休", "AM年", { category: "work", start: { hour: 13 }, end: { hour: 17, minute: 15 }, tallyContributions: [{ category: "年休", weight: 0.5, countsTowardTotal: false }] }),
];

describe("MinMonthlyDayOffConstraint（行政版・AttendanceKind集計）", () => {
  it("attendanceKinds なしの場合は従来どおり生の休み日数で判定する", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    for (let d = 1; d <= 25; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "work",
        shiftId: "dt-day",
      });
    }
    // attendanceKinds なし → 生の休み日数 = 0, 未定 = 5 → 0+5 < 8 → 違反
    const constraint = new MinMonthlyDayOffConstraint(8);
    const violations = schedule.checkConstraints([constraint]);
    expect(violations.length).toBe(1);
  });

  it("週休・祝代は「計」に算入され、最低日数に届けば違反にしない", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    // 1〜22日を出勤 → 残り8日（23〜30）
    for (let d = 1; d <= 22; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "work",
        shiftId: "dt-day",
      });
    }
    // 23〜26を週休 (4日), 27〜30を祝代 (4日) → 計 = 8
    for (let d = 23; d <= 26; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "day-off",
        reason: "週休",
      });
    }
    for (let d = 27; d <= 30; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "day-off",
        reason: "祝代",
      });
    }
    const constraint = new MinMonthlyDayOffConstraint(8, govKinds);
    expect(schedule.checkConstraints([constraint])).toEqual([]);
  });

  it("年休は「計」に算入されないので、年休だけでは最低日数に届かない", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    // 1〜22日を出勤、23〜30の8日を年休にする
    for (let d = 1; d <= 22; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "work",
        shiftId: "dt-day",
      });
    }
    for (let d = 23; d <= 30; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "day-off",
        reason: "年休",
      });
    }
    // 年休は countsTowardTotal: false → 計 = 0, 未定 = 0 → 0 < 8 → 違反
    const constraint = new MinMonthlyDayOffConstraint(8, govKinds);
    const violations = schedule.checkConstraints([constraint]);
    expect(violations.length).toBe(1);
    expect(violations[0].message).toContain("休みの計が");
  });

  it("未定セルが十分にあれば達成可能とみなし違反にしない", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    // 1〜20日を出勤 → 残り10日は未定 → 計0 + 10*1.0 = 10 ≥ 8 → 違反なし
    for (let d = 1; d <= 20; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "work",
        shiftId: "dt-day",
      });
    }
    const constraint = new MinMonthlyDayOffConstraint(8, govKinds);
    expect(schedule.checkConstraints([constraint])).toEqual([]);
  });

  it("週休+未定で足りるなら違反にしない（混在チェック）", () => {
    let schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    // 1〜25日を出勤（残り5日: 26〜30）
    for (let d = 1; d <= 25; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "work",
        shiftId: "dt-day",
      });
    }
    // 26〜28を週休（計3）、29〜30は未定（+2*1.0=5） → 計3+2=5 < 8 → 違反
    for (let d = 26; d <= 28; d++) {
      schedule = schedule.setCell("s1", WorkingDay.of(2026, 6, d), {
        kind: "day-off",
        reason: "週休",
      });
    }
    const constraint = new MinMonthlyDayOffConstraint(8, govKinds);
    const violations = schedule.checkConstraints([constraint]);
    expect(violations.length).toBe(1);
  });

  it("空の勤務表（全員未定）は attendanceKinds ありでも違反にしない", () => {
    const schedule = SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
    });
    const constraint = new MinMonthlyDayOffConstraint(8, govKinds);
    expect(schedule.checkConstraints([constraint])).toEqual([]);
  });
});
