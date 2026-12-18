import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, MS_PER_SECOND, MS_PER_WEEK, assertInteger } from './civil.js';
import type { Granularity } from './granularity.js';
import { TemporalValue } from './TemporalValue.js';

/** 長さを言うときの単位。大きい順 */
export const DURATION_UNITS = [
  'years',
  'months',
  'weeks',
  'days',
  'hours',
  'minutes',
  'seconds',
  'milliseconds',
] as const;
export type DurationUnit = (typeof DURATION_UNITS)[number];

export type DurationState = { readonly [U in DurationUnit]: number };
export type DurationPlain = { readonly kind: 'duration' } & Partial<DurationState>;

const ZERO: DurationState = {
  years: 0, months: 0, weeks: 0, days: 0, hours: 0, minutes: 0, seconds: 0, milliseconds: 0,
};

/** 固定長の単位が何ミリ秒か（年・月は暦しだいなので、ここには無い） */
const FIXED_MS: Partial<Record<DurationUnit, number>> = {
  weeks: MS_PER_WEEK,
  days: MS_PER_DAY,
  hours: MS_PER_HOUR,
  minutes: MS_PER_MINUTE,
  seconds: MS_PER_SECOND,
  milliseconds: 1,
};

const UNIT_LABEL: Record<DurationUnit, string> = {
  years: '年', months: 'か月', weeks: '週間', days: '日', hours: '時間', minutes: '分', seconds: '秒', milliseconds: 'ミリ秒',
};

/** 粒度 1 つぶんの長さを、長さの単位で言うと */
const GRANULARITY_AS_UNIT: Record<Granularity, readonly [DurationUnit, number]> = {
  century: ['years', 100],
  decade: ['years', 10],
  year: ['years', 1],
  quarter: ['months', 3],
  month: ['months', 1],
  week: ['weeks', 1],
  day: ['days', 1],
  hour: ['hours', 1],
  minute: ['minutes', 1],
  second: ['seconds', 1],
  millisecond: ['milliseconds', 1],
};

/**
 * **長さ** ── 時間軸上の位置を持たない継続時間（「3時間」「2日間」）。
 *
 * `Duration.hours(1)` は「1時間という長さ」で、`Hour`（ある 1 時間の区間）とは別のもの。
 *
 * ## 決めていること
 *
 * - **言われた単位のまま持つ。** 「90分」は 90 分で、勝手に「1時間30分」に直さない
 *   （直したいときは `balanced()`）。なので `Duration.minutes(90)` と
 *   `Duration.of({ hours: 1, minutes: 30 })` は**別の値**（`equals` は偽）。
 *   長さとして同じかは `isSameLength` で訊く。
 * - **暦しだいの長さと固定の長さを区別する。** 年・月は何日あるかが暦で変わる
 *   （`isCalendarDependent`）。それを含む長さはミリ秒に直せない（`toMilliseconds` は投げる）。
 *   時点に足すぶんには暦の上で足せる（`Instant.plus`）。
 *   週・日は、この lib の時間軸ではいつも固定長（`civil.ts` の前提：夏時間が無い）。
 * - 成分は整数。負の数も持てる（「5分前」「誤差の下限」を作るため）。
 */
export class Duration extends TemporalValue {
  readonly kind = 'duration' as const;

  constructor(readonly state: DurationState) {
    super();
    for (const unit of DURATION_UNITS) assertInteger(state[unit], unit);
  }

  static of(parts: Partial<DurationState>): Duration {
    return new Duration({ ...ZERO, ...parts });
  }
  static readonly zero = Duration.of({});
  static years(n: number): Duration { return Duration.of({ years: n }); }
  static months(n: number): Duration { return Duration.of({ months: n }); }
  static weeks(n: number): Duration { return Duration.of({ weeks: n }); }
  static days(n: number): Duration { return Duration.of({ days: n }); }
  static hours(n: number): Duration { return Duration.of({ hours: n }); }
  static minutes(n: number): Duration { return Duration.of({ minutes: n }); }
  static seconds(n: number): Duration { return Duration.of({ seconds: n }); }
  static milliseconds(n: number): Duration { return Duration.of({ milliseconds: n }); }

  /** 粒度 n 個ぶんの長さ（世紀 = 100 年、四半期 = 3 か月） */
  static ofGranularity(n: number, granularity: Granularity): Duration {
    const [unit, factor] = GRANULARITY_AS_UNIT[granularity];
    return Duration.of({ [unit]: n * factor });
  }

  /** ミリ秒から。日・時・分・秒・ミリ秒に繰り上げた形で返す */
  static fromMilliseconds(ms: number): Duration {
    assertInteger(ms, 'ミリ秒');
    const sign = ms < 0 ? -1 : 1;
    let rest = Math.abs(ms);
    const take = (size: number) => {
      const n = Math.floor(rest / size);
      rest -= n * size;
      return n === 0 ? 0 : sign * n;
    };
    return Duration.of({
      days: take(MS_PER_DAY),
      hours: take(MS_PER_HOUR),
      minutes: take(MS_PER_MINUTE),
      seconds: take(MS_PER_SECOND),
      milliseconds: take(1),
    });
  }

  static fromPlain(plain: DurationPlain): Duration {
    const parts: Partial<Record<DurationUnit, number>> = {};
    for (const unit of DURATION_UNITS) if (plain[unit] !== undefined) parts[unit] = plain[unit];
    return Duration.of(parts);
  }

  get years(): number { return this.state.years; }
  get months(): number { return this.state.months; }
  get weeks(): number { return this.state.weeks; }
  get days(): number { return this.state.days; }
  get hours(): number { return this.state.hours; }
  get minutes(): number { return this.state.minutes; }
  get seconds(): number { return this.state.seconds; }
  get milliseconds(): number { return this.state.milliseconds; }

  get(unit: DurationUnit): number {
    return this.state[unit];
  }

  /** その成分だけ差し替えた長さ */
  with(unit: DurationUnit, value: number): Duration {
    return new Duration({ ...this.state, [unit]: value });
  }

  get isZero(): boolean {
    return DURATION_UNITS.every((u) => this.state[u] === 0);
  }

  /** 暦しだいの成分（年・月）を含むか */
  get isCalendarDependent(): boolean {
    return this.state.years !== 0 || this.state.months !== 0;
  }

  /** 固定長か（ミリ秒に直せるか） */
  get isFixed(): boolean {
    return !this.isCalendarDependent;
  }

  /** 暦しだいの部分を月数で */
  get totalMonths(): number {
    return this.state.years * 12 + this.state.months;
  }

  /** 固定長の部分（週〜ミリ秒）をミリ秒で */
  get fixedMilliseconds(): number {
    let total = 0;
    for (const unit of DURATION_UNITS) total += this.state[unit] * (FIXED_MS[unit] ?? 0);
    return total;
  }

  /** ミリ秒に直す。**年・月を含むなら投げる**（暦が決まらないと長さが決まらない） */
  toMilliseconds(): number {
    if (this.isCalendarDependent) {
      throw new TypeError(`「${this.label}」は年・月を含むので、固定の長さに直せない`);
    }
    return this.fixedMilliseconds;
  }

  /** 成分のうち、いちばん細かい単位（すべて 0 なら undefined） */
  get finestUnit(): DurationUnit | undefined {
    return [...DURATION_UNITS].reverse().find((u) => this.state[u] !== 0);
  }

  plus(other: Duration): Duration {
    const next = { ...this.state };
    for (const unit of DURATION_UNITS) next[unit] += other.state[unit];
    return new Duration(next);
  }

  minus(other: Duration): Duration {
    return this.plus(other.negated());
  }

  negated(): Duration {
    return this.times(-1);
  }

  times(n: number): Duration {
    assertInteger(n, '倍数');
    const next = { ...this.state };
    // ★ -0 を残さない（正準表記に "-0" が出る）
    for (const unit of DURATION_UNITS) next[unit] = next[unit] * n || 0;
    return new Duration(next);
  }

  /**
   * 繰り上げた形（「90分」→「1時間30分」）。長さは変わらない。
   * 年・月は 12 か月で繰り上げ、固定長は日・時・分・秒・ミリ秒へ。
   * 年月と日以下は混ぜない（1 か月が何日かは決まらないので）。
   */
  balanced(): Duration {
    const months = this.totalMonths;
    const sign = months < 0 ? -1 : 1;
    const fixed = Duration.fromMilliseconds(this.fixedMilliseconds);
    return new Duration({
      ...fixed.state,
      years: sign * Math.floor(Math.abs(months) / 12) || 0,
      months: sign * (Math.abs(months) % 12) || 0,
    });
  }

  /** 長さとして同じか（言い方の違いを問わない。「90分」と「1時間30分」は真） */
  isSameLength(other: Duration): boolean {
    return this.totalMonths === other.totalMonths && this.fixedMilliseconds === other.fixedMilliseconds;
  }

  /** 長さの大小。**どちらも固定長のときだけ**比べられる */
  compareTo(other: Duration): number {
    return Math.sign(this.toMilliseconds() - other.toMilliseconds());
  }

  /**
   * ISO 8601 に寄せた表記（`P1Y2M3W4DT5H6M7S`）。
   * ミリ秒だけは独自に `MS` と書く（`PT1S500MS`）── 小数秒にまとめると
   * 「言われた単位のまま持つ」が崩れるので。
   */
  get notation(): string {
    const s = this.state;
    const part = (n: number, mark: string) => (n === 0 ? '' : `${n}${mark}`);
    const date = part(s.years, 'Y') + part(s.months, 'M') + part(s.weeks, 'W') + part(s.days, 'D');
    const time = part(s.hours, 'H') + part(s.minutes, 'M') + part(s.seconds, 'S') + part(s.milliseconds, 'MS');
    if (!date && !time) return 'PT0S';
    return `P${date}${time ? `T${time}` : ''}`;
  }

  get label(): string {
    const used = DURATION_UNITS.filter((u) => this.state[u] !== 0);
    if (used.length === 0) return '0秒';
    if (used.length === 1) {
      // 単独のときは「間」を付けて、位置（2日・1年）と読み違えないようにする
      const [u] = used;
      if (u === 'years') return `${this.state.years}年間`;
      if (u === 'days') return `${this.state.days}日間`;
    }
    return used.map((u) => `${this.state[u]}${UNIT_LABEL[u]}`).join('');
  }

  toPlain(): DurationPlain {
    const parts: Partial<Record<DurationUnit, number>> = {};
    for (const unit of DURATION_UNITS) if (this.state[unit] !== 0) parts[unit] = this.state[unit];
    return { kind: 'duration', ...parts };
  }
}
