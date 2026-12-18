import {
  MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, MS_PER_SECOND, MS_PER_WEEK,
  addMonths, assertRange, civilToMs, dayOfWeek, isoWeekOf, isoWeekStart, msToCivil, pad,
  MIN_YEAR, MAX_YEAR,
} from './civil.js';
import { Duration } from './Duration.js';
import { type Granularity, GRANULARITIES } from './granularity.js';
import { Instant, type InstantPlain } from './Instant.js';
import { TemporalValue } from './TemporalValue.js';

/** `units()` が一度に並べる上限。世紀をミリ秒に割るような呼び方を止める */
const DEFAULT_UNIT_LIMIT = 10_000;

/**
 * **時間軸上の区間** ── 始まりと終わりの間に広がる時間。
 *
 * ## 決めていること
 *
 * - **半開区間 `[start, end)`。** 始まりは含み、終わりは含まない。
 *   「12月18日」の `end` は 12月19日 0 時ちょうどで、その時点は 18 日に入らない。
 *   こうすると隣り合う区間が重ならず、隙間も空かない。
 * - 長さ（`duration()`）と区間は別のもの。区間は位置を持ち、長さは持たない。
 */
export abstract class TimeSpan extends TemporalValue {
  /** 始まり（含む） */
  abstract get start(): Instant;
  /** 終わり（含まない） */
  abstract get end(): Instant;

  /** この区間の長さ（固定長） */
  duration(): Duration {
    return this.start.until(this.end);
  }

  /** その時点・その区間が、この区間に**すっかり**収まるか */
  contains(other: Instant | TimeSpan): boolean {
    if (other instanceof Instant) {
      return !other.isBefore(this.start) && other.isBefore(this.end);
    }
    return !other.start.isBefore(this.start) && !other.end.isAfter(this.end);
  }

  /** 少しでも重なるか */
  overlaps(other: TimeSpan): boolean {
    return this.start.isBefore(other.end) && other.start.isBefore(this.end);
  }

  /** 重なっている部分。重ならなければ undefined */
  intersection(other: TimeSpan): TimeRange | undefined {
    if (!this.overlaps(other)) return undefined;
    const from = this.start.isAfter(other.start) ? this.start : other.start;
    const to = this.end.isBefore(other.end) ? this.end : other.end;
    return TimeRange.of(from, to);
  }

  /** この区間に重なる、その粒度の単位を順に出す（端の単位ははみ出していることがある） */
  *iterateUnits(granularity: Granularity): Generator<CalendarUnit> {
    let unit = CalendarUnit.containing(granularity, this.start);
    while (unit.start.isBefore(this.end)) {
      yield unit;
      unit = unit.next();
    }
  }

  /**
   * この区間に重なる、その粒度の単位を全部。
   *
   * 月を日に割れば、その月の日がちょうど並ぶ。月を週に割ると、端の週は月からはみ出す
   * ── 週は月に収まらない。「収まっているものだけ」が欲しければ `contains` で選ぶ。
   */
  units(granularity: Granularity, options: { limit?: number } = {}): CalendarUnit[] {
    const limit = options.limit ?? DEFAULT_UNIT_LIMIT;
    const out: CalendarUnit[] = [];
    for (const unit of this.iterateUnits(granularity)) {
      if (out.length >= limit) {
        throw new RangeError(`「${this.label}」を${granularity}に割ると ${limit} 個を超える`);
      }
      out.push(unit);
    }
    return out;
  }

  /**
   * この区間を**すっかり**含む、その粒度の単位。無ければ undefined
   * （月をまたぐ週に「その週の月」は無い）。
   */
  enclosing(granularity: Granularity): CalendarUnit | undefined {
    const unit = CalendarUnit.containing(granularity, this.start);
    return unit.contains(this) ? unit : undefined;
  }
}

// ---------------------------------------------------------------------------
// 暦の単位
// ---------------------------------------------------------------------------

/** 粒度ごとの「切り下げ」と「n 個ずらす」。時間軸上のミリ秒で考える */
type UnitOps = {
  /** その時点を含む単位の始まり */
  floor: (ms: number) => number;
  /** 単位の始まりを n 個ぶんずらす */
  add: (startMs: number, n: number) => number;
  /** 始まりからその単位を作る */
  make: (startMs: number) => CalendarUnit;
};

const fixedOps = (size: number, make: UnitOps['make']): UnitOps => ({
  floor: (ms) => Math.floor(ms / size) * size,
  add: (start, n) => start + n * size,
  make,
});

const monthsOps = (months: number, floorYearMonth: (y: number, m: number) => [number, number], make: UnitOps['make']): UnitOps => ({
  floor: (ms) => {
    const f = msToCivil(ms);
    const [y, m] = floorYearMonth(f.year, f.month);
    return civilToMs(y, m);
  },
  add: (start, n) => addMonths(start, n * months),
  make,
});


/**
 * **暦の単位** ── 世紀からミリ秒まで。暦の上の位置と、その粒度ぶんの広がりを持つ区間。
 *
 * `Day` は午前 0 時の瞬間ではなく、その日の全体。`Hour` は「ある 1 時間の区間」で、
 * 「1時間という長さ」（`Duration.hours(1)`）とは別のもの。
 *
 * 指定されていない下の単位を補わない ── `Month` は日を持たない。
 */
export abstract class CalendarUnit extends TimeSpan {
  abstract override readonly kind: Granularity;

  /** この単位の粒度（`kind` と同じ） */
  get granularity(): Granularity {
    return this.kind;
  }

  /** その時点を含む、その粒度の単位 */
  static containing(granularity: Granularity, instant: Instant): CalendarUnit {
    const ops = UNIT_OPS[granularity];
    return ops.make(ops.floor(instant.epochMilliseconds));
  }

  get end(): Instant {
    return Instant.ofEpochMilliseconds(UNIT_OPS[this.kind].add(this.start.epochMilliseconds, 1));
  }

  /** 同じ粒度で n 個ずらす（負なら前へ） */
  shift(n: number): this {
    const ops = UNIT_OPS[this.kind];
    return ops.make(ops.add(this.start.epochMilliseconds, n)) as this;
  }
  next(): this { return this.shift(1); }
  previous(): this { return this.shift(-1); }

  /**
   * **別の粒度の歩幅で**ずらす。粒度は変わらない。
   *
   * 「12月18日」を月の歩幅で 1 つ進めると「1月18日」。日が無ければ月末に寄せる
   * （1月31日 → 2月28日）。週のように噛み合わない単位は、ずらした先の時点を含むものに着く。
   */
  shiftBy(n: number, stride: Granularity): this {
    if (stride === this.kind) return this.shift(n);
    const moved = this.start.plus(Duration.ofGranularity(n, stride));
    return CalendarUnit.containing(this.kind, moved) as this;
  }

  /**
   * **粒度を変える。**
   *
   * - 粗くする：この単位の**始まりが属する**単位（12月18日 → 2026年12月）。
   *   すっかり収まるとは限らない（年をまたぐ週 → 始まりの年）。確かめるなら `enclosing`。
   * - 細かくする：この単位に重なる**最初の**単位（2026年12月 → 12月1日）。
   *   下の単位を補っているのではなく、「中のどれか 1 つ」を選ぶ操作。全部は `units`。
   */
  to(granularity: Granularity): CalendarUnit {
    return CalendarUnit.containing(granularity, this.start);
  }

  /** この単位に重なる、その粒度の最後の単位 */
  last(granularity: Granularity): CalendarUnit {
    return CalendarUnit.containing(granularity, Instant.ofEpochMilliseconds(this.end.epochMilliseconds - 1));
  }

  /** 始まりの前後（同じ粒度でなくても比べられる） */
  compareTo(other: CalendarUnit | Instant): number {
    const at = other instanceof Instant ? other : other.start;
    return this.start.compareTo(at);
  }
  isBefore(other: CalendarUnit | Instant): boolean { return this.compareTo(other) < 0; }
  isAfter(other: CalendarUnit | Instant): boolean { return this.compareTo(other) > 0; }
}

// --- 世紀 -------------------------------------------------------------------

export type CenturyPlain = { readonly kind: 'century'; readonly century: number };

/**
 * 世紀。**n 世紀は (n-1)×100+1 年から n×100 年まで**（21世紀 = 2001〜2100年）。
 * 紀元に 0 年が無いことに合わせた数え方で、2000年は 20世紀に入る。
 */
export class Century extends CalendarUnit {
  readonly kind = 'century' as const;
  constructor(readonly state: { readonly century: number }) {
    super();
    assertRange(state.century, 1, Math.floor(MAX_YEAR / 100), '世紀');
  }
  static of(century: number): Century { return new Century({ century }); }
  static override containing(instant: Instant): Century;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('century', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: CenturyPlain): Century { return Century.of(plain.century); }

  get century(): number { return this.state.century; }
  get firstYear(): number { return (this.century - 1) * 100 + 1; }
  get start(): Instant { return Instant.of(this.firstYear); }
  get notation(): string { return `C${this.century}`; }
  get label(): string { return `${this.century}世紀`; }
  toPlain(): CenturyPlain { return { kind: 'century', century: this.century }; }
}

// --- 年代 -------------------------------------------------------------------

export type DecadePlain = { readonly kind: 'decade'; readonly startYear: number };

/**
 * 年代（10 年間）。**下 1 桁が 0 の年から 9 の年まで**（2020年代 = 2020〜2029年）。
 * 世紀とは切れ目が 1 年ずれる（2000年代は 20世紀と 21世紀にまたがる）
 * ── 年代が世紀に収まるとは限らない。
 */
export class Decade extends CalendarUnit {
  readonly kind = 'decade' as const;
  constructor(readonly state: { readonly startYear: number }) {
    super();
    assertRange(state.startYear, 10, MAX_YEAR - 9, '年代の始まりの年');
    if (state.startYear % 10 !== 0) {
      throw new RangeError(`年代は下 1 桁が 0 の年から始まる: ${state.startYear}`);
    }
  }
  /** `Decade.of(2020)` = 2020年代。年代の中の年を渡してもよい（2026 → 2020年代） */
  static of(year: number): Decade { return new Decade({ startYear: Math.floor(year / 10) * 10 }); }
  static override containing(instant: Instant): Decade;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('decade', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: DecadePlain): Decade { return new Decade({ startYear: plain.startYear }); }

  get startYear(): number { return this.state.startYear; }
  get start(): Instant { return Instant.of(this.startYear); }
  get notation(): string { return `${pad(this.startYear, 4)}s`; }
  get label(): string { return `${this.startYear}年代`; }
  toPlain(): DecadePlain { return { kind: 'decade', startYear: this.startYear }; }
}

// --- 年 ---------------------------------------------------------------------

export type YearPlain = { readonly kind: 'year'; readonly year: number };

export class Year extends CalendarUnit {
  readonly kind = 'year' as const;
  constructor(readonly state: { readonly year: number }) {
    super();
    assertRange(state.year, MIN_YEAR, MAX_YEAR, '年');
  }
  static of(year: number): Year { return new Year({ year }); }
  static override containing(instant: Instant): Year;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('year', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: YearPlain): Year { return Year.of(plain.year); }

  get year(): number { return this.state.year; }
  get start(): Instant { return Instant.of(this.year); }
  get notation(): string { return pad(this.year, 4); }
  get label(): string { return `${this.year}年`; }
  toPlain(): YearPlain { return { kind: 'year', year: this.year }; }

  month(month: number): Month { return Month.of(this.year, month); }
  quarter(quarter: number): Quarter { return Quarter.of(this.year, quarter); }
  months(): Month[] { return this.units('month') as Month[]; }
  quarters(): Quarter[] { return this.units('quarter') as Quarter[]; }
}

// --- 四半期 -----------------------------------------------------------------

export type QuarterPlain = { readonly kind: 'quarter'; readonly year: number; readonly quarter: number };

/** 四半期。暦年を 3 か月ずつに割ったもの（第1四半期 = 1〜3月）。会計年度は扱わない */
export class Quarter extends CalendarUnit {
  readonly kind = 'quarter' as const;
  constructor(readonly state: { readonly year: number; readonly quarter: number }) {
    super();
    assertRange(state.year, MIN_YEAR, MAX_YEAR, '年');
    assertRange(state.quarter, 1, 4, '四半期');
  }
  static of(year: number, quarter: number): Quarter { return new Quarter({ year, quarter }); }
  static override containing(instant: Instant): Quarter;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('quarter', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: QuarterPlain): Quarter { return Quarter.of(plain.year, plain.quarter); }

  get year(): number { return this.state.year; }
  get quarter(): number { return this.state.quarter; }
  get start(): Instant { return Instant.of(this.year, (this.quarter - 1) * 3 + 1); }
  get notation(): string { return `${pad(this.year, 4)}-Q${this.quarter}`; }
  get label(): string { return `${this.year}年第${this.quarter}四半期`; }
  toPlain(): QuarterPlain { return { kind: 'quarter', year: this.year, quarter: this.quarter }; }

  months(): Month[] { return this.units('month') as Month[]; }
}

// --- 月 ---------------------------------------------------------------------

export type MonthPlain = { readonly kind: 'month'; readonly year: number; readonly month: number };

export class Month extends CalendarUnit {
  readonly kind = 'month' as const;
  constructor(readonly state: { readonly year: number; readonly month: number }) {
    super();
    assertRange(state.year, MIN_YEAR, MAX_YEAR, '年');
    assertRange(state.month, 1, 12, '月');
  }
  static of(year: number, month: number): Month { return new Month({ year, month }); }
  static override containing(instant: Instant): Month;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('month', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: MonthPlain): Month { return Month.of(plain.year, plain.month); }

  get year(): number { return this.state.year; }
  get month(): number { return this.state.month; }
  get start(): Instant { return Instant.of(this.year, this.month); }
  get notation(): string { return `${pad(this.year, 4)}-${pad(this.month, 2)}`; }
  get label(): string { return `${this.year}年${this.month}月`; }
  toPlain(): MonthPlain { return { kind: 'month', year: this.year, month: this.month }; }

  day(day: number): Day { return Day.of(this.year, this.month, day); }
  days(): Day[] { return this.units('day') as Day[]; }
}

// --- 週 ---------------------------------------------------------------------

export type WeekPlain = { readonly kind: 'week'; readonly weekYear: number; readonly week: number };

/**
 * 週。**ISO 8601 の週**：月曜始まりで、1月4日を含む週がその年の第 1 週。
 *
 * `weekYear` は暦の年とずれることがある（2027年1月1日は 2026年第53週）。
 * 週は月にも年にも収まらないことがある。
 */
export class Week extends CalendarUnit {
  readonly kind = 'week' as const;
  constructor(readonly state: { readonly weekYear: number; readonly week: number }) {
    super();
    isoWeekStart(state.weekYear, state.week); // 範囲を確かめる（その年に第 53 週があるかも）
  }
  static of(weekYear: number, week: number): Week { return new Week({ weekYear, week }); }
  static override containing(instant: Instant): Week;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('week', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: WeekPlain): Week { return Week.of(plain.weekYear, plain.week); }

  get weekYear(): number { return this.state.weekYear; }
  get week(): number { return this.state.week; }
  get start(): Instant { return Instant.ofEpochMilliseconds(isoWeekStart(this.weekYear, this.week)); }
  get notation(): string { return `${pad(this.weekYear, 4)}-W${pad(this.week, 2)}`; }
  get label(): string { return `${this.weekYear}年第${this.week}週`; }
  toPlain(): WeekPlain { return { kind: 'week', weekYear: this.weekYear, week: this.week }; }

  /** 月曜から日曜までの 7 日 */
  days(): Day[] { return this.units('day') as Day[]; }
}

// --- 日 ---------------------------------------------------------------------

export type DayPlain = { readonly kind: 'day'; readonly year: number; readonly month: number; readonly day: number };

const DAY_OF_WEEK_LABEL = ['月', '火', '水', '木', '金', '土', '日'] as const;

/**
 * 日。午前 0 時の瞬間ではなく、**その日の全体**。
 * （`Date` という名前にしないのは、JavaScript 標準の `Date` と紛れるから）
 */
export class Day extends CalendarUnit {
  readonly kind = 'day' as const;
  constructor(readonly state: { readonly year: number; readonly month: number; readonly day: number }) {
    super();
    civilToMs(state.year, state.month, state.day); // 実在する日付か確かめる
  }
  static of(year: number, month: number, day: number): Day { return new Day({ year, month, day }); }
  static override containing(instant: Instant): Day;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('day', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: DayPlain): Day { return Day.of(plain.year, plain.month, plain.day); }

  get year(): number { return this.state.year; }
  get month(): number { return this.state.month; }
  get day(): number { return this.state.day; }
  get start(): Instant { return Instant.of(this.year, this.month, this.day); }
  get notation(): string { return `${pad(this.year, 4)}-${pad(this.month, 2)}-${pad(this.day, 2)}`; }
  get label(): string { return `${this.year}年${this.month}月${this.day}日`; }
  toPlain(): DayPlain { return { kind: 'day', year: this.year, month: this.month, day: this.day }; }

  /** 曜日。月曜 = 1 … 日曜 = 7 */
  get dayOfWeek(): number { return dayOfWeek(this.start.epochMilliseconds); }
  get dayOfWeekLabel(): string { return DAY_OF_WEEK_LABEL[this.dayOfWeek - 1]; }
  hour(hour: number): Hour { return Hour.of(this.year, this.month, this.day, hour); }
  hours(): Hour[] { return this.units('hour') as Hour[]; }
}

// --- 時・分・秒・ミリ秒 -------------------------------------------------------

export type HourPlain = DayFields & { readonly kind: 'hour'; readonly hour: number };
export type MinutePlain = DayFields & { readonly kind: 'minute'; readonly hour: number; readonly minute: number };
export type SecondPlain = DayFields & {
  readonly kind: 'second'; readonly hour: number; readonly minute: number; readonly second: number;
};
export type MillisecondPlain = DayFields & {
  readonly kind: 'millisecond'; readonly hour: number; readonly minute: number; readonly second: number;
  readonly millisecond: number;
};
type DayFields = { readonly year: number; readonly month: number; readonly day: number };

const dayNotation = (s: DayFields) => `${pad(s.year, 4)}-${pad(s.month, 2)}-${pad(s.day, 2)}`;
const dayLabel = (s: DayFields) => `${s.year}年${s.month}月${s.day}日`;

/** 時。**ある 1 時間の区間**（「16時台」）。「1時間という長さ」は `Duration.hours(1)` */
export class Hour extends CalendarUnit {
  readonly kind = 'hour' as const;
  constructor(readonly state: DayFields & { readonly hour: number }) {
    super();
    civilToMs(state.year, state.month, state.day, state.hour);
  }
  static of(year: number, month: number, day: number, hour: number): Hour {
    return new Hour({ year, month, day, hour });
  }
  static override containing(instant: Instant): Hour;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('hour', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: HourPlain): Hour { return Hour.of(plain.year, plain.month, plain.day, plain.hour); }

  get year(): number { return this.state.year; }
  get month(): number { return this.state.month; }
  get day(): number { return this.state.day; }
  get hour(): number { return this.state.hour; }
  get start(): Instant { return Instant.of(this.year, this.month, this.day, this.hour); }
  get notation(): string { return `${dayNotation(this.state)}T${pad(this.hour, 2)}`; }
  get label(): string { return `${dayLabel(this.state)}${this.hour}時台`; }
  toPlain(): HourPlain { return { kind: 'hour', ...this.state }; }

  minute(minute: number): Minute { return Minute.of(this.year, this.month, this.day, this.hour, minute); }
}

/** 分。ある 1 分間の区間（「16時30分台」） */
export class Minute extends CalendarUnit {
  readonly kind = 'minute' as const;
  constructor(readonly state: DayFields & { readonly hour: number; readonly minute: number }) {
    super();
    civilToMs(state.year, state.month, state.day, state.hour, state.minute);
  }
  static of(year: number, month: number, day: number, hour: number, minute: number): Minute {
    return new Minute({ year, month, day, hour, minute });
  }
  static override containing(instant: Instant): Minute;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('minute', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: MinutePlain): Minute {
    return Minute.of(plain.year, plain.month, plain.day, plain.hour, plain.minute);
  }

  get year(): number { return this.state.year; }
  get month(): number { return this.state.month; }
  get day(): number { return this.state.day; }
  get hour(): number { return this.state.hour; }
  get minute(): number { return this.state.minute; }
  get start(): Instant { return Instant.of(this.year, this.month, this.day, this.hour, this.minute); }
  get notation(): string { return `${dayNotation(this.state)}T${pad(this.hour, 2)}:${pad(this.minute, 2)}`; }
  get label(): string { return `${dayLabel(this.state)}${this.hour}時${this.minute}分台`; }
  toPlain(): MinutePlain { return { kind: 'minute', ...this.state }; }

  second(second: number): Second {
    return Second.of(this.year, this.month, this.day, this.hour, this.minute, second);
  }
}

/** 秒。ある 1 秒間の区間 */
export class Second extends CalendarUnit {
  readonly kind = 'second' as const;
  constructor(readonly state: DayFields & { readonly hour: number; readonly minute: number; readonly second: number }) {
    super();
    civilToMs(state.year, state.month, state.day, state.hour, state.minute, state.second);
  }
  static of(year: number, month: number, day: number, hour: number, minute: number, second: number): Second {
    return new Second({ year, month, day, hour, minute, second });
  }
  static override containing(instant: Instant): Second;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('second', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: SecondPlain): Second {
    return Second.of(plain.year, plain.month, plain.day, plain.hour, plain.minute, plain.second);
  }

  get year(): number { return this.state.year; }
  get month(): number { return this.state.month; }
  get day(): number { return this.state.day; }
  get hour(): number { return this.state.hour; }
  get minute(): number { return this.state.minute; }
  get second(): number { return this.state.second; }
  get start(): Instant {
    return Instant.of(this.year, this.month, this.day, this.hour, this.minute, this.second);
  }
  get notation(): string {
    return `${dayNotation(this.state)}T${pad(this.hour, 2)}:${pad(this.minute, 2)}:${pad(this.second, 2)}`;
  }
  get label(): string { return `${dayLabel(this.state)}${this.hour}時${this.minute}分${this.second}秒台`; }
  toPlain(): SecondPlain { return { kind: 'second', ...this.state }; }

  millisecond(millisecond: number): Millisecond {
    return Millisecond.of(this.year, this.month, this.day, this.hour, this.minute, this.second, millisecond);
  }
}

/** ミリ秒。ある 1 ミリ秒間の区間（幅の無い一点は `Instant`） */
export class Millisecond extends CalendarUnit {
  readonly kind = 'millisecond' as const;
  constructor(
    readonly state: DayFields & {
      readonly hour: number; readonly minute: number; readonly second: number; readonly millisecond: number;
    },
  ) {
    super();
    civilToMs(state.year, state.month, state.day, state.hour, state.minute, state.second, state.millisecond);
  }
  static of(
    year: number, month: number, day: number, hour: number, minute: number, second: number, millisecond: number,
  ): Millisecond {
    return new Millisecond({ year, month, day, hour, minute, second, millisecond });
  }
  static override containing(instant: Instant): Millisecond;
  static override containing(granularity: Granularity, instant: Instant): CalendarUnit;
  static override containing(a: Granularity | Instant, b?: Instant): CalendarUnit {
    return a instanceof Instant ? CalendarUnit.containing('millisecond', a) : CalendarUnit.containing(a, b as Instant);
  }
  static fromPlain(plain: MillisecondPlain): Millisecond {
    return Millisecond.of(
      plain.year, plain.month, plain.day, plain.hour, plain.minute, plain.second, plain.millisecond,
    );
  }

  get year(): number { return this.state.year; }
  get month(): number { return this.state.month; }
  get day(): number { return this.state.day; }
  get hour(): number { return this.state.hour; }
  get minute(): number { return this.state.minute; }
  get second(): number { return this.state.second; }
  get millisecond(): number { return this.state.millisecond; }
  get start(): Instant {
    return Instant.of(this.year, this.month, this.day, this.hour, this.minute, this.second, this.millisecond);
  }
  get notation(): string {
    return `${dayNotation(this.state)}T${pad(this.hour, 2)}:${pad(this.minute, 2)}:${pad(this.second, 2)}.${pad(this.millisecond, 3)}`;
  }
  get label(): string {
    return `${dayLabel(this.state)}${this.hour}時${this.minute}分${this.second}.${pad(this.millisecond, 3)}秒台`;
  }
  toPlain(): MillisecondPlain { return { kind: 'millisecond', ...this.state }; }
}

export type CalendarUnitPlain =
  | CenturyPlain | DecadePlain | YearPlain | QuarterPlain | MonthPlain | WeekPlain
  | DayPlain | HourPlain | MinutePlain | SecondPlain | MillisecondPlain;

/**
 * 粒度ごとの計算。ここを 1 か所にしておくので、`next` / `shift` / `containing` は
 * 基底（`CalendarUnit`）に 1 回書けば済む。各クラスを使うので、定義はクラスより後。
 */
const UNIT_OPS: Record<Granularity, UnitOps> = {
  century: {
    floor: (ms) => civilToMs(Math.floor((msToCivil(ms).year - 1) / 100) * 100 + 1),
    add: (start, n) => addMonths(start, n * 1200),
    make: (ms) => Century.of(Math.floor((msToCivil(ms).year - 1) / 100) + 1),
  },
  decade: {
    floor: (ms) => civilToMs(Math.floor(msToCivil(ms).year / 10) * 10),
    add: (start, n) => addMonths(start, n * 120),
    make: (ms) => Decade.of(msToCivil(ms).year),
  },
  year: monthsOps(12, (y) => [y, 1], (ms) => Year.of(msToCivil(ms).year)),
  quarter: monthsOps(3, (y, m) => [y, Math.floor((m - 1) / 3) * 3 + 1], (ms) => {
    const f = msToCivil(ms);
    return Quarter.of(f.year, Math.floor((f.month - 1) / 3) + 1);
  }),
  month: monthsOps(1, (y, m) => [y, m], (ms) => {
    const f = msToCivil(ms);
    return Month.of(f.year, f.month);
  }),
  week: {
    floor: (ms) => {
      const day = Math.floor(ms / MS_PER_DAY) * MS_PER_DAY;
      return day - (dayOfWeek(day) - 1) * MS_PER_DAY;
    },
    add: (start, n) => start + n * MS_PER_WEEK,
    make: (ms) => {
      const w = isoWeekOf(ms);
      return Week.of(w.weekYear, w.week);
    },
  },
  day: fixedOps(MS_PER_DAY, (ms) => {
    const f = msToCivil(ms);
    return Day.of(f.year, f.month, f.day);
  }),
  hour: fixedOps(MS_PER_HOUR, (ms) => {
    const f = msToCivil(ms);
    return Hour.of(f.year, f.month, f.day, f.hour);
  }),
  minute: fixedOps(MS_PER_MINUTE, (ms) => {
    const f = msToCivil(ms);
    return Minute.of(f.year, f.month, f.day, f.hour, f.minute);
  }),
  second: fixedOps(MS_PER_SECOND, (ms) => {
    const f = msToCivil(ms);
    return Second.of(f.year, f.month, f.day, f.hour, f.minute, f.second);
  }),
  millisecond: fixedOps(1, (ms) => {
    const f = msToCivil(ms);
    return Millisecond.of(f.year, f.month, f.day, f.hour, f.minute, f.second, f.millisecond);
  }),
};

/** 粒度の名前から、その単位を保存形から戻す */
export const calendarUnitFromPlain = (plain: CalendarUnitPlain): CalendarUnit => {
  switch (plain.kind) {
    case 'century': return Century.fromPlain(plain);
    case 'decade': return Decade.fromPlain(plain);
    case 'year': return Year.fromPlain(plain);
    case 'quarter': return Quarter.fromPlain(plain);
    case 'month': return Month.fromPlain(plain);
    case 'week': return Week.fromPlain(plain);
    case 'day': return Day.fromPlain(plain);
    case 'hour': return Hour.fromPlain(plain);
    case 'minute': return Minute.fromPlain(plain);
    case 'second': return Second.fromPlain(plain);
    case 'millisecond': return Millisecond.fromPlain(plain);
  }
};

export const isCalendarUnitKind = (kind: string): kind is Granularity =>
  (GRANULARITIES as readonly string[]).includes(kind);

// ---------------------------------------------------------------------------
// 任意の区間
// ---------------------------------------------------------------------------

/** 区間の端に置けるもの ── 幅の無い一点か、暦の単位 */
export type TimeRangeBound = Instant | CalendarUnit;

export type TimeRangePlain = {
  readonly kind: 'time-range';
  readonly from: InstantPlain | CalendarUnitPlain;
  readonly to: InstantPlain | CalendarUnitPlain;
};

/**
 * **任意の区間** ── 「12月18日から20日まで」「16時30分ちょうどから 18時ちょうどまで」。
 *
 * **端は言われた粒度のまま持つ。** 「18日から20日まで」の端は日であって、
 * 0 時の瞬間に直さない。端が暦の単位なら、その単位の**全体が入る**
 * （`to` が 20日なら、20日の終わりまで）。端が `Instant` なら、その一点で切る。
 */
export class TimeRange extends TimeSpan {
  readonly kind = 'time-range' as const;

  constructor(readonly state: { readonly from: TimeRangeBound; readonly to: TimeRangeBound }) {
    super();
    if (!this.start.isBefore(this.end)) {
      throw new RangeError(`区間の終わりは始まりより後にする: ${state.from.label} 〜 ${state.to.label}`);
    }
  }

  static of(from: TimeRangeBound, to: TimeRangeBound): TimeRange {
    return new TimeRange({ from, to });
  }

  static fromPlain(plain: TimeRangePlain): TimeRange {
    const bound = (p: InstantPlain | CalendarUnitPlain): TimeRangeBound =>
      p.kind === 'instant' ? Instant.fromPlain(p) : calendarUnitFromPlain(p);
    return TimeRange.of(bound(plain.from), bound(plain.to));
  }

  get from(): TimeRangeBound { return this.state.from; }
  get to(): TimeRangeBound { return this.state.to; }

  get start(): Instant {
    const { from } = this.state;
    return from instanceof Instant ? from : from.start;
  }
  get end(): Instant {
    const { to } = this.state;
    return to instanceof Instant ? to : to.end;
  }

  get notation(): string { return `${this.from.notation}..${this.to.notation}`; }
  get label(): string { return `${this.from.label}〜${this.to.label}`; }

  toPlain(): TimeRangePlain {
    return {
      kind: 'time-range',
      from: this.from.toPlain() as InstantPlain | CalendarUnitPlain,
      to: this.to.toPlain() as InstantPlain | CalendarUnitPlain,
    };
  }
}
