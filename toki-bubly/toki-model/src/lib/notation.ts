import { Duration } from './Duration.js';
import { Instant } from './Instant.js';
import { TimeOfDay, TimeOfDayRange } from './TimeOfDay.js';
import {
  type CalendarUnit, Century, Day, Decade, Hour, Millisecond, Minute, Month, Quarter, Second, TimeRange,
  type TimeRangeBound, Week, Year,
} from './TimeSpan.js';
import type { TemporalObject, TemporalValue } from './TemporalValue.js';
import { Approximate, Uncertain } from './uncertainty.js';

/**
 * **正準表記を読む**（各値の `notation` の逆）。
 *
 * | 表記 | 値 |
 * | --- | --- |
 * | `C21` | 21世紀 |
 * | `2020s` | 2020年代 |
 * | `2026` | 2026年 |
 * | `2026-Q4` | 2026年第4四半期 |
 * | `2026-12` | 2026年12月 |
 * | `2026-W51` | 2026年第51週（ISO 週） |
 * | `2026-12-18` | 2026年12月18日 |
 * | `2026-12-18T16` / `T16:30` / `T16:30:25` / `T16:30:25.123` | 時・分・秒・ミリ秒の区間 |
 * | `@2026-12-18T16:30` | 幅の無い一点（`Instant`） |
 * | `2026-12-18..2026-12-20` | 任意の区間（端は一点でも暦の単位でも） |
 * | `P1Y2M3W4DT5H6M7S8MS` | 長さ（ISO 8601 寄り。ミリ秒は `MS`） |
 * | `T06` / `T06:30` / `T05+1d` | 日付なしの時刻（`+1d` は翌日） |
 * | `T22..T05+1d` | 日付なしの時刻の区間 |
 * | `~PT3H` | 概算（3時間ぐらい） |
 * | `PT1H+-PT5M` | 明示された誤差（1時間±5分） |
 *
 * ★ `/` を使わない。バブリではこの表記がそのまま url の 1 区切りになる。
 */
export const parseTemporal = (notation: string): TemporalObject => {
  const text = notation.trim();
  if (text.startsWith('~')) return Approximate.of(parseValue(text.slice(1)));
  const pm = text.indexOf('+-');
  if (pm >= 0) return Uncertain.of(parseValue(text.slice(0, pm)), parseDuration(text.slice(pm + 2)));
  return parseValue(text);
};

/** 読めなければ undefined（投げない） */
export const tryParseTemporal = (notation: string): TemporalObject | undefined => {
  try {
    return parseTemporal(notation);
  } catch {
    return undefined;
  }
};

const fail = (notation: string): never => {
  throw new SyntaxError(`時間の表記として読めない: "${notation}"`);
};

const parseValue = (text: string): TemporalValue => {
  const sep = text.indexOf('..');
  if (sep >= 0) {
    const left = text.slice(0, sep);
    const right = text.slice(sep + 2);
    if (left.startsWith('T')) return TimeOfDayRange.of(parseTimeOfDay(left), parseTimeOfDay(right));
    return TimeRange.of(parseBound(left), parseBound(right));
  }
  if (text.startsWith('P')) return parseDuration(text);
  if (text.startsWith('T')) return parseTimeOfDay(text);
  return parseBound(text);
};

const DURATION = /^P(?:(-?\d+)Y)?(?:(-?\d+)M)?(?:(-?\d+)W)?(?:(-?\d+)D)?(?:T(?:(-?\d+)H)?(?:(-?\d+)M(?!S))?(?:(-?\d+)S)?(?:(-?\d+)MS)?)?$/;

const parseDuration = (text: string): Duration => {
  const m = DURATION.exec(text);
  if (!m || text === 'P' || text.endsWith('T')) return fail(text);
  const n = (i: number) => (m[i] === undefined ? 0 : Number(m[i]));
  return Duration.of({
    years: n(1), months: n(2), weeks: n(3), days: n(4),
    hours: n(5), minutes: n(6), seconds: n(7), milliseconds: n(8),
  });
};

const TIME_OF_DAY = /^T(\d{2})(?::(\d{2})(?::(\d{2})(?:\.(\d{3}))?)?)?(?:([+-])(\d+)d)?$/;

const parseTimeOfDay = (text: string): TimeOfDay => {
  const m = TIME_OF_DAY.exec(text);
  if (!m) return fail(text);
  const opt = (i: number) => (m[i] === undefined ? undefined : Number(m[i]));
  const time = TimeOfDay.of(Number(m[1]), opt(2), opt(3), opt(4));
  const offset = m[6] === undefined ? 0 : Number(m[6]) * (m[5] === '-' ? -1 : 1);
  return offset === 0 ? time : time.withDayOffset(offset);
};

const DATE_TIME = /^(@)?(\d{4})-(\d{2})-(\d{2})(?:T(\d{2})(?::(\d{2})(?::(\d{2})(?:\.(\d{3}))?)?)?)?$/;

/** 一点か、暦の単位 */
const parseBound = (text: string): TimeRangeBound => {
  let m: RegExpExecArray | null;
  if ((m = /^C(\d{1,2})$/.exec(text))) return Century.of(Number(m[1]));
  if ((m = /^(\d{4})s$/.exec(text))) return new Decade({ startYear: Number(m[1]) });
  if ((m = /^(\d{4})$/.exec(text))) return Year.of(Number(m[1]));
  if ((m = /^(\d{4})-Q([1-4])$/.exec(text))) return Quarter.of(Number(m[1]), Number(m[2]));
  if ((m = /^(\d{4})-W(\d{2})$/.exec(text))) return Week.of(Number(m[1]), Number(m[2]));
  if ((m = /^(\d{4})-(\d{2})$/.exec(text))) return Month.of(Number(m[1]), Number(m[2]));
  if ((m = DATE_TIME.exec(text))) {
    const num = (i: number) => (m?.[i] === undefined ? undefined : Number(m[i]));
    const [y, mo, d] = [Number(m[2]), Number(m[3]), Number(m[4])];
    const [h, mi, s, ms] = [num(5), num(6), num(7), num(8)];
    if (m[1]) {
      // 一点は、少なくとも分まで言う（`@2026-12-18T16:30`）
      if (h === undefined || mi === undefined) return fail(text);
      return Instant.of(y, mo, d, h, mi, s ?? 0, ms ?? 0);
    }
    return unitOf(y, mo, d, h, mi, s, ms);
  }
  return fail(text);
};

const unitOf = (
  y: number, mo: number, d: number, h?: number, mi?: number, s?: number, ms?: number,
): CalendarUnit => {
  if (h === undefined) return Day.of(y, mo, d);
  if (mi === undefined) return Hour.of(y, mo, d, h);
  if (s === undefined) return Minute.of(y, mo, d, h, mi);
  if (ms === undefined) return Second.of(y, mo, d, h, mi, s);
  return Millisecond.of(y, mo, d, h, mi, s, ms);
};
