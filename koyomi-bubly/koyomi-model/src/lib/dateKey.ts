/**
 * CalendarDate の文字列キー。Map のキーや日付の比較に使う。
 */
import type { CalendarDate } from "./kyureki.js";

/** "2026-07-20" の形式 */
export function dateKey(date: CalendarDate): string {
  const y = String(date.year);
  const m = String(date.month).padStart(2, "0");
  const d = String(date.day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
