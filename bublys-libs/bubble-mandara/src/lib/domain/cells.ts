/**
 * 9マス。番号はテンキーの並び（7 8 9 / 4 5 6 / 1 2 3）。
 * 5 は中心（その泡の自分の中身）、ほかの 8 つは子の席。
 */
export type Cell = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type Track = 0 | 1 | 2;

export const CENTER: Cell = 5;
/** 空きマスを探す順（右 → 下 → 左 → 上 → 斜め）。距離が同じときの決め手 */
export const OUTER_CELLS: readonly Cell[] = [6, 2, 4, 8, 3, 1, 9, 7];
export const ALL_CELLS: readonly Cell[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const clampTrack = (v: number): Track => Math.max(0, Math.min(2, Math.round(v))) as Track;

/** 列（0=左, 1=中, 2=右） */
export const colOf = (c: Cell): Track => ((c - 1) % 3) as Track;
/** 行（0=上, 1=中, 2=下） */
export const rowOf = (c: Cell): Track => (2 - Math.floor((c - 1) / 3)) as Track;
export const cellOf = (col: number, row: number): Cell =>
  ((2 - clampTrack(row)) * 3 + clampTrack(col) + 1) as Cell;

/** カーソルを1マス送る。端では止まる */
export const stepCell = (c: Cell, dx: number, dy: number): Cell =>
  cellOf(colOf(c) + dx, rowOf(c) + dy);

/** テンキーの数字が指す向き（5 は向きなし） */
export const directionOfDigit = (digit: Cell): { dx: number; dy: number } => ({
  dx: colOf(digit) - 1,
  dy: rowOf(digit) - 1,
});

export const cellDistance = (a: Cell, b: Cell): number =>
  Math.hypot(colOf(a) - colOf(b), rowOf(a) - rowOf(b));
