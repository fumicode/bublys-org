/**
 * 祝日 — 年の祝日一覧として持つ。
 *
 * データは外部サイトから取得してローカルに保存する想定。
 * こよみバブリは事実（「7/20 は海の日」）を持つだけで、
 * それを休日扱いにするかどうかは使う側（シフトントンなど）が決める。
 */
import type { CalendarDate } from "./kyureki.js";
import { dateKey } from "./dateKey.js";

/** 祝日の1件 */
export type Holiday = {
  /** 新暦の日付 */
  readonly date: CalendarDate;
  /** 祝日の名前（"海の日" "元日" など） */
  readonly name: string;
};

/** 年の祝日一覧の保存形 */
export type HolidayCalendarState = {
  readonly year: number;
  readonly holidays: readonly Holiday[];
};

/**
 * ある年の祝日一覧。不変。
 */
export class HolidayCalendar {
  private readonly byKey: ReadonlyMap<string, Holiday>;

  constructor(readonly state: HolidayCalendarState) {
    const map = new Map<string, Holiday>();
    for (const h of state.holidays) {
      map.set(dateKey(h.date), h);
    }
    this.byKey = map;
  }

  get year(): number {
    return this.state.year;
  }

  get holidays(): readonly Holiday[] {
    return this.state.holidays;
  }

  /** その日の祝日。祝日でなければ undefined */
  holidayOf(date: CalendarDate): Holiday | undefined {
    return this.byKey.get(dateKey(date));
  }

  /** その日が祝日かどうか */
  isHoliday(date: CalendarDate): boolean {
    return this.byKey.has(dateKey(date));
  }

  /** 祝日を追加した新しい一覧を返す。同じ日付なら上書き */
  addHoliday(holiday: Holiday): HolidayCalendar {
    const key = dateKey(holiday.date);
    const holidays = [
      ...this.state.holidays.filter((h) => dateKey(h.date) !== key),
      holiday,
    ].sort((a, b) => a.date.month * 100 + a.date.day - (b.date.month * 100 + b.date.day));
    return new HolidayCalendar({ ...this.state, holidays });
  }

  /** 祝日を除いた新しい一覧を返す */
  removeHoliday(date: CalendarDate): HolidayCalendar {
    const key = dateKey(date);
    return new HolidayCalendar({
      ...this.state,
      holidays: this.state.holidays.filter((h) => dateKey(h.date) !== key),
    });
  }

  /** 空の祝日一覧 */
  static empty(year: number): HolidayCalendar {
    return new HolidayCalendar({ year, holidays: [] });
  }

  /** 祝日の配列から作る */
  static of(year: number, holidays: readonly Holiday[]): HolidayCalendar {
    return new HolidayCalendar({ year, holidays });
  }
}
