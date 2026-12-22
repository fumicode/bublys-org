import type { Rect } from './layout.js';

/**
 * 針の急所。
 *
 * > **針は、泡に触れただけでは刺さらない。泡の中に急所が現れ、急所に触れた泡だけが消える。**
 * > 急所は、その泡の中で、針（ポインタ）に近く、× のそばで、ほかの急所と重ならない所に出る。
 * > ただし、針がすでに触れている所には出さない（現れた瞬間に刺さらないように）。
 *
 * 急所は一度出たら泡に貼り付く（泡の箱の中の比で覚える）── 狙っている間に逃げない。
 */
export type Point = { readonly x: number; readonly y: number };
export type SpotBox = {
  readonly id: string;
  /** 泡の箱（画面の座標） */
  readonly rect: Rect;
  /** 重なり順（大きいほど手前）。手前の泡に隠れた所には、急所を出さない */
  readonly layer: number;
};

export const NEEDLE = {
  /** 急所の半径（画面の px） */
  radius: 27,
  /** 急所どうしの間（中心どうしの距離 ＝ 半径 × これ） */
  apart: 2.6,
  /** 針の先から、急所の中心をどれだけ離すか（半径 × これ）。現れた瞬間に刺さらないように */
  clear: 2.4,
  /** × のそばへ寄せる強さ（針への近さに対する重み） */
  nearX: 0.35,
} as const;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const inside = (r: Rect, p: Point, pad = 0) =>
  p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
/** 点から矩形までの距離（中なら 0） */
const toRect = (r: Rect, p: Point) =>
  Math.hypot(Math.max(r.x - p.x, 0, p.x - (r.x + r.w)), Math.max(r.y - p.y, 0, p.y - (r.y + r.h)));

/**
 * まだ急所を持たない泡に、急所を置く。針に近い泡から順に置くので、近い泡ほど良い場所を取る。
 * @param taken すでに出ている急所（画面の座標）。重ならないように避ける
 * @returns 新しく置いた急所（画面の座標）
 */
export function placeSpots(
  boxes: readonly SpotBox[], needle: Point, taken: ReadonlyMap<string, Point>,
): Map<string, Point> {
  const r = NEEDLE.radius;
  const out = new Map<string, Point>();
  const all = (): Point[] => [...taken.values(), ...out.values()];
  const order = boxes.filter((b) => !taken.has(b.id)).sort((a, b) => toRect(a.rect, needle) - toRect(b.rect, needle));
  for (const b of order) {
    const { rect } = b;
    // 候補：箱の中の格子（小さい泡は、中心だけ）
    const inset = Math.min(r + 3, rect.w / 2, rect.h / 2);
    const nx = Math.max(1, Math.floor((rect.w - 2 * inset) / r)), ny = Math.max(1, Math.floor((rect.h - 2 * inset) / r));
    const cands: Point[] = [];
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= ny; j++) {
        cands.push({
          x: rect.w - 2 * inset <= 0 ? rect.x + rect.w / 2 : rect.x + inset + ((rect.w - 2 * inset) * i) / nx,
          y: rect.h - 2 * inset <= 0 ? rect.y + rect.h / 2 : rect.y + inset + ((rect.h - 2 * inset) * j) / ny,
        });
      }
    }
    const xCorner = { x: rect.x + rect.w, y: rect.y };
    const hidden = (p: Point) => boxes.some((o) => o.id !== b.id && o.layer > b.layer && inside(o.rect, p, r));
    const score = (p: Point) => dist(p, needle) + NEEDLE.nearX * dist(p, xCorner);
    const ok = (p: Point, strict: boolean) =>
      dist(p, needle) >= r * NEEDLE.clear
      && (!strict || (!hidden(p) && all().every((q) => dist(p, q) >= r * NEEDLE.apart)));
    // 守れる決まりから順に緩める：全部守る → 隠れ・重なりは許す → 針から離すだけ
    const pick = cands.filter((p) => ok(p, true)).sort((p, q) => score(p) - score(q))[0]
      ?? cands.filter((p) => ok(p, false)).sort((p, q) => score(p) - score(q))[0]
      ?? cands.sort((p, q) => dist(q, needle) - dist(p, needle))[0];
    if (pick) out.set(b.id, pick);
  }
  return out;
}

/** 針が、前の位置から今の位置まで動くあいだに、急所に触れたか（速く引いても、通り過ぎた急所は刺さる） */
export function touches(spot: Point, from: Point, to: Point): boolean {
  const dx = to.x - from.x, dy = to.y - from.y, len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((spot.x - from.x) * dx + (spot.y - from.y) * dy) / len2)) : 0;
  return dist(spot, { x: from.x + dx * t, y: from.y + dy * t }) <= NEEDLE.radius;
}
