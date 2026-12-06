/**
 * 生成した祝日テーブルから HolidayCalendar を組み立てる。
 */
import { HolidayCalendar, type Holiday } from "./holiday.js";
import { JAPANESE_HOLIDAYS, JAPANESE_HOLIDAYS_RANGE } from "./japaneseHolidays.js";

/** 日本の祝日の表が持つ範囲 */
export const japaneseHolidaysRange = JAPANESE_HOLIDAYS_RANGE;

/** ある年の日本の祝日一覧。範囲外なら空 */
export function japaneseHolidayCalendar(year: number): HolidayCalendar {
  const entries = JAPANESE_HOLIDAYS[year];
  if (!entries) return HolidayCalendar.empty(year);
  const holidays: Holiday[] = entries.map(([month, day, name]) => ({
    date: { year, month, day },
    name,
  }));
  return HolidayCalendar.of(year, holidays);
}
