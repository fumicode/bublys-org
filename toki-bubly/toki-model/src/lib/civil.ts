/**
 * **暦の計算の土台** ── 「壁時計の時間軸」上のミリ秒と、年月日時分秒の行き来。
 *
 * ## 前提（仕様で未決のものを、ここでこう置いている）
 *
 * - **タイムゾーンを持たない。** この lib の時間軸は「壁時計の読み」をそのまま並べたもの
 *   （`Temporal.PlainDateTime` と同じ考え）。夏時間もうるう秒も無く、1 日はいつも 24 時間。
 *   実在の瞬間（`Date`）と行き来するときは、呼ぶ側がどのゾーンの壁時計として読むかを
 *   名指しする（`Instant.fromDate(date, 'local' | 'utc')`）。
 * - **暦はグレゴリオ暦**（遡って当てはめる）。年は 1〜9999。
 * - 内部の数は「1970-01-01T00:00 の壁時計からのミリ秒」。`Date` の UTC 系の口を
 *   計算機として借りているだけで、UTC という意味は持たせていない。
 */

export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
export const MS_PER_WEEK = 7 * MS_PER_DAY;

export const MIN_YEAR = 1;
export const MAX_YEAR = 9999;

export type CivilFields = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly millisecond: number;
};

export const assertInteger = (value: number, name: string): void => {
  if (!Number.isInteger(value)) throw new RangeError(`${name} は整数で指定する: ${value}`);
};

export const assertRange = (value: number, min: number, max: number, name: string): void => {
  assertInteger(value, name);
  if (value < min || value > max) {
    throw new RangeError(`${name} は ${min}〜${max} の範囲で指定する: ${value}`);
  }
};

export const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export const daysInMonth = (year: number, month: number): number =>
  [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

/** 年月日時分秒 → 時間軸上のミリ秒。**実在しない日付は弾く**（2月30日を3月2日に丸めない） */
export const civilToMs = (
  year: number,
  month = 1,
  day = 1,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): number => {
  assertRange(year, MIN_YEAR, MAX_YEAR, '年');
  assertRange(month, 1, 12, '月');
  assertRange(day, 1, daysInMonth(year, month), '日');
  assertRange(hour, 0, 23, '時');
  assertRange(minute, 0, 59, '分');
  assertRange(second, 0, 59, '秒');
  assertRange(millisecond, 0, 999, 'ミリ秒');
  const d = new Date(0);
  // ★ Date.UTC(99, …) は 1999 年になる。年は setUTCFullYear で入れる
  d.setUTCFullYear(year, month - 1, day);
  d.setUTCHours(hour, minute, second, millisecond);
  return d.getTime();
};

/** 時間軸上のミリ秒 → 年月日時分秒。年の範囲を外れたら弾く */
export const msToCivil = (ms: number): CivilFields => {
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  if (Number.isNaN(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`扱える年（${MIN_YEAR}〜${MAX_YEAR}）の外に出た`);
  }
  return {
    year,
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    millisecond: d.getUTCMilliseconds(),
  };
};

/**
 * 暦の上で n か月ずらす。**日が無ければ月末に寄せる**（1月31日 + 1か月 = 2月28日）。
 * 時刻はそのまま。
 */
export const addMonths = (ms: number, n: number): number => {
  const f = msToCivil(ms);
  const total = f.year * 12 + (f.month - 1) + n;
  const year = Math.floor(total / 12);
  const month = (total % 12 + 12) % 12 + 1;
  assertRange(year, MIN_YEAR, MAX_YEAR, '年');
  const day = Math.min(f.day, daysInMonth(year, month));
  return civilToMs(year, month, day, f.hour, f.minute, f.second, f.millisecond);
};

/** 曜日。月曜 = 1 … 日曜 = 7（ISO 8601） */
export const dayOfWeek = (ms: number): number => {
  const dow = new Date(ms).getUTCDay();
  return dow === 0 ? 7 : dow;
};

const floorToDay = (ms: number): number => Math.floor(ms / MS_PER_DAY) * MS_PER_DAY;

/**
 * その ISO 週年の第 1 週が始まる時点（月曜 0 時）。
 * ISO 8601：週は月曜始まり、1月4日を含む週が第 1 週。
 */
const isoWeekYearStart = (weekYear: number): number => {
  const jan4 = civilToMs(weekYear, 1, 4);
  return jan4 - (dayOfWeek(jan4) - 1) * MS_PER_DAY;
};

/** その ISO 週年に何週あるか（52 か 53） */
export const weeksInIsoYear = (weekYear: number): number => {
  // 12月28日は必ず最後の週に入る
  return isoWeekOf(civilToMs(weekYear, 12, 28)).week;
};

/** その時点が属する ISO 週 */
export function isoWeekOf(ms: number): { weekYear: number; week: number } {
  const day = floorToDay(ms);
  // その週の木曜が属する年が、週年
  const thursday = day + (4 - dayOfWeek(day)) * MS_PER_DAY;
  const weekYear = new Date(thursday).getUTCFullYear();
  if (weekYear < MIN_YEAR || weekYear > MAX_YEAR) {
    throw new RangeError(`扱える年（${MIN_YEAR}〜${MAX_YEAR}）の外に出た`);
  }
  const week = Math.round((day - (dayOfWeek(day) - 1) * MS_PER_DAY - isoWeekYearStart(weekYear)) / MS_PER_WEEK) + 1;
  return { weekYear, week };
}

/** その ISO 週が始まる時点（月曜 0 時） */
export const isoWeekStart = (weekYear: number, week: number): number => {
  assertRange(weekYear, MIN_YEAR, MAX_YEAR, '週年');
  assertRange(week, 1, weeksInIsoYear(weekYear), '週');
  return isoWeekYearStart(weekYear) + (week - 1) * MS_PER_WEEK;
};

export const pad = (n: number, width: number): string => String(n).padStart(width, '0');
