import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { DayOffStyle } from "../../staff/DayOffStyle.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";
import {
  DayOffPlacementConstraint,
  DAY_OFF_PLACEMENT,
} from "./DayOffPlacementConstraint.js";

describe("DayOffPlacementConstraint（休みの配置制約）", () => {
  const YEAR = 2026;
  const MONTH = 6;
  const SHIFT = "early";

  const emptySchedule = () =>
    SchedulingTable.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(YEAR, MONTH),
    });

  const day = (d: number) => WorkingDay.of(YEAR, MONTH, d);

  const assignShift = (
    s: SchedulingTable,
    staffId: string,
    from: number,
    to: number,
  ): SchedulingTable => {
    let result = s;
    for (let d = from; d <= to; d++) {
      result = result.assignShift(staffId, day(d), SHIFT);
    }
    return result;
  };

  const assignDayOff = (
    s: SchedulingTable,
    staffId: string,
    ...dayNums: number[]
  ): SchedulingTable => {
    let result = s;
    for (const d of dayNums) {
      result = result.assignDayOff(staffId, day(d));
    }
    return result;
  };

  describe("分散型", () => {
    const check = (s: SchedulingTable) =>
      new DayOffPlacementConstraint(() => DayOffStyle.spread()).check(s);

    test("散らした休みは違反なし", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignDayOff(s, "A", 7, 14, 21, 28);
      expect(check(s)).toHaveLength(0);
    });

    test("連休（2日続く休み）は違反", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignDayOff(s, "A", 10, 11);
      const violations = check(s);
      expect(violations).toHaveLength(2);
      expect(violations[0].constraintType).toBe(DAY_OFF_PLACEMENT);
      expect(violations[0].staffId).toBe("A");
      expect(violations[0].summary).toContain("連休");
    });

    test("3連休は3件の違反（各日ごと）", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignDayOff(s, "A", 10, 11, 12);
      expect(check(s)).toHaveLength(3);
    });
  });

  describe("連休型", () => {
    const check = (s: SchedulingTable) =>
      new DayOffPlacementConstraint(() => DayOffStyle.clustered()).check(s);

    test("2連休は違反なし", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignDayOff(s, "A", 10, 11, 20, 21);
      expect(check(s)).toHaveLength(0);
    });

    test("孤立した休み（隣に休みがない）は違反", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignDayOff(s, "A", 10);
      const violations = check(s);
      expect(violations).toHaveLength(1);
      expect(violations[0].summary).toContain("孤立");
    });

    test("2連休+孤立1つ → 違反1件", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignDayOff(s, "A", 10, 11, 20);
      const violations = check(s);
      expect(violations).toHaveLength(1);
      expect(violations[0].days[0].day).toBe(20);
    });
  });

  describe("人ごとに形が違う", () => {
    const check = (s: SchedulingTable) =>
      new DayOffPlacementConstraint((staffId) =>
        staffId === "A" ? DayOffStyle.spread() : DayOffStyle.clustered(),
      ).check(s);

    test("Aは分散型で連休が違反、Bは連休型で孤立が違反", () => {
      let s = emptySchedule();
      s = assignShift(s, "A", 1, 30);
      s = assignShift(s, "B", 1, 30);
      s = assignDayOff(s, "A", 10, 11);
      s = assignDayOff(s, "B", 15);

      const violations = check(s);
      const violationsA = violations.filter((v) => v.staffId === "A");
      const violationsB = violations.filter((v) => v.staffId === "B");
      expect(violationsA).toHaveLength(2);
      expect(violationsB).toHaveLength(1);
    });
  });

  test("休みが無い人は違反なし", () => {
    let s = emptySchedule();
    s = assignShift(s, "A", 1, 30);
    const violations = new DayOffPlacementConstraint(
      () => DayOffStyle.spread(),
    ).check(s);
    expect(violations).toHaveLength(0);
  });
});
