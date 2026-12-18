import type { Granularity } from './granularity.js';

/**
 * **この lib の値の種類。** 保存形（`toPlain()`）の `kind` にそのまま出る。
 * 暦の単位（世紀〜ミリ秒）は粒度の名前がそのまま種類になる。
 */
export type TemporalKind =
  | Granularity
  | 'instant'
  | 'time-range'
  | 'duration'
  | 'time-of-day'
  | 'time-of-day-range'
  | 'approximate'
  | 'uncertain';

/** 保存形の共通部分。中身は種類ごと（`plain.ts` の `TemporalPlain`） */
export type TemporalPlainBase = { readonly kind: TemporalKind };

/**
 * **時間に関するもの全部の共通の姿** ── 正確な値も、曖昧さを付けた包みも。
 *
 * どれも不変の値オブジェクトで、次の 3 つを必ず持つ：
 *
 * - `notation` … **正準表記**。同じ値なら同じ文字列、違う値なら違う文字列。
 *   値の同一性そのもの（`equals`）で、文字列 1 本で運べる保存形でもある
 *   （`parseTemporal` で戻る）。バブリではこれが url と id になる。
 * - `label` … 人が読む日本語の呼び名（「2026年12月18日16時台」）。
 * - `toPlain()` … 構造を保った保存形（`temporalFromPlain` で戻る）。
 */
export abstract class TemporalObject {
  abstract readonly kind: TemporalKind;
  abstract get notation(): string;
  abstract get label(): string;
  abstract toPlain(): TemporalPlainBase;

  /** 同じ値か。粒度・日付の有無・曖昧さまで含めて同じときだけ真 */
  equals(other: unknown): boolean {
    return other instanceof TemporalObject && other.notation === this.notation;
  }

  toString(): string {
    return this.label;
  }

  toJSON(): TemporalPlainBase {
    return this.toPlain();
  }
}

/**
 * **正確な値**（仕様の `TemporalValue`）── `Instant` / `TimeSpan` / `Duration` / `TimeOfDay`。
 * 曖昧さを付けられるのはこれだけ（包みを包まない）。
 */
export abstract class TemporalValue extends TemporalObject {}
