/**
 * AffinityLinesOverlay — ホバー中セルの相性ペアを責任者制約と同じスタイルで可視化する（#239）
 *
 * ホバー中のセルの人が相性違反を持つとき、その日のペアのセル右端から
 * ラベルノードへリボンを伸ばす。ノードには「🧲 斥力/引力 ⚠️/✅」を表示する。
 * ホバーしていないときは描かない（通常の corner 違反マークが出る）。
 * 色は緑で統一。
 */
import { FC, RefObject, useLayoutEffect, useMemo, useState } from "react";
import styled, { css, keyframes } from "styled-components";
import type { Keyframes } from "styled-components";
import type { SVGProps } from "react";

/** ホバー中セルの相性ペア1組分。ScheduleGridView が導出して渡す。 */
export type AffinityHoverPair = {
  staffIdA: string;
  staffIdB: string;
  kind: "repulsion" | "attraction";
  violated: boolean;
};

type Props = {
  gridRef: RefObject<HTMLDivElement | null>;
  dayKey: string;
  pairs: AffinityHoverPair[];
};

// ── 色 ──
const FG = "#2e7d32";
const BG = "#e8f5e9";

// ── 寸法 ──
const RIBBON_W = 10;
const RIBBON_W_STRONG = 14;
const NODE_GAP = 24;
const NODE_H = 22;
const NODE_MARGIN = 8;
const OP_HIGH = 0.6;
const OP_LOW = 0.1;
const SLOT_MS = 700;
const BOX_PAD = 10;

/** ノード幅: 🧲 + ラベル("斥力"/"引力") + アイコン(⚠️/✅) */
const affinityNodeWidth = (kindLabel: string): number =>
  18 + kindLabel.length * 13 + 22 + 8;

type Ribbon = {
  d: string;
  mode: "blink" | "solid";
  index: number;
  count: number;
};
type Node = {
  x: number;
  y: number;
  w: number;
  h: number;
  kindLabel: string;
  icon: string;
};
type Box = { x: number; y: number; w: number; h: number };
type Geom = { w: number; h: number; ribbons: Ribbon[]; nodes: Node[]; box: Box };

/** セル右端→ノードへのリボン（責任者制約と同じベジェ曲線）。 */
function ribbonPath(
  sx: number,
  sy: number,
  nx: number,
  ny: number,
  width: number
): string {
  const half = width / 2;
  const c1x = sx + (nx - sx) * 0.45;
  const c2x = nx - (nx - sx) * 0.25;
  return (
    `M ${sx} ${sy - half} ` +
    `C ${c1x} ${sy - half}, ${c2x} ${ny - half}, ${nx} ${ny - half} ` +
    `L ${nx} ${ny + half} ` +
    `C ${c2x} ${ny + half}, ${c1x} ${sy + half}, ${sx} ${sy + half} Z`
  );
}

/** 巡回点灯（2人のリボンが交互に光る）。 */
function blinkKeyframes(count: number) {
  const onPct = count > 0 ? 100 / count : 100;
  return keyframes`
    0% { opacity: ${OP_LOW}; }
    ${(onPct * 0.15).toFixed(2)}% { opacity: ${OP_HIGH}; }
    ${(onPct * 0.85).toFixed(2)}% { opacity: ${OP_HIGH}; }
    ${onPct.toFixed(2)}% { opacity: ${OP_LOW}; }
    100% { opacity: ${OP_LOW}; }
  `;
}

export const AffinityLinesOverlay: FC<Props> = ({ gridRef, dayKey, pairs }) => {
  const [geom, setGeom] = useState<Geom | null>(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid || pairs.length === 0) {
      setGeom(null);
      return;
    }

    const edgeOf = (staffId: string) => {
      const el = grid.querySelector<HTMLElement>(
        `[data-cell-key="${staffId}:${dayKey}"]`
      );
      if (!el) return null;
      return {
        rx: el.offsetLeft + el.offsetWidth,
        cy: el.offsetTop + el.offsetHeight / 2,
      };
    };

    const ribbons: Ribbon[] = [];
    const nodes: Node[] = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const touch = (x1: number, y1: number, x2: number, y2: number) => {
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
    };

    let offset = 0;

    for (const pair of pairs) {
      const a = edgeOf(pair.staffIdA);
      const b = edgeOf(pair.staffIdB);
      if (!a || !b) continue;

      const colRight = Math.max(a.rx, b.rx);
      const ny = (a.cy + b.cy) / 2;
      const kindLabel = pair.kind === "repulsion" ? "斥力" : "引力";
      const w = affinityNodeWidth(kindLabel);
      const nx = colRight + NODE_GAP + offset;
      offset += w + NODE_MARGIN;

      const half = RIBBON_W_STRONG / 2;
      touch(a.rx, a.cy - half, a.rx, a.cy + half);
      touch(b.rx, b.cy - half, b.rx, b.cy + half);
      touch(nx, ny - NODE_H / 2, nx + w, ny + NODE_H / 2);

      if (pair.violated) {
        // 違反 → 交互点滅
        ribbons.push({
          d: ribbonPath(a.rx, a.cy, nx, ny, RIBBON_W),
          mode: "blink", index: 0, count: 2,
        });
        ribbons.push({
          d: ribbonPath(b.rx, b.cy, nx, ny, RIBBON_W),
          mode: "blink", index: 1, count: 2,
        });
      } else {
        // 充足 → 静的に濃く
        ribbons.push({
          d: ribbonPath(a.rx, a.cy, nx, ny, RIBBON_W),
          mode: "solid", index: 0, count: 0,
        });
        ribbons.push({
          d: ribbonPath(b.rx, b.cy, nx, ny, RIBBON_W),
          mode: "solid", index: 0, count: 0,
        });
      }

      nodes.push({
        x: nx,
        y: ny - NODE_H / 2,
        w,
        h: NODE_H,
        kindLabel,
        icon: pair.violated ? "⚠️" : "✅",
      });
    }

    if (ribbons.length === 0 || !Number.isFinite(minX)) {
      setGeom(null);
      return;
    }

    setGeom({
      w: grid.scrollWidth,
      h: grid.scrollHeight,
      ribbons,
      nodes,
      box: {
        x: minX,
        y: Math.max(0, minY - BOX_PAD),
        w: maxX - minX + BOX_PAD,
        h: maxY - minY + BOX_PAD * 2,
      },
    });
  }, [gridRef, dayKey, pairs]);

  const blinkKfByCount = useMemo(() => {
    const map = new Map<number, Keyframes>();
    for (const r of geom?.ribbons ?? []) {
      if (r.mode === "blink" && !map.has(r.count)) {
        map.set(r.count, blinkKeyframes(r.count));
      }
    }
    return map;
  }, [geom]);

  if (!geom) return null;

  return (
    <>
      <div
        className="e-affinity-blur"
        style={{
          position: "absolute",
          left: geom.box.x,
          top: geom.box.y,
          width: geom.box.w,
          height: geom.box.h,
          pointerEvents: "none",
          zIndex: 3,
          borderRadius: "0 10px 10px 0",
          backdropFilter: "blur(1.5px)",
          WebkitBackdropFilter: "blur(1.5px)",
          background: "rgba(255, 255, 255, 0.18)",
        }}
        aria-hidden
      />
      <svg
        className="e-affinity-overlay"
        width={geom.w}
        height={geom.h}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          pointerEvents: "none",
          overflow: "visible",
          zIndex: 4,
        }}
        aria-hidden
      >
        {geom.ribbons.map((r, i) =>
          r.mode === "blink" ? (
            <BlinkRibbon
              key={`r${i}`}
              d={r.d}
              fill={FG}
              $anim={blinkKfByCount.get(r.count) as Keyframes}
              $dur={Math.max(1, r.count) * SLOT_MS}
              $delay={r.index * SLOT_MS}
            />
          ) : (
            <path key={`r${i}`} d={r.d} fill={FG} opacity={OP_HIGH} />
          )
        )}
        {geom.nodes.map((n, i) => {
          const cy = n.y + n.h / 2;
          return (
            <g key={`n${i}`}>
              <rect
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                rx={n.h / 2}
                fill={BG}
                fillOpacity={0.7}
                stroke={FG}
                strokeOpacity={0.5}
              />
              <text
                x={n.x + 8}
                y={cy}
                dominantBaseline="central"
                fontSize={11}
                fontWeight={700}
                fill={FG}
              >
                🧲
                <tspan dx={2} fontSize={11} fontWeight={600}>
                  {n.kindLabel}
                </tspan>
                <tspan dx={4} fontSize={12}>
                  {n.icon}
                </tspan>
              </text>
            </g>
          );
        })}
      </svg>
    </>
  );
};

const BlinkRibbon = styled.path<
  SVGProps<SVGPathElement> & { $anim: Keyframes; $dur: number; $delay: number }
>`
  ${({ $anim, $dur, $delay }) => css`
    opacity: ${OP_LOW};
    animation: ${$anim} ${$dur}ms linear ${$delay}ms infinite;
  `}
`;
