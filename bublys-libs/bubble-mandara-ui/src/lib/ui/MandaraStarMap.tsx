import { type FC, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Mandara, type StarFocus, type Viewpoint, STAR, starFocusOf, starGrid, starHops, starTree, starView,
} from '@bublys-org/bubble-mandara';

/** 焦点の泡の枝の長さ（px）。地図の 1 辺は、魚眼の縁がちょうど入る大きさ */
const REACH = 50;
const SIZE = Math.ceil(2 * (STAR.rim * REACH + 16));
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
}> = ({ mandara, viewpoint, nameOf, onViewpoint, quiet = false }) => {
  const tree = useMemo(() => starTree(mandara), [mandara]);
  const hereId = tree.has(viewpoint.currentId) ? viewpoint.currentId : mandara.rootId;
  const goal = useMemo(() => starFocusOf(tree, hereId), [tree, hereId]);

  // 焦点：目標（今いる泡）へ滑っていく。枝の長さは比で寄せる（深い所へ潜るときも、同じ速さに見える）
  const focus = useRef<StarFocus>(goal);
  const [, redraw] = useState(0);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      const f = focus.current;
      const dx = goal.x - f.x, dy = goal.y - f.y, dr = Math.log(goal.reach / f.reach);
      // 止まる目安は、いまの見え方での px
      if ((Math.hypot(dx, dy) / f.reach) * REACH < 0.3 && Math.abs(dr) < 0.004) { focus.current = goal; redraw((c) => c + 1); return; }
      focus.current = { x: f.x + dx * GLIDE, y: f.y + dy * GLIDE, reach: f.reach * Math.exp(dr * GLIDE) };
      redraw((c) => c + 1);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [goal]);

  const view = starView(tree, focus.current);
  const at = new Map(view.map((n) => [n.id, n]));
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
      {grids.map((n) => (
        <path key={`g${n.id}`} className={`grid${n.id === hereId ? ' here' : ''}`}
          d={starGrid(tree, focus.current, n.id).map((l) => `M${l.map((q) => `${px(q.x).toFixed(1)} ${px(q.y).toFixed(1)}`).join('L')}`).join('')} />
      ))}
      {view.map((n) => {
        const a = n.parentId ? at.get(n.parentId) : undefined;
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
    </svg>
  );
};
