import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Mandara, type StarFocus, type Viewpoint, STAR, starFloorGrid, starFloorOf, starFocus3dOf, starFocusOf, starGrid, starHops, starLook,
  starTree, starView,
} from '@bublys-org/bubble-mandara';

/** 焦点の泡の枝の長さ（px）。地図の 1 辺は、魚眼の縁がちょうど入る大きさ */
const REACH = 50;
const SIZE = Math.ceil(2 * (STAR.rim * REACH + 16));
/** キーの印が出ている長さ（ms）。CSS の bl-mn-keypop と揃える */
const POP_MS = 1000;

/**
 * 押したキーで起きたこと。地図にぽわんと出て消える。
 * - `move`：カーソルを送った（dx, dy の向きの矢印）
 * - `in`：中へ入った（画面の奥へ向かう ⊗）
 * - `out`：手前へ戻った（画面の手前へ向かう ⊙）
 */
export type KeyPop = { seq: number; kind: 'move' | 'in' | 'out'; key: string; dx: number; dy: number };

/** 焦点が目標へ寄る速さ（1 コマあたり）。小さいほど、ゆっくり大きく回る */
const GLIDE = 0.14;

/**
 * 地図：いま開いている 8 分木をまるごと、魚眼で見る。
 *
 * ★ 動くのは**焦点だけ**。木は木のまま（点も数字も、決まった場所に貼り付かない）。視点を送ると、焦点が木の上を
 *   今いる泡へ滑っていき、魚眼がそれに付いて回る ── どこからどこへ動いたかが、木の流れで分かる。
 * 位置は domain（`starTree` と `starView`）が決める。ここは焦点を滑らせて描き、点を押されたら視点を送るだけ。
 * 枠も地も持たない（海の上に直に描く）。
 */
export const MandaraStarMap: FC<{
  mandara: Mandara;
  viewpoint: Viewpoint;
  nameOf: (id: string) => string;
  onViewpoint: (v: Viewpoint) => void;
  /** 膜が開いている間は薄くする（中身を使っている最中） */
  quiet?: boolean;
  /** 最後に押したキーで起きたこと（seq が変わるたびに 1 つ出す） */
  keyPop?: KeyPop | null;
  /**
   * 立体で見る：同じ木を、段ごとに奥へ下げて斜めから見下ろす（根がいちばん上の、吊った木）。
   * 視点を送ると、焦点が今いる枝へ寄っていく（クローズアップ）。木の置き方・焦点の滑り方は平らな地図と同じ
   */
  solid?: boolean;
}> = ({ mandara, viewpoint, nameOf, onViewpoint, quiet = false, keyPop = null, solid = false }) => {
  // キーの印：出たものを POP_MS のあいだ残す（続けて押せば重なって出る）
  const [pops, setPops] = useState<KeyPop[]>([]);
  const popTimers = useRef(new Set<number>());
  useEffect(() => {
    if (!keyPop) return;
    setPops((ps) => [...ps, keyPop]);
    // 次のキーで取り消さない（印ごとに自分の時間で消える）
    const t = window.setTimeout(() => {
      popTimers.current.delete(t);
      setPops((ps) => ps.filter((p) => p.seq !== keyPop.seq));
    }, POP_MS);
    popTimers.current.add(t);
  }, [keyPop]);
  useEffect(() => () => { for (const t of popTimers.current) window.clearTimeout(t); }, []);

  const tree = useMemo(() => starTree(mandara), [mandara]);
  const hereId = tree.has(viewpoint.currentId) ? viewpoint.currentId : mandara.rootId;
  const goal = useMemo(() => (solid ? starFocus3dOf(tree, hereId) : starFocusOf(tree, hereId)), [tree, hereId, solid]);

  // 焦点：目標（今いる泡）へ滑っていく。枝の長さは比で寄せる（深い所へ潜るときも、同じ速さに見える）
  const focus = useRef<StarFocus>(goal);
  const [, redraw] = useState(0);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const f = focus.current;
      const dx = goal.x - f.x, dy = goal.y - f.y, dz = (goal.z ?? 0) - (f.z ?? 0), dr = Math.log(goal.reach / f.reach);
      // 止まる目安は、いまの見え方での px
      if ((Math.hypot(dx, dy, dz) / f.reach) * REACH < 0.3 && Math.abs(dr) < 0.004) { focus.current = goal; redraw((c) => c + 1); return; }
      focus.current = { x: f.x + dx * GLIDE, y: f.y + dy * GLIDE, z: (f.z ?? 0) + dz * GLIDE, reach: f.reach * Math.exp(dr * GLIDE) };
      redraw((c) => c + 1);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [goal]);

  const f = focus.current;
  // 立体：点は自分の段（親の段）に居る。奥の段から先に描く
  const view = solid
    ? [...tree.values()].sort((a, b) => b.z - a.z).map((n) => {
      const q = starLook(f, n.x, n.y, n.z);
      return { id: n.id, x: q.x, y: q.y, size: Math.min(1, n.reach / f.reach) * q.k, parentId: n.parentId, front: n.front };
    })
    : starView(tree, f);
  const at = new Map(view.map((n) => [n.id, n]));
  /** 立体：その泡の真下、子が並ぶ段の中心（幹の先。枝はここから出る） */
  const hub = (id: string) => { const n = tree.get(id); return n ? starLook(f, n.x, n.y, starFloorOf(n)) : null; };
  const path = (l: { x: number; y: number }[]) => `M${l.map((q) => `${px(q.x).toFixed(1)} ${px(q.y).toFixed(1)}`).join('L')}`;
  const px = (v: number) => v * REACH;
  const radius = (size: number) => Math.max(1.8, Math.min(13, 13 * size ** 0.6));
  /** カーソルの載っている子（今いる泡の 9 マスか、見ている物の 9 マス） */
  const pointed = viewpoint.cursor === 5 ? null
    : mandara.at(hereId, viewpoint.cursor, viewpoint.isAroundObject ? viewpoint.center : null)?.id ?? null;
  /** 名札：今いる泡の名前と同じ書き出しは落とす（「2026年8月の制約」→「制約」） */
  const here = nameOf(hereId);
  const label = (id: string) => {
    const name = nameOf(id);
    let i = 0;
    while (i < name.length && i < here.length && name[i] === here[i]) i++;
    const rest = i >= 3 && i < name.length ? name.slice(i) : name;
    return rest.length > 6 ? `${rest.slice(0, 5)}…` : rest;
  };
  const half = SIZE / 2;
  /**
   * 背景の 9 マス：今いる泡・その先祖・子を持つ泡のぶんを、うっすら重ねる。魚眼で見るので、遠い 9 マスは縁で丸く潰れる。
   * 子の 9 マスは親の 1 マスに収まる ── マスの縮み方で、入れ子の深さが分かる
   */
  const lineage = new Set<string>();
  for (let n: string | null = hereId; n; n = tree.get(n)?.parentId ?? null) lineage.add(n);
  const grids = view.filter((n) => lineage.has(n.id) || mandara.childrenOf(n.id).length > 0);
  return (
    <svg className={`bl-mn-star${quiet ? ' quiet' : ''}`} width={SIZE} height={SIZE} viewBox={`${-half} ${-half} ${SIZE} ${SIZE}`}>
      {/* 魚眼の縁までの、うすい地（下の中身と線が混ざらないように。縁へ向かって消える） */}
      <defs>
        <radialGradient id="bl-mn-star-lens">
          <stop offset="0.72" className="lens-in" /><stop offset="1" className="lens-out" />
        </radialGradient>
      </defs>
      <circle className="lens" r={STAR.rim * REACH + 12} fill="url(#bl-mn-star-lens)" />
      {!solid && grids.map((n) => (
        <path key={`g${n.id}`} className={`grid${n.id === hereId ? ' here' : ''}`}
          d={starGrid(tree, focus.current, n.id).map(path).join('')} />
      ))}
      {solid && grids.map((n) => {
        // 段：9 マスの面（外枠を板として塗り、マスの線を重ねる）と、泡から段へ下りる幹
        const lines = starFloorGrid(tree, f, n.id), h = hub(n.id), t = tree.get(n.id);
        const edge = [...lines[0], ...lines[7], ...[...lines[6]].reverse(), ...[...lines[1]].reverse()];
        return (
          <g key={`g${n.id}`} className={`floor${n.id === hereId ? ' here' : ''}`}>
            {/* 親のマスと、この段をつなぐ枝：マスの 4 隅から段の 4 隅へ（子の 9 マスは、親の 1 マスがそのまま下りたもの） */}
            {t && t.parentId && [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([cx, cy]) => {
              const x = t.x + cx * 1.5 * t.reach, y = t.y + cy * 1.5 * t.reach;
              const up = starLook(f, x, y, t.z), down = starLook(f, x, y, starFloorOf(t));
              return <line key={`${cx}${cy}`} className="twig" x1={px(up.x)} y1={px(up.y)} x2={px(down.x)} y2={px(down.y)} />;
            })}
            <path className="slab" d={`${path(edge)}Z`} />
            <path className="grid" d={lines.map(path).join('')} />
            {h && <line className="stem" x1={px(n.x)} y1={px(n.y)} x2={px(h.x)} y2={px(h.y)} />}
          </g>
        );
      })}
      {view.map((n) => {
        const a = n.parentId ? (solid ? hub(n.parentId) : at.get(n.parentId)) : undefined;
        return a ? (
          <line key={`b${n.id}`} className={`branch${n.front ? ' front' : ''}`} x1={px(a.x)} y1={px(a.y)} x2={px(n.x)} y2={px(n.y)}
            strokeWidth={Math.max(0.7, Math.min(2.2, radius(n.size) * 0.28))} />
        ) : null;
      })}
      {view.map((n) => {
        const b = mandara.find(n.id);
        const r = radius(n.size), near = starHops(tree, hereId, n.id) === 1;
        const cls = `dot${n.id === hereId ? ' here' : ''}${n.id === pointed ? ' cur' : ''}${b && !b.hasSelf ? ' hollow' : ''}${n.front ? ' front' : ''}`;
        return (
          <g key={n.id} className={cls} onClick={() => onViewpoint(n.id === hereId ? viewpoint.into(n.id, true) : viewpoint.into(n.id))}>
            <title>{nameOf(n.id)}</title>
            <circle cx={px(n.x)} cy={px(n.y)} r={r} />
            {near && r > 5 && <text className="name" x={px(n.x)} y={px(n.y) + r + 8}>{label(n.id)}</text>}
          </g>
        );
      })}
      {/* キーの印は地図の 9 マスと同じ並び：真ん中が今いる泡。送ればその向きへ寄せて矢印、入る・戻るは真ん中に ⊗・⊙ */}
      {pops.map((p) => {
        const d = Math.hypot(p.dx, p.dy) || 1;
        const x = (p.dx / d) * REACH * 0.62, y = (p.dy / d) * REACH * 0.62;
        return (
          <g key={p.seq} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <g className={`keypop ${p.kind}`}>
              <circle className="disc" r={12} />
              {p.kind === 'move' && (
                <path className="sym" transform={`rotate(${(Math.atan2(p.dy, p.dx) * 180) / Math.PI})`} d="M-6 0H5M1-4.5L5.5 0 1 4.5" />
              )}
              {p.kind !== 'move' && <circle className="sym" r={7} />}
              {p.kind === 'in' && <path className="sym" d="M-4.9-4.9L4.9 4.9M4.9-4.9L-4.9 4.9" />}
              {p.kind === 'out' && <circle className="dotc" r={2.2} />}
              <text className="key" x={11} y={-11}>{p.key}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
};
