import { describe, expect, it } from "vitest";
import { annualLeaveUseOf } from "./annualLeaveUse.js";
import { createGovernmentAttendanceKindSet } from "../attendance/AttendanceKindSet.js";
import { AttendanceSlot } from "../attendance/AttendanceSlot.js";
import { ShiftVocabulary } from "../attendance/ShiftVocabulary.js";
import { SchedulingTable } from "../scheduling/schedule/SchedulingTable.js";
import { CalendarMonthPeriod } from "../period/SchedulePeriod.js";
import { LeaveWallet } from "../leave/LeaveWallet.js";
import { Day } from "@bublys-org/toki-model";

const period = CalendarMonthPeriod.of(2026, 6);
const days = period.days();
const vocabulary = ShiftVocabulary.of([], createGovernmentAttendanceKindSet("test").kinds);
const empty = SchedulingTable.create({ id: "s", storeId: "store-1", period });

describe("annualLeaveUseOf（勤務表の年休 → 財布の使用）", () => {
  it("年休は 1 日、半日年休は 0.5 日。ほかの休みは数えない", () => {
    const schedule = empty
      .setCell("a", days[9], { kind: "day-off", reason: "pm-annual-leave" })
      .setCell("a", days[2], { kind: "day-off", reason: "annual-leave" })
      .setCell("a", days[3], { kind: "day-off", reason: "special-leave" })
      .setCell("a", days[4], { kind: "day-off" })
      .setCell("b", days[5], { kind: "day-off", reason: "annual-leave" });
    const use = annualLeaveUseOf(schedule, "a", vocabulary, "6月の勤務表");
    expect(use.map((m) => [m.day.notation, m.days])).toEqual([
      ["2026-06-03", 1],
      ["2026-06-10", 0.5],
    ]);
    expect(use.every((m) => m.kind === "annual" && m.direction === "use")).toBe(true);
  });

  it("★ 勤務と半日年休を併せ持つ日も数え、古い記録の略号も年休として読む", () => {
    const schedule = empty
      .setSlot("a", days[2], AttendanceSlot.work("shift-A").addDayOffOrLeave("pm-annual-leave"))
      .setCell("a", days[5], { kind: "day-off", reason: "年" });
    const use = annualLeaveUseOf(schedule, "a", vocabulary, "");
    expect(use.map((m) => m.days)).toEqual([0.5, 1]);
  });

  it("★ 確定し直して渡し直しても、二重に引かれない", () => {
    const granted = LeaveWallet.open({ staffId: "a" }).grant("annual", {
      id: "g", amount: { days: 10 }, grantedOn: Day.of(2026, 4, 1), reason: "",
    });
    const v1 = empty.setCell("a", days[2], { kind: "day-off", reason: "annual-leave" });
    const v2 = v1.setCell("a", days[9], { kind: "day-off", reason: "am-annual-leave" });
    const today = Day.of(2026, 7, 1);
    const once = granted.replaceFrom("store-1:2026-06", annualLeaveUseOf(v1, "a", vocabulary, ""));
    expect(once.balanceOn("annual", today).label).toBe("9日");
    expect(once.replaceFrom("store-1:2026-06", annualLeaveUseOf(v1, "a", vocabulary, ""))).toBe(once);
    const again = once.replaceFrom("store-1:2026-06", annualLeaveUseOf(v2, "a", vocabulary, ""));
    expect(again.balanceOn("annual", today).label).toBe("8日4時間");
  });
});
