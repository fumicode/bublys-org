import { type Cell, directionOfDigit } from './cells.js';
import type { Mandara } from './Mandara.js';

/**
 * 地図：いま開いている 8 分木を、星の形で描く。
 *
 * > **泡は点。子は、マスの方角へ伸びた枝の先。** 子からはまた同じ星が、縮んで出る。
 * > **中心は今いる泡。** 親は、今いる泡が座っているマスの逆の方角にいる（親から見れば、同じ決まりで枝の先に今いる泡がいる）。
 *
 * 画面の並びと同じ方角なので、今いる泡の 8 本の枝はそのままテンキーの 8 つの数字になる。
 * 座標は今いる泡を原点、今いる泡の枝の長さを 1 とした比（上が −y）。
 */
export type StarNode = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** その点から出る枝の長さ（点の大きさの目安にもなる） */
  readonly reach: number;
  /** 今いる泡からの隔たり（0 = 今いる泡、1 = 子・親、…） */
  readonly distance: number;
  /** 今いる泡の子なら、そのマス（テンキーの数字） */
  readonly key: Cell | null;
};
export type StarBranch = { readonly from: string; readonly to: string };
export type StarMap = { readonly nodes: readonly StarNode[]; readonly branches: readonly StarBranch[] };

export const STAR = {
  /** 子の星は、親の星のこの比に縮む */
  shrink: 0.4,
  /** 親の星は、今いる泡の星のこの比に広がる（広げすぎると兄弟が地図の外へ出る） */
  grow: 1.7,
  /** 下へ何段まで描くか */
  depth: 3,
  /** 上へ何段まで描くか */
  height: 2,
} as const;

export function starMap(m: Mandara, currentId: string, center: string | null = null): StarMap {
  const nodes: StarNode[] = [];
  const branches: StarBranch[] = [];
  const down = (id: string, x: number, y: number, reach: number, distance: number, levels: number, ring: string | null) => {
    if (levels <= 0) return;
    for (const c of m.around(id, ring)) {
      const d = directionOfDigit(c.cell);
      const cx = x + d.dx * reach, cy = y + d.dy * reach;
      nodes.push({ id: c.id, x: cx, y: cy, reach: reach * STAR.shrink, distance, key: distance === 1 ? c.cell : null });
      branches.push({ from: id, to: c.id });
      down(c.id, cx, cy, reach * STAR.shrink, distance + 1, levels - 1, null);
    }
  };
  nodes.push({ id: currentId, x: 0, y: 0, reach: 1, distance: 0, key: null });
  // 物のまわりを見ている間は、その物の 9 マスに座る泡が枝の先に来る
  down(currentId, 0, 0, 1, 1, STAR.depth, center);

  let node = m.get(currentId), x = 0, y = 0, reach = 1;
  for (let up = 1; up <= STAR.height && node.parentId; up++) {
    const parent = m.get(node.parentId), d = directionOfDigit(node.cell);
    reach *= STAR.grow;
    x -= d.dx * reach; y -= d.dy * reach;
    nodes.push({ id: parent.id, x, y, reach, distance: up, key: null });
    branches.push({ from: parent.id, to: node.id });
    // 兄弟（親のほかの子）。その下は 1 段だけ
    for (const s of m.around(parent.id, null)) {
      if (s.id === node.id) continue;
      const sd = directionOfDigit(s.cell);
      const sx = x + sd.dx * reach, sy = y + sd.dy * reach;
      nodes.push({ id: s.id, x: sx, y: sy, reach: reach * STAR.shrink, distance: up + 1, key: null });
      branches.push({ from: parent.id, to: s.id });
      down(s.id, sx, sy, reach * STAR.shrink, up + 2, 1, null);
    }
    node = parent;
  }
  return { nodes, branches };
}
