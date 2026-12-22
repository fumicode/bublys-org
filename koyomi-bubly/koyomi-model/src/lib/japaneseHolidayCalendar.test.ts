import { describe, it, expect } from "vitest";
import { japaneseHolidayCalendar, japaneseHolidaysRange } from "./japaneseHolidayCalendar.js";

describe("japaneseHolidayCalendar", () => {
  it("2026年の元日", () => {
    const cal = japaneseHolidayCalendar(2026);
    expect(cal.holidayOf({ year: 2026, month: 1, day: 1 })?.name).toBe("元日");
  });

  it("2026年の海の日は7/20", () => {
    const cal = japaneseHolidayCalendar(2026);
    expect(cal.holidayOf({ year: 2026, month: 7, day: 20 })?.name).toBe("海の日");
  });

  it("2026年の秋分の日は9/23", () => {
    const cal = japaneseHolidayCalendar(2026);
    expect(cal.holidayOf({ year: 2026, month: 9, day: 23 })?.name).toBe("秋分の日");
  });

  it("2026年の9/22は国民の休日（敬老の日と秋分の日に挟まれる）", () => {
    const cal = japaneseHolidayCalendar(2026);
    expect(cal.holidayOf({ year: 2026, month: 9, day: 22 })?.name).toBe("国民の休日");
  });

  it("2020年の東京五輪特例: 海の日は7/23、山の日は8/10", () => {
    const cal = japaneseHolidayCalendar(2020);
    expect(cal.holidayOf({ year: 2020, month: 7, day: 23 })?.name).toBe("海の日");
    expect(cal.holidayOf({ year: 2020, month: 8, day: 10 })?.name).toBe("山の日");
  });

  it("2020年の天皇誕生日は2/23（日曜）→ 2/24が振替休日", () => {
    const cal = japaneseHolidayCalendar(2020);
    expect(cal.holidayOf({ year: 2020, month: 2, day: 23 })?.name).toBe("天皇誕生日");
    expect(cal.holidayOf({ year: 2020, month: 2, day: 24 })?.name).toBe("振替休日");
  });

  it("2026年5/3(日)憲法記念日 → 5/6が振替休日", () => {
    const cal = japaneseHolidayCalendar(2026);
    expect(cal.holidayOf({ year: 2026, month: 5, day: 3 })?.name).toBe("憲法記念日");
    expect(cal.holidayOf({ year: 2026, month: 5, day: 6 })?.name).toBe("振替休日");
  });

  it("平日は祝日でない", () => {
    const cal = japaneseHolidayCalendar(2026);
    expect(cal.isHoliday({ year: 2026, month: 7, day: 21 })).toBe(false);
  });

  it("範囲外の年は空", () => {
    const cal = japaneseHolidayCalendar(2050);
    expect(cal.holidays).toHaveLength(0);
  });

  it("範囲は2020〜2032年", () => {
    expect(japaneseHolidaysRange.from).toBe(2020);
    expect(japaneseHolidaysRange.to).toBe(2032);
  });
});
