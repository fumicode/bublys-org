/**
 * こよみの1日分 — 六曜・祝日・メモを1つにまとめたもの。
 *
 * こよみバブリが組み立てて、シフトントンなど他のバブリに注入する単位。
 * 「この日に何があるか」の事実だけを持ち、「だからどうする」は使う側が決める。
 */
import type { CalendarDate } from "./kyureki.js";
import type { Rokuyo } from "./rokuyo.js";
import type { Holiday, HolidayCalendar } from "./holiday.js";
import type { DayMemo, DayMemoBook } from "./dayMemo.js";
import { rokuyoOf } from "./rokuyo.js";
import { isIchiryuManbai } from "./ichiryuManbai.js";
import { isTensha } from "./tensha.js";

/** こよみの1日分 */
export type KoyomiDay = {
  readonly date: CalendarDate;
  /** 六曜（旧暦の範囲外なら undefined） */
  readonly rokuyo?: Rokuyo;
  /** 祝日（祝日でなければ undefined） */
  readonly holiday?: Holiday;
  /** 一粒万倍日か */
  readonly ichiryuManbai: boolean;
  /** 天赦日か */
  readonly tensha: boolean;
  /** その日のメモ（なければ空配列） */
  readonly memos: readonly DayMemo[];
};

/** CalendarDate から KoyomiDay を組み立てる */
export function koyomiDayOf(
  date: CalendarDate,
  holidays: HolidayCalendar,
  memoBook: DayMemoBook,
): KoyomiDay {
  return {
    date,
    rokuyo: rokuyoOf(date),
    holiday: holidays.holidayOf(date),
    ichiryuManbai: isIchiryuManbai(date),
    tensha: isTensha(date),
    memos: memoBook.memosOf(date),
  };
}
