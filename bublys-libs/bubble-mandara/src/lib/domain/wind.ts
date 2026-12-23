import type { Cell } from './cells.js';
import { type Placement, type Rect, aroundCellAtPoint, aroundCellRect, cellAtPoint, cellRect } from './layout.js';
import type { Mandara } from './Mandara.js';
import type { FloatAt } from './MandaraBubble.js';

/**
 * 風（並べる）：泡を掴んで引いたとき、落とし先が何になるか。
 * 落とし先も「どの中心の、どのマス」で言う ── 中心が泡でも、泡の中身の中の物でも同じ。
 * - 同じ席 → 寄り
 * - 別の席 → 移る／先客と入れ替える（中心をまたいで移せる）
 * - 泡の真ん中 → その泡の中へ入れる
 * - 手前に浮いている泡を、浮かせている泡の上で動かした → 落とした所に置く（席も中心も変わらない）
 */
export type WindTarget =
  | { readonly kind: 'lean' | 'move' | 'swap'; readonly cell: Cell; readonly center: string | null; readonly rect: Rect }
  | { readonly kind: 'nest'; readonly hostId: string; readonly rect: Rect }
  | { readonly kind: 'float'; readonly rect: Rect }
  /** 親の外へ持ち出して、先祖の席へ置く */
  | { readonly kind: 'out'; readonly hostId: string; readonly cell: Cell; readonly center: string | null; readonly rect: Rect };

/**
 * 泡の中身の中で、その点のそばにある物（ObjectView の印と、画面の矩形）。
 * 中身の DOM を知っているのは描画層なので、そちらが答える。
 */
export type ObjectAt = (bubbleId: string, x: number, y: number) => { readonly url: string; readonly rect: Rect } | null;

/** 泡の真ん中とみなす範囲（箱の幅・高さに対する半径の割合） */
const NEST_CORE = 0.22;
/** 寄りがこれより小さければ真ん中に吸う */
const LEAN_SNAP = 0.25;

export function windTarget(
  m: Mandara, placements: ReadonlyMap<string, Placement>, id: string, x: number, y: number, objectAt?: ObjectAt,
): WindTarget | null {
  const me = m.get(id);
  if (!me.parentId) return null;
  /** その泡の中身の上なら、そばの物を中心にした 9 マスの席 */
  const aroundObject = (hostId: string): { cell: Cell; center: string; rect: Rect } | null | 'none' => {
    const p = placements.get(hostId);
    const box = p?.visible ? p.box : null;
    if (!box || !m.get(hostId).hasSelf || x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) return 'none';
    const own = me.parentId === hostId && me.center ? p?.objects?.get(me.center) : undefined;
    const obj = objectAt?.(hostId, x, y) ?? (own && me.center ? { url: me.center, rect: own } : null);
    if (!obj) return null;
    const cell = aroundCellAtPoint(box, obj.rect, x, y);
    if (!cell || cell === 5) return null;                        // 物そのものの上には座れない
    return { cell, center: obj.url, rect: aroundCellRect(box, obj.rect, cell) };
  };

  const parent = placements.get(me.parentId);
  if (!parent) return null;
  // 浮いている泡は、浮かせている泡（ヘッダーも含めて）の上なら、どこへでも置ける。外へ出せば泡のまわりの席になる
  if (me.isAroundObject && m.get(me.parentId).hasSelf) {
    const b = parent.box;
    if (cellAtPoint(parent, x, y) === 5 || (b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h)) {
      return { kind: 'float', rect: b ?? cellRect(parent, 5) };
    }
  }
  const inside = aroundObject(me.parentId);
  if (inside !== 'none') {
    if (!inside) return null;
    if (inside.center === me.center && inside.cell === me.cell) return { kind: 'lean', ...inside };
    return { kind: m.at(me.parentId, inside.cell, inside.center) ? 'swap' : 'move', ...inside };
  }
  const cell = cellAtPoint(parent, x, y);
  // 中心のマスは中心のもの。中身を持たない泡（並び・その他）なら、中心も席
  if (cell === 5 && m.get(me.parentId).hasSelf) return null;
  if (!cell) return outward(m, placements, me.parentId, x, y, aroundObject);
  const rect = cellRect(parent, cell);
  if (me.center === null && cell === me.cell) return { kind: 'lean', cell, center: null, rect };
  const occupant = m.at(me.parentId, cell);
  const box = occupant && placements.get(occupant.id)?.box;
  if (occupant && box) {
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    if (Math.abs(x - cx) < box.w * NEST_CORE && Math.abs(y - cy) < box.h * NEST_CORE) {
      return { kind: 'nest', hostId: occupant.id, rect: box };
    }
  }
  return { kind: occupant ? 'swap' : 'move', cell, center: null, rect };
}

/** 親の領域の外：先祖を順に見て、指している所が空いた席ならそこへ、ほかの泡ならその中へ */
function outward(
  m: Mandara, placements: ReadonlyMap<string, Placement>, parentId: string, x: number, y: number,
  aroundObject: (hostId: string) => { cell: Cell; center: string; rect: Rect } | null | 'none',
): WindTarget | null {
  let branch = parentId;                                      // 自分のいる枝（そこへは落とせない）
  for (const a of m.ancestorsOf(parentId).slice(1)) {
    const p = placements.get(a.id);
    const inside = aroundObject(a.id);
    if (inside !== 'none') {
      return inside && !m.at(a.id, inside.cell, inside.center) ? { kind: 'out', hostId: a.id, ...inside } : null;
    }
    const c = p ? cellAtPoint(p, x, y) : null;
    if (p && c) {
      if (c === 5) return null;
      const occupant = m.at(a.id, c);
      if (!occupant) return { kind: 'out', hostId: a.id, cell: c, center: null, rect: cellRect(p, c) };
      const box = placements.get(occupant.id)?.box;
      return occupant.id !== branch && box ? { kind: 'nest', hostId: occupant.id, rect: box } : null;
    }
    branch = a.id;
  }
  return null;
}

/**
 * 落とした。泡のまわりの席なら、寄りは「マスのどこに落としたか」で決まる。
 * `at` は落とした泡の箱の左上（海に対する割合）── 浮いている泡は、そこに置く
 */
export function applyWind(m: Mandara, id: string, target: WindTarget, x: number, y: number, at?: FloatAt): Mandara {
  if (target.kind === 'float') return at ? m.floatTo(id, at) : m;
  if (target.kind === 'nest') return m.nest(id, target.hostId);
  const r = target.rect;
  const snap = (v: number) => (Math.abs(v) < LEAN_SNAP ? 0 : Math.max(-1, Math.min(1, v)));
  const lean = target.center === null
    ? { x: snap(((x - r.x) / r.w) * 2 - 1), y: snap(((y - r.y) / r.h) * 2 - 1) }
    : { x: 0, y: 0 };
  if (target.kind === 'out') return m.nest(id, target.hostId, target.cell, target.center).lean(id, lean);
  return m.place(id, target.cell, lean, target.center);
}
