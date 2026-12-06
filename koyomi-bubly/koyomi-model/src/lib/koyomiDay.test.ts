import { describe, it, expect } from "vitest";
import { koyomiDayOf } from "./koyomiDay.js";
import { HolidayCalendar } from "./holiday.js";
import { DayMemoBook } from "./dayMemo.js";
import type { CalendarDate } from "./kyureki.js";

const jul20: CalendarDate = { year: 2026, month: 7, day: 20 };
const jul21: CalendarDate = { year: 2026, month: 7, day: 21 };

describe("koyomiDayOf", () => {
  it("祝日・六曜・メモを1つにまとめる", () => {
    const holidays = HolidayCalendar.of(2026, [
      { date: jul20, name: "海の日" },
    ]);
    const memos = DayMemoBook.empty().addMemo(jul20, { text: "院内行事" });
    const day = koyomiDayOf(jul20, holidays, memos);

    expect(day.date).toEqual(jul20);
    expect(day.holiday?.name).toBe("海の日");
    expect(day.memos).toEqual([{ text: "院内行事" }]);
    expect(day.rokuyo).toBeDefined();
  });

  it("祝日でもメモもない日", () => {
    const holidays = HolidayCalendar.empty(2026);
    const memos = DayMemoBook.empty();
    const day = koyomiDayOf(jul21, holidays, memos);

    expect(day.holiday).toBeUndefined();
    expect(day.memos).toEqual([]);
    expect(day.rokuyo).toBeDefined();
  });
});
