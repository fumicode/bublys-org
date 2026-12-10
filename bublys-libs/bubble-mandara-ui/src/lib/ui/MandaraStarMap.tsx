import { type FC, useMemo } from 'react';
import { type Cell, type Mandara, type Viewpoint, OUTER_CELLS, directionOfDigit, starMap } from '@bublys-org/bubble-mandara';

/** 地図の 1 辺（px）と、今いる泡の枝の長さ（px） */
const SIZE = 204, REACH = 50;

/**
 * 地図：いま開いている 8 分木を星の形で描く。今いる泡が中心で、8 本の枝がそのままテンキーの 8 つの数字。
 * 位置は domain の `starMap` が決める ── ここは描いて、押されたら視点を送るだけ。
 */
export const MandaraStarMap: FC<{
  mandara: Mandara;
  viewpoint: Viewpoint;
  nameOf: (id: string) => string;
  onViewpoint: (v: Viewpoint) => void;
}> = ({ mandara, viewpoint, nameOf, onViewpoint }) => {
  const map = useMemo(
    () => starMap(mandara, viewpoint.currentId, viewpoint.isAroundObject ? viewpoint.center : null),
    [mandara, viewpoint.currentId, viewpoint.isAroundObject, viewpoint.center],
  );
  const at = new Map(map.nodes.map((n) => [n.id, n]));
  const px = (v: number) => v * REACH;
  const taken = new Set(map.nodes.filter((n) => n.key).map((n) => n.key));
  /** テンキーと同じ：カーソルのマスをもう 1 度押すと入る。ほかのマスならカーソルを送る */
  const press = (c: Cell) => onViewpoint(c === viewpoint.cursor ? viewpoint.enter(mandara) : viewpoint.pointAt(c));
  const short = (s: string) => (s.length > 6 ? `${s.slice(0, 5)}…` : s);
  const half = SIZE / 2;
  return (
    <svg className="bl-mn-star" width={SIZE} height={SIZE} viewBox={`${-half} ${-half} ${SIZE} ${SIZE}`}>
      {map.branches.map((b) => {
        const f = at.get(b.from), t = at.get(b.to);
        return f && t ? <line key={`${b.from}>${b.to}`} className="branch" x1={px(f.x)} y1={px(f.y)} x2={px(t.x)} y2={px(t.y)} /> : null;
      })}
      {/* 空いている方角：短い枝と数字だけ（そこへカーソルを送れる） */}
      {OUTER_CELLS.filter((c) => !taken.has(c)).map((c) => {
        const d = directionOfDigit(c);
        return (
          <g key={`empty${c}`} className={`key empty${c === viewpoint.cursor ? ' cur' : ''}`} onClick={() => press(c)}>
            <line className="stub" x1={px(d.dx * 0.3)} y1={px(d.dy * 0.3)} x2={px(d.dx * 0.62)} y2={px(d.dy * 0.62)} />
            <circle cx={px(d.dx)} cy={px(d.dy)} r={10} />
            <text x={px(d.dx)} y={px(d.dy)}>{c}</text>
          </g>
        );
      })}
      {map.nodes.map((n) => {
        const b = mandara.get(n.id);
        const x = px(n.x), y = px(n.y);
        if (n.distance === 0) {
          return (
            <g key={n.id} className={`key here${viewpoint.cursor === 5 ? ' cur' : ''}`} onClick={() => press(5)}>
              <title>{nameOf(n.id)}</title>
              <circle cx={0} cy={0} r={13} />
              <text x={0} y={0}>5</text>
            </g>
          );
        }
        if (n.key) {
          const key = n.key;
          return (
            <g key={n.id} className={`key${key === viewpoint.cursor ? ' cur' : ''}${b.hasSelf ? '' : ' hollow'}`} onClick={() => press(key)}>
              <title>{nameOf(n.id)}</title>
              <circle cx={x} cy={y} r={11} />
              <text x={x} y={y}>{key}</text>
              <text className="name" x={x} y={y + 19}>{short(nameOf(n.id))}</text>
            </g>
          );
        }
        // そのほかの点（孫・親・兄弟）：押すと、そこへ行く
        const r = Math.max(2, Math.min(8, n.reach * REACH * 0.22));
        return (
          <g key={n.id} className={`dot${b.hasSelf ? '' : ' hollow'}`} onClick={() => onViewpoint(viewpoint.into(n.id))}>
            <title>{nameOf(n.id)}</title>
            <circle cx={x} cy={y} r={r} />
          </g>
        );
      })}
    </svg>
  );
};
