/**
 * **粒度** ── 時間をどの単位で捉えるか。大きい順に 11 段。
 *
 * ★ 粒度は「曖昧さ」ではない。「2026年12月」は月という粒度では正確な値で、
 *   曖昧さは `Approximate` / `Uncertain` が別に付ける。
 * ★ この並びは**大きさの順**であって、包含の一直線ではない。
 *   週は月にも年にも収まらないことがあり、四半期は月の束だが週とは噛み合わない。
 *   「収まるか」は値どうしで確かめる（`TimeSpan.enclosing`）。
 */
export const GRANULARITIES = [
  'century',
  'decade',
  'year',
  'quarter',
  'month',
  'week',
  'day',
  'hour',
  'minute',
  'second',
  'millisecond',
] as const;

export type Granularity = (typeof GRANULARITIES)[number];

/** 粒度の呼び名 */
export const GRANULARITY_LABEL: Record<Granularity, string> = {
  century: '世紀',
  decade: '年代',
  year: '年',
  quarter: '四半期',
  month: '月',
  week: '週',
  day: '日',
  hour: '時',
  minute: '分',
  second: '秒',
  millisecond: 'ミリ秒',
};

export const isGranularity = (x: unknown): x is Granularity =>
  typeof x === 'string' && (GRANULARITIES as readonly string[]).includes(x);

/** 大きい順の番号（世紀が 0） */
export const granularityRank = (g: Granularity): number => GRANULARITIES.indexOf(g);

/** a は b より粗いか（大きい単位か） */
export const isCoarser = (a: Granularity, b: Granularity): boolean =>
  granularityRank(a) < granularityRank(b);

/** a は b より細かいか（小さい単位か） */
export const isFiner = (a: Granularity, b: Granularity): boolean =>
  granularityRank(a) > granularityRank(b);

/** 細かいほうを返す */
export const finerOf = <A extends Granularity, B extends Granularity>(a: A, b: B): A | B =>
  isFiner(a, b) ? a : b;

/** 日付を持たない時刻（`TimeOfDay`）が取れる粒度 */
export const TIME_GRANULARITIES = ['hour', 'minute', 'second', 'millisecond'] as const;
export type TimeGranularity = (typeof TIME_GRANULARITIES)[number];
