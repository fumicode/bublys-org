import { describe, it, expect } from "vitest";
import { AttendanceSlot, GENERIC_DAY_OFF_KIND_ID } from "./AttendanceSlot.js";
import { ShiftAssignment, DAY_OFF } from "../scheduling/schedule/ShiftAssignment.js";
import { SchedulingTable } from "../scheduling/schedule/SchedulingTable.js";
import { CalendarMonthPeriod } from "../period/SchedulePeriod.js";

describe("勤怠予定（AttendanceSlot）", () => {
  it("1日に勤務と休日・休暇を両方持てる。休日・休暇は複数ありうる", () => {
    const slot = AttendanceSlot.work("shift-A")
      .addDayOffOrLeave("am-annual-leave")
      .addDayOffOrLeave("pm-exchange");
    expect(slot.isWorking).toBe(true);
    expect(slot.isWorkingWithLeave).toBe(true);
    expect(slot.isOffAllDay).toBe(false);
    expect(slot.kindIds()).toEqual(["shift-A", "am-annual-leave", "pm-exchange"]);
  });

  it("どちらも無ければ未定。休日・休暇だけなら丸1日の休み", () => {
    expect(AttendanceSlot.empty().isUndecided).toBe(true);
    const off = AttendanceSlot.dayOff("weekly");
    expect(off.isOffAllDay).toBe(true);
    expect(off.isWorking).toBe(false);
    expect(AttendanceSlot.dayOff().dayOffsOrLeaves[0].isGeneric).toBe(true);
  });

  it("同じ区分の休暇は1つまで。外せば元に戻り、勤務には触れない", () => {
    const slot = AttendanceSlot.work("early").addDayOffOrLeave("annual-leave");
    expect(slot.addDayOffOrLeave("annual-leave")).toBe(slot);
    const back = slot.removeDayOffOrLeave("annual-leave");
    expect(back.equals(AttendanceSlot.work("early"))).toBe(true);
    expect(slot.withWorkDayRole(undefined).isOffAllDay).toBe(true);
  });

  it("重ねる・外す・持っているかを、勤怠予定どうしで言える", () => {
    const am = AttendanceSlot.dayOff("am-annual-leave");
    const both = AttendanceSlot.work("shift-A").merge(am);
    expect(both.kindIds()).toEqual(["shift-A", "am-annual-leave"]);
    // 勤務は1つなので替わり、休暇は残る
    expect(both.merge(AttendanceSlot.work("shift-B")).kindIds()).toEqual(["shift-B", "am-annual-leave"]);
    expect(both.includes(am)).toBe(true);
    expect(both.includes(AttendanceSlot.work("shift-B"))).toBe(false);
    // 片方だけ外す。入っていないものを外しても変わらない
    expect(both.without(am).kindIds()).toEqual(["shift-A"]);
    expect(both.without(AttendanceSlot.work("shift-A")).isOffAllDay).toBe(true);
    expect(both.without(AttendanceSlot.work("shift-B"))).toBe(both);
  });

  it("保存形を往復できる", () => {
    const slot = AttendanceSlot.work("early").addDayOffOrLeave("annual-leave");
    expect(slot.toPlain()).toEqual({
      workDayRole: { kindId: "early" },
      dayOffsOrLeaves: [{ kindId: "annual-leave" }],
    });
    expect(AttendanceSlot.fromPlain(slot.toPlain()).equals(slot)).toBe(true);
  });
});

describe("勤務割当は勤怠予定を持つ", () => {
  const period = CalendarMonthPeriod.of(2026, 6);
  const day = period.days()[0];

  it("古い記録（勤務帯ID / 休み＋種別 / 未定）は勤怠予定として読める", () => {
    const work = ShiftAssignment.fromPlain({ staffId: "s", day: day.state, shift: "early" });
    expect(work.slot.equals(AttendanceSlot.work("early"))).toBe(true);
    const off = ShiftAssignment.fromPlain({ staffId: "s", day: day.state, shift: DAY_OFF, dayOffReason: "weekly" });
    expect(off.slot.equals(AttendanceSlot.dayOff("weekly"))).toBe(true);
    expect(off.dayOffReason).toBe("weekly");
    const plainOff = ShiftAssignment.fromPlain({ staffId: "s", day: day.state, shift: DAY_OFF });
    expect(plainOff.slot.dayOffOrLeaveKindIds()).toEqual([GENERIC_DAY_OFF_KIND_ID]);
    expect(plainOff.isDayOff).toBe(true);
    expect(plainOff.dayOffReason).toBeUndefined();
    const undecided = ShiftAssignment.fromPlain({ staffId: "s", day: day.state, shift: null });
    expect(undecided.isUndecided).toBe(true);
    expect(undecided.shift).toBeNull();
  });

  it("保存はどのセルも勤怠予定の形で書き、読み戻せる", () => {
    const off = ShiftAssignment.of({ staffId: "s", day, shift: DAY_OFF, dayOffReason: "weekly" });
    expect(off.toPlain()).toStrictEqual({
      staffId: "s", day: day.state, slot: { dayOffsOrLeaves: [{ kindId: "weekly" }] },
    });
    const work = ShiftAssignment.of({ staffId: "s", day, shift: "early" });
    expect(work.toPlain()).toStrictEqual({
      staffId: "s", day: day.state, slot: { workDayRole: { kindId: "early" }, dayOffsOrLeaves: [] },
    });
    const undecided = ShiftAssignment.of({ staffId: "s", day, shift: null });
    expect(undecided.toPlain()).toStrictEqual({ staffId: "s", day: day.state, slot: { dayOffsOrLeaves: [] } });
    const both = new ShiftAssignment({
      staffId: "s", day, slot: AttendanceSlot.work("shift-A").addDayOffOrLeave("pm-annual-leave"),
    });
    expect(both.toPlain()).toStrictEqual({
      staffId: "s",
      day: day.state,
      slot: { workDayRole: { kindId: "shift-A" }, dayOffsOrLeaves: [{ kindId: "pm-annual-leave" }] },
    });
    for (const a of [off, work, undecided, both]) {
      expect(ShiftAssignment.fromPlain(a.toPlain()).slot.equals(a.slot)).toBe(true);
    }
  });

  it("勤務表に半日勤務＋半日休みを置ける。1つに畳むと勤務に見え、休暇は勤怠予定から読める", () => {
    const table = SchedulingTable.create({ id: "t", storeId: "st", period })
      .setSlot("s", day, AttendanceSlot.work("shift-A").addDayOffOrLeave("pm-annual-leave"));
    expect(table.statusOf("s", day)).toEqual({ kind: "work", shiftId: "shift-A" });
    expect(table.slotOf("s", day).dayOffOrLeaveKindIds()).toEqual(["pm-annual-leave"]);
    const restored = SchedulingTable.fromPlain(table.toPlain());
    expect(restored.slotOf("s", day).equals(table.slotOf("s", day))).toBe(true);
    expect(table.setSlot("s", day, AttendanceSlot.empty()).getAssignment("s", day)).toBeUndefined();
  });
});
