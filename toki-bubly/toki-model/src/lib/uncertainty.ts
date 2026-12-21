import { DURATION_UNITS, Duration, type DurationPlain } from './Duration.js';
import { Instant } from './Instant.js';
import { TimeOfDay } from './TimeOfDay.js';
import { TimeRange, TimeSpan } from './TimeSpan.js';
import { TemporalObject, type TemporalPlainBase, TemporalValue } from './TemporalValue.js';

/**
 * **曖昧さは、値を包んで付ける。** 元の値は書き換えない。
 *
 * - 型ごとに「曖昧な年」「曖昧な長さ」を作らない。包み 2 つで全部に付く。
 * - 粒度とは別の軸。「2026年12月」は月の粒度で正確な値、
 *   「2026年12月ごろ」はそれに曖昧さを足したもの。
 * - 包みは包まない（「1時間±5分ぐらい」は作れない）。包めるのは正確な値だけ。
 */

export type ApproximatePlain = { readonly kind: 'approximate'; readonly value: TemporalPlainBase };
export type UncertainPlain = {
  readonly kind: 'uncertain';
  readonly value: TemporalPlainBase;
  readonly margin: DurationPlain;
};

/**
 * **概算** ── 「ごろ」「ぐらい」。どれだけずれうるかは**言われていない**。
 *
 * 幅を持たないのがこの型の意味で、勝手に幅を決めない
 * （幅が言われているなら `Uncertain`）。
 */
export class Approximate<T extends TemporalValue = TemporalValue> extends TemporalObject {
  readonly kind = 'approximate' as const;

  constructor(readonly state: { readonly value: T }) {
    super();
    assertExact(state.value);
  }

  static of<T extends TemporalValue>(value: T): Approximate<T> {
    return new Approximate({ value });
  }

  /** 包まれている元の値 */
  get value(): T { return this.state.value; }

  get notation(): string { return `~${this.value.notation}`; }

  /** 長さには「ぐらい」、位置には「ごろ」 */
  get label(): string {
    return `${this.value.label}${this.value instanceof Duration ? 'ぐらい' : 'ごろ'}`;
  }

  toPlain(): ApproximatePlain {
    return { kind: 'approximate', value: this.value.toPlain() };
  }
}

/**
 * **明示された誤差** ── 基準の値と、その前後の幅（「1時間±5分」「15時±10分」）。
 * 幅は対称。非対称な誤差や上下限は、まだ扱わない。
 */
export class Uncertain<T extends TemporalValue = TemporalValue> extends TemporalObject {
  readonly kind = 'uncertain' as const;

  constructor(readonly state: { readonly value: T; readonly margin: Duration }) {
    super();
    assertExact(state.value);
    if (!(state.margin instanceof Duration)) throw new TypeError('誤差の幅は Duration で言う');
  }

  static of<T extends TemporalValue>(value: T, margin: Duration): Uncertain<T> {
    return new Uncertain({ value, margin });
  }

  /** 基準の値 */
  get value(): T { return this.state.value; }
  /** 前後の幅 */
  get margin(): Duration { return this.state.margin; }

  /**
   * いちばん早い（短い）場合。長さ・一点・日付なしの時刻は同じ型で返る
   * （1時間±5分 → 55分）。区間は、始まりを幅ぶん早めた一点。
   */
  get lower(): BoundOf<T> {
    return bound(this.value, this.margin.negated(), 'start') as BoundOf<T>;
  }

  /** いちばん遅い（長い）場合。区間は、終わりを幅ぶん遅らせた一点 */
  get upper(): BoundOf<T> {
    return bound(this.value, this.margin, 'end') as BoundOf<T>;
  }

  /**
   * ありうる範囲をまるごと覆う区間（位置を持つ値のときだけ。長さ・日付なしの時刻は undefined）。
   * 「12月18日±1日」なら 12月17日の始まりから 12月19日の終わりまで。
   */
  envelope(): TimeRange | undefined {
    const { value } = this;
    if (value instanceof Instant || value instanceof TimeSpan) {
      return TimeRange.of(this.lower as Instant, this.upper as Instant);
    }
    return undefined;
  }

  get notation(): string { return `${this.value.notation}+-${this.margin.notation}`; }
  get label(): string { return `${this.value.label}±${this.margin.label}`; }

  toPlain(): UncertainPlain {
    return { kind: 'uncertain', value: this.value.toPlain(), margin: this.margin.toPlain() };
  }
}

/** `Uncertain<T>` の上下限の型：区間は端の一点、ほかは同じ型 */
export type BoundOf<T> = T extends TimeSpan ? Instant : T;

const bound = (value: TemporalValue, delta: Duration, side: 'start' | 'end'): TemporalValue => {
  if (value instanceof Duration) {
    // 「1時間 − 5分」のように正負が混ざったら、繰り上げて 1 つの言い方にする（55分）
    const sum = value.plus(delta);
    const signs = new Set(DURATION_UNITS.map((u) => Math.sign(sum.get(u))).filter((x) => x !== 0));
    return signs.size > 1 ? sum.balanced() : sum;
  }
  if (value instanceof Instant) return value.plus(delta);
  if (value instanceof TimeOfDay) return value.plus(delta);
  if (value instanceof TimeSpan) return value[side].plus(delta);
  throw new TypeError(`「${value.label}」には上下限を出せない`);
};

const assertExact = (value: unknown): void => {
  if (!(value instanceof TemporalValue)) {
    throw new TypeError('曖昧さを付けられるのは正確な値だけ（包みは包まない）');
  }
};

/**
 * **正確かもしれないし、曖昧かもしれない値。**
 * 正確な値・概算・明示された誤差が混ざる所の型（イベントの開始や長さ）。
 *
 * ```ts
 * type EventTime = {
 *   start: TemporalExpression<TimeOfDay>;
 *   duration: TemporalExpression<Duration>;
 * };
 * ```
 */
export type TemporalExpression<T extends TemporalValue = TemporalValue> = T | Approximate<T> | Uncertain<T>;

/** 曖昧さを外した、元の値 */
export const exactOf = <T extends TemporalValue>(expression: TemporalExpression<T>): T =>
  expression instanceof Approximate || expression instanceof Uncertain ? expression.value : expression;

/** 曖昧さが付いているか */
export const isExact = <T extends TemporalValue>(expression: TemporalExpression<T>): expression is T =>
  expression instanceof TemporalValue;
