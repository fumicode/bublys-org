import { describe, expect, it } from "vitest";
import { annualLeaveUseOf } from "./annualLeaveUse.js";
import { createHospitalDutyTypeSet } from "./DutyTypeSet.js";
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { CalendarMonthPeriod } from "./SchedulePeriod.js";
import { LeaveWallet } from "../leave/LeaveWallet.js";
import { Day } from "@bublys-org/toki-model";

const period = CalendarMonthPeriod.of(2026, 6);
const days = period.days();
const dutyTypes = createHospitalDutyTypeSet("test").types;
const empty = MonthlyStaffSchedule.create({ id: "s", storeId: "store-1", period });

describe("annualLeaveUseOf（勤務表の年休 → 財布の使用）", () => {
  it("年休は 1 日、半日年休は 0.5 日。ほかの休みは数えない", () => {
    const schedule = empty
      .setCell("a", days[9], { kind: "day-off", reason: "PM年休" })
      .setCell("a", days[2], { kind: "day-off", reason: "年休" })
      .setCell("a", days[3], { kind: "day-off", reason: "特別休暇" })
      .setCell("a", days[4], { kind: "day-off" })
      .setCell("b", days[5], { kind: "day-off", reason: "年休" });
    const use = annualLeaveUseOf(schedule, "a", dutyTypes, "6月の勤務表");
    expect(use.map((m) => [m.day.notation, m.days])).toEqual([
      ["2026-06-03", 1],
      ["2026-06-10", 0.5],
    ]);
    expect(use.every((m) => m.kind === "annual" && m.direction === "use")).toBe(true);
  });

  it("★ 確定し直して渡し直しても、二重に引かれない", () => {
    const granted = LeaveWallet.open({ staffId: "a" }).grant("annual", {
      id: "g", amount: { days: 10 }, grantedOn: Day.of(2026, 4, 1), reason: "",
    });
    const v1 = empty.setCell("a", days[2], { kind: "day-off", reason: "年休" });
    const v2 = v1.setCell("a", days[9], { kind: "day-off", reason: "AM年休" });
    const today = Day.of(2026, 7, 1);
    const once = granted.replaceFrom("store-1:2026-06", annualLeaveUseOf(v1, "a", dutyTypes, ""));
    expect(once.balanceOn("annual", today).label).toBe("9日");
    expect(once.replaceFrom("store-1:2026-06", annualLeaveUseOf(v1, "a", dutyTypes, ""))).toBe(once);
    const again = once.replaceFrom("store-1:2026-06", annualLeaveUseOf(v2, "a", dutyTypes, ""));
    expect(again.balanceOn("annual", today).label).toBe("8日4時間");
  });
});
