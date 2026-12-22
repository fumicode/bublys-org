import { describe, it, expect } from "vitest";
import { HolidayCalendar } from "./holiday.js";
import type { Holiday } from "./holiday.js";
import type { CalendarDate } from "./kyureki.js";

const umi: Holiday = { date: { year: 2026, month: 7, day: 20 }, name: "海の日" };
const yamanohi: Holiday = { date: { year: 2026, month: 8, day: 11 }, name: "山の日" };

describe("HolidayCalendar", () => {
  it("空の一覧から始められる", () => {
    const cal = HolidayCalendar.empty(2026);
    expect(cal.year).toBe(2026);
    expect(cal.holidays).toHaveLength(0);
  });

  it("祝日を引ける", () => {
    const cal = HolidayCalendar.of(2026, [umi, yamanohi]);
    expect(cal.holidayOf({ year: 2026, month: 7, day: 20 })).toEqual(umi);
    expect(cal.isHoliday({ year: 2026, month: 7, day: 20 })).toBe(true);
  });

  it("祝日でない日は undefined", () => {
    const cal = HolidayCalendar.of(2026, [umi]);
    expect(cal.holidayOf({ year: 2026, month: 7, day: 21 })).toBeUndefined();
    expect(cal.isHoliday({ year: 2026, month: 7, day: 21 })).toBe(false);
  });

  it("祝日を追加できる", () => {
    const cal = HolidayCalendar.empty(2026).addHoliday(umi);
    expect(cal.holidays).toHaveLength(1);
    expect(cal.holidayOf({ year: 2026, month: 7, day: 20 })?.name).toBe("海の日");
  });

  it("同じ日付に追加すると上書きされる", () => {
    const cal = HolidayCalendar.of(2026, [umi]).addHoliday({
      date: { year: 2026, month: 7, day: 20 },
      name: "海の日（振替）",
    });
    expect(cal.holidays).toHaveLength(1);
    expect(cal.holidayOf({ year: 2026, month: 7, day: 20 })?.name).toBe("海の日（振替）");
  });

  it("祝日を除ける", () => {
    const cal = HolidayCalendar.of(2026, [umi, yamanohi]).removeHoliday({
      year: 2026,
      month: 7,
      day: 20,
    });
    expect(cal.holidays).toHaveLength(1);
    expect(cal.isHoliday({ year: 2026, month: 7, day: 20 })).toBe(false);
    expect(cal.isHoliday({ year: 2026, month: 8, day: 11 })).toBe(true);
  });

  it("追加後は日付順に並ぶ", () => {
    const cal = HolidayCalendar.empty(2026).addHoliday(yamanohi).addHoliday(umi);
    expect(cal.holidays[0].name).toBe("海の日");
    expect(cal.holidays[1].name).toBe("山の日");
  });
});
