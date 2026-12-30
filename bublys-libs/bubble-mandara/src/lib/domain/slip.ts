/**
 * 空間スリップの計算（描き方を知らない、数だけの部分）。
 *
 * 泡を押して割り付けが動くと、押した点を指の下に留めるために**空間をまるごと**本来の位置からずらす（スリップ）。
 * このずれは、指が動いたぶんだけ解ける。指がどちらへ動いても本来の位置へ近づき、止まっていれば進まない。
 * 解けていく空間の動きを「動いていない」と感じさせるのが、指のまわりの波紋（ドップラー）。
 */

import type { Placement, Rect } from './layout.js';

export type Vec = { x: number; y: number };

/** 割り付けをまるごと平行にずらす（空間スリップ：泡どうしの位置の関係は変えない） */
export function shiftPlacements(ps: ReadonlyMap<string, Placement>, dx: number, dy: number): Map<string, Placement> {
  if (!dx && !dy) return new Map(ps);
  const r = (a: Rect): Rect => ({ ...a, x: a.x + dx, y: a.y + dy });
  const out = new Map<string, Placement>();
  for (const [id, p] of ps) {
    out.set(id, {
      ...p,
      region: r(p.region),
      xs: [p.xs[0] + dx, p.xs[1] + dx, p.xs[2] + dx, p.xs[3] + dx],
      ys: [p.ys[0] + dy, p.ys[1] + dy, p.ys[2] + dy, p.ys[3] + dy],
      box: p.box ? { ...p.box, x: p.box.x + dx, y: p.box.y + dy } : null,
      objects: p.objects ? new Map([...p.objects].map(([k, o]) => [k, r(o)])) : undefined,
    });
  }
  return out;
}

/** 指が 1px 動くごとに、ずれが何 px 解けるか */
export const SLIP_EASE_PER_PX = 0.24;

/**
 * 指が travel px 動いたあとの、ずれ。向きは変えず、長さだけを縮める（本来の位置を行き過ぎない）。
 * 指の動く向きは見ない ── どちらへ動いても解ける。travel が 0 なら何も変わらない
 */
export function easeSlip(slip: Vec, travel: number, perPx = SLIP_EASE_PER_PX): Vec {
  const len = Math.hypot(slip.x, slip.y);
  if (len === 0 || travel <= 0) return slip;
  const left = Math.max(0, len - travel * perPx);
  return { x: (slip.x * left) / len, y: (slip.y * left) / len };
}

/**
 * 指の動きが、空間の戻る向きにどれだけ沿っているか（-1〜1）。
 * 空間は、ずれ（slip）の逆向きへ戻る。同じ向きへ指を動かせば 1（速く進んでいるように感じさせたい）、
 * 逆なら -1（遅く）、直交か、どちらかが 0 なら 0
 */
export function slipDoppler(slip: Vec, velocity: Vec): number {
  const a = Math.hypot(slip.x, slip.y), b = Math.hypot(velocity.x, velocity.y);
  if (a === 0 || b === 0) return 0;
  return -(slip.x * velocity.x + slip.y * velocity.y) / (a * b);
}

export type RippleTuning = {
  /** 波の伝わる速さ（px/秒）。いま出ている輪すべてに掛かる */
  speed: number;
  /** 次の波までの間（ミリ秒） */
  interval: number;
};

/**
 * 波の基準。値は独立の実験（docs/bubble-space-prototype/v9-space-slip-experiment と、その前の試作）から持ってきた出発点で、
 * 効き目はまだ測れていない
 */
export const RIPPLE = {
  /** 倍率 1 のときの伝わる速さ（px/秒） */
  speed: 85,
  /** 倍率 1 のときの、動いている間の波の間（ミリ秒）。倍率で割る（波面の間隔はほぼ一定になる）。下限は minInterval */
  interval: 360, minInterval: 100,
  /** 止まっているときの波の間（ミリ秒）：ぽつ、ぽつ、と穏やかに */
  restInterval: 850,
  /** これだけ動きが無ければ、止まっていると見る（ミリ秒）。1 コマで決めると、動いている最中の「動きの無いコマ」で倍率が上がらない */
  restAfter: 80,
  /** 戻る向きに沿うときの伸び・逆らうときの縮み（倍率は 1−down 〜 1+up） */
  up: 1.6, down: 0.7,
  /** ずれがこれより小さくなったら、効き目を薄めていく（px）。解けきる所で波が急に変わらない */
  fadeBelow: 32,
  /** 輪はこの半径で消える（px）。広く覆わない */
  reach: 155,
} as const;

/**
 * 波の出し方。pace は slipDoppler を均したもの（-1〜1）、left は残っているずれの長さ（px）、resting は指が止まっているか。
 * 戻る向きに沿うほど速く・こまめに、逆らうほど遅く・まばらに。指の速さそのものは使わない
 */
export function rippleTuning(pace: number, left: number, resting: boolean): RippleTuning {
  if (resting) return { speed: RIPPLE.speed, interval: RIPPLE.restInterval };
  const p = Math.max(-1, Math.min(1, pace));
  const rate = 1 + p * (p > 0 ? RIPPLE.up : RIPPLE.down) * Math.min(1, Math.max(0, left) / RIPPLE.fadeBelow);
  return { speed: RIPPLE.speed * rate, interval: Math.max(RIPPLE.minInterval, RIPPLE.interval / rate) };
}
