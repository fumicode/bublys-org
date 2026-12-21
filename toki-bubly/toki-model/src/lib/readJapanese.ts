import { Duration } from './Duration.js';
import { isFiner } from './granularity.js';
import { Instant } from './Instant.js';
import { tryParseTemporal } from './notation.js';
import { TimeOfDay, TimeOfDayRange } from './TimeOfDay.js';
import {
  CalendarUnit, Century, Day, Decade, Hour, Millisecond, Minute, Month, Quarter, Second, TimeRange,
  type TimeRangeBound, Week, Year,
} from './TimeSpan.js';
import type { TemporalObject, TemporalValue } from './TemporalValue.js';
import { Approximate, Uncertain } from './uncertainty.js';

/**
 * **人の言い方を読む** ── 「2026年12月」「16時30分台」「3時間ぐらい」「1時間±5分」
 * 「22時から翌日の5時まで」。各値の `label` はそのまま読める（行って帰れる）。
 * 正準表記（`2026-12`、`PT3H`）もここで読める。
 *
 * ## 読み方の決まり
 *
 * - **位置の言葉と長さの言葉を分ける。** 年・月・日・時・分・秒は位置
 *   （2026年、16時30分）、年間・か月・週間・日間・時間・分間・秒間は長さ。
 *   位置は上の単位から続けて言う。位置として読めなかったときだけ、
 *   「30分」「2日」のような言い方を長さとして読む。
 * - **言われていない下の単位を補わない。** 「16時30分」は分の区間（`Minute`）で、
 *   秒を 0 と決めた一点ではない。一点にしたいときは「ちょうど」と言う。
 * - **言われていない上の単位も補わない。** 年の無い「12月18日」は、
 *   `referenceYear` を渡されたときだけ読む。
 *   区間の終わりだけは、始まりから引き継ぐ（「12月18日から20日まで」の 20日）。
 * - **「まで」は単位で読み分ける。** 日より粗い単位はその終わりまで（「18日から20日まで」は
 *   20日を含む）、時刻はその時刻まで（「15時から18時まで」は 18時ちょうどで終わる）。
 * - 日をまたぐかどうかは決めつけない。「22時から5時まで」は読まない
 *   （「翌日の5時」か「29時」と言う）。
 *
 * 読めなければ undefined。
 */
export type ReadOptions = {
  /** 年の無い月日（「12月18日」）を読むときに当てる年。渡さなければ読まない */
  readonly referenceYear?: number;
};

export const readTemporal = (text: string, options: ReadOptions = {}): TemporalObject | undefined => {
  const canonical = tryParseTemporal(text);
  if (canonical) return canonical;
  try {
    return readExpression(normalize(text), options);
  } catch {
    return undefined; // 実在しない日付など
  }
};

const normalize = (text: string): string =>
  text
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s\u3000]/g, '')
    .replace(/[．]/g, '.')
    .replace(/頃/g, 'ごろ')
    .replace(/くらい|位$/g, 'ぐらい')
    .replace(/[ヶヵカケ箇]月/g, 'か月')
    .replace(/[～~]/g, '〜');

const readExpression = (text: string, options: ReadOptions): TemporalObject | undefined => {
  if (!text) return undefined;

  // 明示された誤差：「1時間±5分」
  const pm = /^(.+?)(?:±|プラスマイナス)(.+)$/.exec(text);
  if (pm) {
    const value = readValue(pm[1], options);
    const margin = readDuration(pm[2]);
    return value && margin ? Uncertain.of(value, margin) : undefined;
  }

  // 概算：「3時間ぐらい」「6時ごろ」「約3時間」
  const approx = /^(?:約|およそ|だいたい)(.+)$/.exec(text) ?? /^(.+?)(?:ごろ|ぐらい|前後|あたり)$/.exec(text);
  if (approx) {
    const value = readValue(approx[1].replace(/(?:ごろ|ぐらい)$/, ''), options);
    return value ? Approximate.of(value) : undefined;
  }

  return readValue(text, options);
};

const readValue = (text: string, options: ReadOptions): TemporalValue | undefined => {
  const range = /^(.+?)から(.+?)(?:まで)?$/.exec(text) ?? /^(.+?)〜(.+)$/.exec(text);
  if (range) return readRange(range[1], range[2], options);
  return readPosition(text, options) ?? readTimeOfDay(text) ?? readDuration(text);
};

const readRange = (left: string, right: string, options: ReadOptions): TemporalValue | undefined => {
  const startTime = readTimeOfDay(left);
  if (startTime) {
    const endTime = readTimeOfDay(right);
    return endTime ? TimeOfDayRange.of(startTime, endTime) : undefined;
  }
  const from = readPosition(left, options);
  if (!from) return undefined;
  // 終わりで言われていない上の単位は、始まりから引き継ぐ
  const f = (from instanceof Instant ? from : from.start).fields;
  const to = readPosition(right, options, f);
  if (!to) return undefined;
  // 「まで」の読み方：日より粗い単位は「その終わりまで」、時刻は「その時刻まで」
  // （「18日から20日まで」は 20日を含み、「15時から18時まで」は 18時ちょうどで終わる）
  const until = to instanceof CalendarUnit && isFiner(to.granularity, 'day') ? to.start : to;
  return TimeRange.of(from, until);
};

// --- 位置 -------------------------------------------------------------------

const DATE_TIME =
  /^(?:(\d+)年)?(?:(\d+)月)?(?:(\d+)日)?(?:の?(午前|午後)?(\d+)時(半)?)?(?:(\d+)分)?(?:(\d+)(?:\.(\d{1,3}))?秒)?(台|ちょうど)?$/;

type DateContext = { readonly year: number; readonly month: number; readonly day: number };

const readPosition = (text: string, options: ReadOptions, context?: DateContext): TimeRangeBound | undefined => {
  let m: RegExpExecArray | null;
  if ((m = /^(\d+)世紀$/.exec(text))) return Century.of(Number(m[1]));
  if ((m = /^(\d+)年代$/.exec(text))) return new Decade({ startYear: Number(m[1]) });
  if ((m = /^(?:(\d+)年)?第(\d)四半期$/.exec(text))) {
    const year = m[1] ? Number(m[1]) : context?.year;
    return year === undefined ? undefined : Quarter.of(year, Number(m[2]));
  }
  if ((m = /^(?:(\d+)年)?第(\d+)週$/.exec(text))) {
    const year = m[1] ? Number(m[1]) : context?.year;
    return year === undefined ? undefined : Week.of(year, Number(m[2]));
  }

  m = DATE_TIME.exec(text);
  if (!m) return undefined;
  const num = (i: number) => (m?.[i] === undefined ? undefined : Number(m[i]));
  let [year, month, day] = [num(1), num(2), num(3)];
  let [hour, minute] = [num(5), num(7)];
  const second = num(8);
  const millisecond = m[9] === undefined ? undefined : Number(m[9].padEnd(3, '0'));
  const suffix = m[10];

  if (hour !== undefined) {
    if (m[4] === '午後' && hour < 12) hour += 12;
    if (m[4] === '午前' && hour === 12) hour = 0;
    if (m[6]) {
      if (minute !== undefined) return undefined; // 「6時半30分」
      minute = 30;
    }
  }

  // 上から続けて言う：言われた単位の間に抜けがあったら読まない
  const said = [year, month, day, hour, minute, second, millisecond].map((v) => v !== undefined);
  const first = said.indexOf(true);
  const last = said.lastIndexOf(true);
  if (first < 0 || said.slice(first, last + 1).includes(false)) return undefined;

  // 言われていない上の単位：区間の終わりなら始まりから、月日なら referenceYear から
  if (first > 0) {
    if (first > 3) return undefined; // 時を伴わない分・秒は位置ではない（長さとして読む）
    if (context) {
      year ??= context.year;
      if (first >= 2) month ??= context.month;
      if (first >= 3) day ??= context.day;
    } else if (first === 1 && options.referenceYear !== undefined) {
      year = options.referenceYear;
    } else {
      return undefined; // 日付の無い時刻は TimeOfDay が読む
    }
  }
  if (year === undefined) return undefined;

  if (suffix === 'ちょうど') {
    // 一点。言われていない下の単位は、ここでは 0（「ちょうど」がそう言っている）
    return Instant.of(year, month ?? 1, day ?? 1, hour ?? 0, minute ?? 0, second ?? 0, millisecond ?? 0);
  }
  if (suffix === '台' && hour === undefined) return undefined; // 「2026年台」とは言わない

  if (month === undefined) return Year.of(year);
  if (day === undefined) return Month.of(year, month);
  if (hour === undefined) return Day.of(year, month, day);
  if (minute === undefined) return Hour.of(year, month, day, hour);
  if (second === undefined) return Minute.of(year, month, day, hour, minute);
  if (millisecond === undefined) return Second.of(year, month, day, hour, minute, second);
  return Millisecond.of(year, month, day, hour, minute, second, millisecond);
};

// --- 日付なしの時刻 ----------------------------------------------------------

const TIME_OF_DAY =
  /^(?:(翌々日|翌日|前日)|(\d+)日(後|前))?の?(午前|午後)?(\d+)時(半)?(?:(\d+)分)?(?:(\d+)(?:\.(\d{1,3}))?秒)?$/;

const readTimeOfDay = (text: string): TimeOfDay | undefined => {
  const m = TIME_OF_DAY.exec(text);
  if (!m) return undefined;
  let dayOffset = 0;
  if (m[1]) dayOffset = { 翌々日: 2, 翌日: 1, 前日: -1 }[m[1]] ?? 0;
  if (m[2]) dayOffset = Number(m[2]) * (m[3] === '前' ? -1 : 1);

  let hour = Number(m[5]);
  if (m[4] === '午後' && hour < 12) hour += 12;
  if (m[4] === '午前' && hour === 12) hour = 0;
  // 「25時」は翌日の 1 時
  dayOffset += Math.floor(hour / 24);
  hour %= 24;

  let minute = m[7] === undefined ? undefined : Number(m[7]);
  if (m[6]) {
    if (minute !== undefined) return undefined;
    minute = 30;
  }
  const second = m[8] === undefined ? undefined : Number(m[8]);
  const millisecond = m[9] === undefined ? undefined : Number(m[9].padEnd(3, '0'));
  if (second !== undefined && minute === undefined) return undefined;

  const time = TimeOfDay.of(hour, minute, second, millisecond);
  return dayOffset === 0 ? time : time.withDayOffset(dayOffset);
};

// --- 長さ -------------------------------------------------------------------

const DURATION =
  /^(?:(\d+)年間?)?(?:(\d+)か月間?)?(?:(\d+)週間)?(?:(\d+)日間?)?(?:(\d+)時間(半)?)?(?:(\d+)分間?)?(?:(\d+)秒間?)?(?:(\d+)ミリ秒)?$/;

const readDuration = (text: string): Duration | undefined => {
  const m = DURATION.exec(text);
  if (!m || m[0] === '') return undefined;
  const n = (i: number) => (m[i] === undefined ? 0 : Number(m[i]));
  if (m[6] && m[7] !== undefined) return undefined; // 「1時間半30分」
  return Duration.of({
    years: n(1), months: n(2), weeks: n(3), days: n(4), hours: n(5),
    minutes: m[6] ? 30 : n(7), seconds: n(8), milliseconds: n(9),
  });
};

/** 暦の単位かどうか（読んだ結果を絞るときに） */
export const isCalendarUnit = (value: unknown): value is CalendarUnit => value instanceof CalendarUnit;
