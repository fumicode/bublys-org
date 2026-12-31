import { type Cell, directionOfDigit } from './cells.js';
import type { Mandara } from './Mandara.js';

/**
 * 地図：いま開いている 8 分木を、**まるごと**星の形で描く。
 *
 * > **泡は点。子は、マスの方角へ伸びた枝の先。** 子からはまた同じ星が、縮んで出る（根から全部、同じ決まり）。
 * > **見るときは、今いる泡を中心にした魚眼。** 今いる泡のまわりは大きく、遠い所は縁へ寄って小さく ── それでも全部見えている。
 *
 * 画面の並びと同じ方角なので、今いる泡の 8 本の枝はそのままテンキーの 8 つの数字になる。
 * 座標は今いる泡を原点、今いる泡の枝の長さを 1 とした比（上が −y）。どの点も半径 `STAR.rim` の円の中に入る。
 */
export type StarNode = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** 点の大きさの比（今いる泡 = 1。遠い・深いほど小さい） */
  readonly size: number;
  /** 今いる泡から枝を何本たどるか（0 = 今いる泡） */
  readonly distance: number;
  /** 今いる泡の子なら、そのマス（テンキーの数字） */
  readonly key: Cell | null;
  /** 枝の元（根は null） */
  readonly parentId: string | null;
  /** 物から開いた泡（手前の面にいる） */
  readonly front: boolean;
};
export type StarMap = { readonly nodes: readonly StarNode[] };

export const STAR = {
  /**
   * 子の星は、親の星のこの比に縮む。1/3 ── **子の 9 マスが、親の 1 マスにちょうど収まる**
   * （枝の長さ＝マスの 1 辺。9 マスの 1 辺はその 3 倍）。地図は入れ子の曼荼羅そのものになる
   */
  shrink: 1 / 3,
  /** 物から開いた泡の枝は、ふつうの枝のこの比（物は泡の中にあるので、近くに出る） */
  front: 0.55,
  /** 魚眼の縁（今いる泡の枝の長さを 1 として）。どんなに遠い点もこの内側に入る */
  rim: 2.1,
  /** 立体の地図：子の段は、親の枝の長さのこの比だけ奥へ下がる（縮みと同じ比で縮むので、どの深さも同じ形） */
  drop: 1.15,
  /** 立体の地図の見下ろす角度と、斜めから見る角度（rad） */
  tilt: 1.02,
  yaw: -0.32,
} as const;

/** 魚眼：近くはほぼそのまま、遠くは縁へ寄る（縁を越えない） */
export const fisheye = (d: number): number => STAR.rim * Math.tanh(d / STAR.rim);

/** 木の座標：根を原点、根の枝の長さを 1 として、根から同じ決まりで置いたもの（視点によらない） */
export type StarTreeNode = {
  readonly id: string; readonly x: number; readonly y: number;
  /** その点から出る枝の長さ */
  readonly reach: number;
  readonly parentId: string | null; readonly front: boolean;
  /** 奥行き（根 = 0）。子は親の段（`z + reach × STAR.drop`）に並ぶ。立体の地図だけが使う */
  readonly z: number;
};
export type StarTree = ReadonlyMap<string, StarTreeNode>;
/** 魚眼の焦点（木の座標）。`reach` は「この長さを 1 に見せる」── 今いる泡の枝の長さ */
export type StarFocus = { readonly x: number; readonly y: number; readonly reach: number; readonly z?: number };

export function starTree(m: Mandara): StarTree {
  const tree = new Map<string, StarTreeNode>();
  const grow = (id: string, x: number, y: number, reach: number, parentId: string | null, front: boolean, z = 0) => {
    tree.set(id, { id, x, y, reach, parentId, front, z });
    for (const c of m.childrenOf(id)) {
      const d = directionOfDigit(c.cell), isFront = c.center !== null;
      const len = reach * (isFront ? STAR.front : 1);
      grow(c.id, x + d.dx * len, y + d.dy * len, reach * STAR.shrink, id, isFront, z + reach * STAR.drop);
    }
  };
  grow(m.rootId, 0, 0, 1, null, false);
  return tree;
}

/** その泡に着目するときの焦点 */
export const starFocusOf = (tree: StarTree, id: string): StarFocus => {
  const n = tree.get(id) ?? { x: 0, y: 0, reach: 1 };
  return { x: n.x, y: n.y, reach: n.reach };
};

/**
 * 木を、焦点を中心にした魚眼で見る。焦点は木のどこにでも置ける（泡と泡のあいだにも）──
 * 焦点を滑らせれば、木の上を魚眼が動いていく。
 */
export function starView(
  tree: StarTree, focus: StarFocus,
): { readonly id: string; readonly x: number; readonly y: number; readonly size: number; readonly parentId: string | null; readonly front: boolean }[] {
  const out = [];
  for (const n of tree.values()) {
    const vx = (n.x - focus.x) / focus.reach, vy = (n.y - focus.y) / focus.reach;
    const d = Math.hypot(vx, vy);
    const k = d > 1e-9 ? fisheye(d) / d : 1;                  // その場所の縮み
    // 大きさ：焦点より深い点は星が縮んだぶん小さく、焦点より浅い点（先祖）も焦点より大きくはしない。どちらも遠いほど縮む
    out.push({ id: n.id, x: vx * k, y: vy * k, size: Math.min(1, n.reach / focus.reach) * k, parentId: n.parentId, front: n.front });
  }
  return out;
}

/** 木の座標の 1 点を、焦点を中心にした魚眼で見た位置 */
export function starProject(focus: StarFocus, x: number, y: number): { x: number; y: number } {
  const vx = (x - focus.x) / focus.reach, vy = (y - focus.y) / focus.reach;
  const d = Math.hypot(vx, vy);
  const k = d > 1e-9 ? fisheye(d) / d : 1;
  return { x: vx * k, y: vy * k };
}

/**
 * その泡の 9 マスの線（縦 4 本・横 4 本）を、魚眼で見た折れ線にする。マスの 1 辺は枝の長さ。
 * 子の 9 マスは親の 1 マスに収まるので、重ねて描けば入れ子がそのまま見える
 */
export function starGrid(tree: StarTree, focus: StarFocus, id: string, samples = 12): { x: number; y: number }[][] {
  const n = tree.get(id);
  if (!n) return [];
  const half = 1.5 * n.reach, lines: { x: number; y: number }[][] = [];
  for (let i = 0; i <= 3; i++) {
    const at = -half + i * n.reach, h = [], v = [];
    for (let s = 0; s <= samples; s++) {
      const t = -half + (2 * half * s) / samples;
      h.push(starProject(focus, n.x + t, n.y + at));
      v.push(starProject(focus, n.x + at, n.y + t));
    }
    lines.push(h, v);
  }
  return lines;
}

/** その泡の段（子が並ぶ面）の奥行き */
export const starFloorOf = (n: { z: number; reach: number }): number => n.z + n.reach * STAR.drop;

/**
 * 立体の地図の焦点：今いる泡と、その子が並ぶ段のあいだ。泡も段も両方見える。
 * 枝へ寄る（クローズアップ）のは、焦点の `reach` がその枝の長さになるから ── 平らな地図と同じ決まり
 */
export const starFocus3dOf = (tree: StarTree, id: string): StarFocus => {
  const n = tree.get(id) ?? { x: 0, y: 0, reach: 1, z: 0 };
  return { x: n.x, y: n.y, reach: n.reach, z: n.z + n.reach * STAR.drop * 0.55 };
};

/**
 * 木の 1 点を、立体で見た位置。段（x, y の面）を斜めに見下ろし、奥行きは画面の下へ落ちる ──
 * 木は上から吊った形になる（根がいちばん上）。見たあとは平らな地図と同じ魚眼。`k` はその場所の縮み
 */
export function starLook(focus: StarFocus, x: number, y: number, z: number): { x: number; y: number; k: number } {
  const vx = (x - focus.x) / focus.reach, vy = (y - focus.y) / focus.reach, vz = (z - (focus.z ?? 0)) / focus.reach;
  const c = Math.cos(STAR.yaw), s = Math.sin(STAR.yaw);
  const px = vx * c - vy * s, py = (vx * s + vy * c) * Math.cos(STAR.tilt) + vz * Math.sin(STAR.tilt);
  const d = Math.hypot(px, py);
  const k = d > 1e-9 ? fisheye(d) / d : 1;
  return { x: px * k, y: py * k, k };
}

/** その泡の段の 9 マスの線を、立体で見た折れ線にする（`starGrid` の立体版）。最初の 2 本ずつが外枠 */
export function starFloorGrid(tree: StarTree, focus: StarFocus, id: string, samples = 10): { x: number; y: number }[][] {
  const n = tree.get(id);
  if (!n) return [];
  const half = 1.5 * n.reach, z = starFloorOf(n), lines: { x: number; y: number }[][] = [];
  for (let i = 0; i <= 3; i++) {
    const at = -half + i * n.reach, h = [], v = [];
    for (let s = 0; s <= samples; s++) {
      const t = -half + (2 * half * s) / samples;
      h.push(starLook(focus, n.x + t, n.y + at, z));
      v.push(starLook(focus, n.x + at, n.y + t, z));
    }
    lines.push(h, v);
  }
  return lines;
}

/** 今いる泡から、枝を何本たどるか */
export function starHops(tree: StarTree, fromId: string, toId: string): number {
  const up = (from: string) => { const path: string[] = []; for (let n: string | null = from; n; n = tree.get(n)?.parentId ?? null) path.push(n); return path; };
  const a = up(toId), b = up(fromId);
  const common = a.findIndex((n) => b.includes(n));
  return common < 0 ? a.length + b.length : common + b.indexOf(a[common]);
}

/**
 * 今いる泡に着目した地図（焦点が今いる泡に落ち着いたときの姿）。
 * @param center 物のまわりを見ている間は、その物。テンキーの数字は、その物の 9 マスに座る泡へ付く
 */
export function starMap(m: Mandara, currentId: string, center: string | null = null): StarMap {
  const tree = starTree(m);
  const hereId = tree.has(currentId) ? currentId : m.rootId;
  const keyed = new Map(m.around(hereId, center).map((c) => [c.id, c.cell]));
  return {
    nodes: starView(tree, starFocusOf(tree, hereId)).map((n) => ({
      ...n, distance: starHops(tree, hereId, n.id), key: keyed.get(n.id) ?? null,
    })),
  };
}
