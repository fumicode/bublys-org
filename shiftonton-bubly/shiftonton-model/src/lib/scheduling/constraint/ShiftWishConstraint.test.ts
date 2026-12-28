import { describe, it, expect } from "vitest";
import { ShiftWishConstraint } from "./ShiftWishConstraint.js";
import { ShiftVocabulary } from "../../attendance/ShiftVocabulary.js";
import { AttendanceSlot } from "../../attendance/AttendanceSlot.js";
import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { StaffPeriodShiftWish } from "../schedule/StaffPeriodShiftWish.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { createGovernmentAttendanceKindSet } from "../../attendance/AttendanceKindSet.js";
import { createDefaultWorkShiftSet, createGovernmentWorkShiftSet } from "../../attendance/WorkShiftSet.js";

const period = CalendarMonthPeriod.of(2026, 6);
const day = WorkingDay.of(2026, 6, 1);
const table = () => SchedulingTable.create({ id: "t", storeId: "s", period });
const wishOf = (key: string, pref: "want" | "avoid" = "want") =>
  new Map([["a", StaffPeriodShiftWish.create({ staffId: "a", period }).setPreference(day, key, pref)]]);

describe("ShiftWishConstraint（希望と割当は id で比べる）", () => {
  const govShifts = createGovernmentWorkShiftSet("s").shifts;
  const gov = ShiftVocabulary.of(govShifts, createGovernmentAttendanceKindSet("k").kinds);
  const shiftNameById = new Map(govShifts.map((w) => [w.id, w.name]));

  it("年休の希望に年休を置けば、食い違いは無い", () => {
    const c = new ShiftWishConstraint({ wishByStaff: wishOf("day-off:annual-leave"), shiftNameById, vocabulary: gov });
    expect(c.check(table().assignDayOff("a", day, "annual-leave"))).toEqual([]);
  });

  it("略号で書かれた古い希望・古い休みの理由も、同じものとして比べる", () => {
    const c = new ShiftWishConstraint({ wishByStaff: wishOf("day-off:年"), shiftNameById, vocabulary: gov });
    expect(c.check(table().assignDayOff("a", day, "annual-leave"))).toEqual([]);
    expect(c.check(table().assignDayOff("a", day, "年"))).toEqual([]);
    const now = new ShiftWishConstraint({ wishByStaff: wishOf("day-off:annual-leave"), shiftNameById, vocabulary: gov });
    expect(now.check(table().assignDayOff("a", day, "年"))).toEqual([]);
  });

  it("別の種別の休みを置くと食い違い。メッセージは id ではなく呼び名で出る", () => {
    const c = new ShiftWishConstraint({ wishByStaff: wishOf("day-off:annual-leave"), shiftNameById, vocabulary: gov });
    const [v] = c.check(table().assignDayOff("a", day, "weekly"));
    expect(v.message).toContain("年○");
    expect(v.message).toContain("割当: 週");
    expect(v.message).not.toContain("annual-leave");
  });

  it("★ 勤務と休みを併せ持つ日は、どちらの希望とも比べる。種別なしの「休み」は丸1日の休みだけ", () => {
    const both = table().setSlot("a", day, AttendanceSlot.work("shift-A").addDayOffOrLeave("am-annual-leave"));
    const check = (key: string, pref?: "avoid") =>
      new ShiftWishConstraint({ wishByStaff: wishOf(key, pref), shiftNameById, vocabulary: gov }).check(both);
    expect(check("day-off:am-annual-leave")).toEqual([]);
    expect(check("work:shift-A")).toEqual([]);
    expect(check("work:shift-A", "avoid")).toHaveLength(1);
    expect(check("day-off")[0].message).toContain("＋AM年");
  });

  it("名前で書かれた古い勤務帯の希望も、id の割当と比べられる（ホテル版）", () => {
    const shifts = createDefaultWorkShiftSet("s").shifts;
    const hotel = ShiftVocabulary.of(shifts);
    const names = new Map(shifts.map((w) => [w.id, w.name]));
    const c = new ShiftWishConstraint({ wishByStaff: wishOf("work:早番", "avoid"), shiftNameById: names, vocabulary: hotel });
    const [v] = c.check(table().assignShift("a", day, "early"));
    expect(v.message).toContain("早番×");
    expect(c.check(table().assignShift("a", day, "late"))).toEqual([]);
  });
});
