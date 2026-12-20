/**
 * AffinityLinesOverlay — ホバー中セルの相性ペアを波の斥力アニメーションで可視化する（#239）
 *
 * 違反しているペア: 各セルから同心円の波が外側に伝搬し、いかにも離れたそうなエフェクト。
 * 満たされているペア: 破線で繋ぎ、✅ラベルを添える（静的）。
 */
import { FC, RefObject, useLayoutEffect, useState } from "react";
import styled, { css, keyframes } from "styled-components";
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
const WAVE_COLOR = "#e53935";
const SATISFIED_COLOR = "#2e7d32";
const LABEL_BG = "#ffebee";
const LABEL_FG = "#c62828";
const SATISFIED_LABEL_BG = "#e8f5e9";

// ── 波パラメータ ──
const WAVE_COUNT = 3;
const WAVE_DURATION_MS = 2400;
const WAVE_MAX_R = 40;
const WAVE_STROKE = 2;

// ── ラベル ──
const NODE_H = 22;
const NODE_GAP = 16;

type CellPos = { cx: number; cy: number; rx: number };

type PairGeom = {
  a: CellPos;
  b: CellPos;
  violated: boolean;
  labelX: number;
  labelY: number;
};

type Geom = {
  w: number;
  h: number;
  pairs: PairGeom[];
};

export const AffinityLinesOverlay: FC<Props> = ({ gridRef, dayKey, pairs }) => {
  const [geom, setGeom] = useState<Geom | null>(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid || pairs.length === 0) {
      setGeom(null);
      return;
    }

    const posOf = (staffId: string): CellPos | null => {
      const el = grid.querySelector<HTMLElement>(
        `[data-cell-key="${staffId}:${dayKey}"]`
      );
      if (!el) return null;
      return {
        cx: el.offsetLeft + el.offsetWidth / 2,
        cy: el.offsetTop + el.offsetHeight / 2,
        rx: el.offsetLeft + el.offsetWidth,
      };
    };

    const pairGeoms: PairGeom[] = [];

    for (const pair of pairs) {
      const a = posOf(pair.staffIdA);
      const b = posOf(pair.staffIdB);
      if (!a || !b) continue;

      const colRight = Math.max(a.rx, b.rx);
      const labelX = colRight + NODE_GAP;
      const labelY = (a.cy + b.cy) / 2;

      pairGeoms.push({
        a,
        b,
        violated: pair.violated,
        labelX,
        labelY,
      });
    }

    if (pairGeoms.length === 0) {
      setGeom(null);
      return;
    }

    setGeom({
      w: grid.scrollWidth,
      h: grid.scrollHeight,
      pairs: pairGeoms,
    });
  }, [gridRef, dayKey, pairs]);

  if (!geom) return null;

  return (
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
      {geom.pairs.map((p, pi) =>
        p.violated ? (
          <ViolatedPair key={pi} pair={p} index={pi} />
        ) : (
          <SatisfiedPair key={pi} pair={p} />
        )
      )}
    </svg>
  );
};

// ── 違反ペア: 波の斥力アニメーション ──

const ViolatedPair: FC<{ pair: PairGeom; index: number }> = ({
  pair,
  index,
}) => {
  const { a, b, labelX, labelY } = pair;
  const midX = (a.cx + b.cx) / 2;
  const midY = (a.cy + b.cy) / 2;

  return (
    <g>
      {/* 2人のセルの間を結ぶ線（テンション表現） */}
      <TensionLine
        x1={a.cx}
        y1={a.cy}
        x2={b.cx}
        y2={b.cy}
        stroke={WAVE_COLOR}
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />

      {/* Aから放射する波 */}
      {Array.from({ length: WAVE_COUNT }, (_, i) => (
        <WaveRing
          key={`a${i}`}
          cx={a.cx}
          cy={a.cy}
          r={4}
          fill="none"
          stroke={WAVE_COLOR}
          strokeWidth={WAVE_STROKE}
          $delay={(i * WAVE_DURATION_MS) / WAVE_COUNT}
        />
      ))}

      {/* Bから放射する波 */}
      {Array.from({ length: WAVE_COUNT }, (_, i) => (
        <WaveRing
          key={`b${i}`}
          cx={b.cx}
          cy={b.cy}
          r={4}
          fill="none"
          stroke={WAVE_COLOR}
          strokeWidth={WAVE_STROKE}
          $delay={(i * WAVE_DURATION_MS) / WAVE_COUNT}
        />
      ))}

      {/* 中間の衝突マーク */}
      <WaveBurst cx={midX} cy={midY} r={3} fill={WAVE_COLOR} />

      {/* ラベル */}
      <rect
        x={labelX}
        y={labelY - NODE_H / 2}
        width={68}
        height={NODE_H}
        rx={NODE_H / 2}
        fill={LABEL_BG}
        fillOpacity={0.85}
        stroke={LABEL_FG}
        strokeOpacity={0.5}
      />
      <text
        x={labelX + 10}
        y={labelY}
        dominantBaseline="central"
        fontSize={11}
        fontWeight={700}
        fill={LABEL_FG}
      >
        ⚠️
        <tspan dx={2} fontSize={11} fontWeight={600}>
          斥力
        </tspan>
      </text>
    </g>
  );
};

// ── 充足ペア: 静的な破線 + ✅ ──

const SatisfiedPair: FC<{ pair: PairGeom }> = ({ pair }) => {
  const { a, b, labelX, labelY } = pair;

  return (
    <g>
      <line
        x1={a.cx}
        y1={a.cy}
        x2={b.cx}
        y2={b.cy}
        stroke={SATISFIED_COLOR}
        strokeWidth={1}
        strokeDasharray="4 4"
        opacity={0.4}
      />
      <rect
        x={labelX}
        y={labelY - NODE_H / 2}
        width={68}
        height={NODE_H}
        rx={NODE_H / 2}
        fill={SATISFIED_LABEL_BG}
        fillOpacity={0.7}
        stroke={SATISFIED_COLOR}
        strokeOpacity={0.5}
      />
      <text
        x={labelX + 10}
        y={labelY}
        dominantBaseline="central"
        fontSize={11}
        fontWeight={700}
        fill={SATISFIED_COLOR}
      >
        ✅
        <tspan dx={2} fontSize={11} fontWeight={600}>
          斥力
        </tspan>
      </text>
    </g>
  );
};

// ── styled 波リング: 内側から外側に広がり、フェードアウト ──

const waveExpand = keyframes`
  0% {
    r: 4;
    opacity: 0.7;
    stroke-width: ${WAVE_STROKE}px;
  }
  100% {
    r: ${WAVE_MAX_R};
    opacity: 0;
    stroke-width: 0.5px;
  }
`;

const WaveRing = styled.circle<
  SVGProps<SVGCircleElement> & { $delay: number }
>`
  ${({ $delay }) => css`
    animation: ${waveExpand} ${WAVE_DURATION_MS}ms ease-out ${$delay}ms infinite;
  `}
`;

// ── テンション線: 微妙に振動 ──

const tensionVibrate = keyframes`
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.6; }
`;

const TensionLine = styled.line<SVGProps<SVGLineElement>>`
  animation: ${tensionVibrate} 1200ms ease-in-out infinite;
`;

// ── 衝突点: 中央で脈動 ──

const burstPulse = keyframes`
  0%, 100% { r: 3; opacity: 0.6; }
  50% { r: 5; opacity: 0.9; }
`;

const WaveBurst = styled.circle<SVGProps<SVGCircleElement>>`
  animation: ${burstPulse} 800ms ease-in-out infinite;
`;
