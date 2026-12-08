'use client';

/**
 * ShiftPairingIcon — 「準夜の翌日は深夜」（人ごと＝横）の動的アイコン。
 *
 * ペアの from→to を矢印でつないで描く。ペアが複数あるときは代表1組を描き、
 * 残りは件数で示す。
 */
import { FC } from "react";
import type { IconColor } from "./common.js";
import type { ShiftPairEntry } from "@bublys-org/hospital-shiftonton-model";

type Props = {
  pairs: readonly ShiftPairEntry[];
  colorOf?: (shiftName: string) => IconColor;
  /**
   * 勤務帯名 → セルに描く文字（勤務表のセルと同じ記号）。省略時は名前の頭文字。
   * 色と同じく、引き方は使う側（ScheduleConstraintsBar）が渡す。
   */
  textOf?: (shiftName: string) => string;
};

const NEUTRAL: IconColor = { bg: "#eceff1", fg: "#607d8b" };
const LINK = "#1565c0";

const initial = (name: string) => name.slice(0, 1);

/** 18px のセルに収まる文字の大きさ（記号が2文字以上なら縮める） */
const fontSizeFor = (text: string) => (text.length <= 1 ? 12 : text.length === 2 ? 9 : 7);

export const ShiftPairingIcon: FC<Props> = ({
  pairs,
  colorOf = () => NEUTRAL,
  textOf = initial,
}) => {
  if (pairs.length === 0) return null;
  const first = pairs[0];
  const fromColor = colorOf(first.from);
  const toColor = colorOf(first.to);
  const fromText = textOf(first.from);
  const toText = textOf(first.to);

  const cellW = 18;
  const cellH = 22;
  const y = 18;
  const prevX = 6;
  const arrowX = prevX + cellW + 6;
  const nextX = arrowX + 14;

  return (
    <svg className="e-icon-svg" width={80} height={80} viewBox="0 0 80 80" aria-hidden>
      {/* from セル */}
      <rect
        x={prevX}
        y={y}
        width={cellW}
        height={cellH}
        rx={3}
        fill={fromColor.bg}
        stroke={fromColor.fg}
        strokeWidth={1.4}
      />
      <text
        x={prevX + cellW / 2}
        y={y + cellH / 2 + 4}
        fontSize={fontSizeFor(fromText)}
        fontWeight={700}
        fill={fromColor.fg}
        textAnchor="middle"
      >
        {fromText}
      </text>

      {/* 矢印（つなぎ） */}
      <line
        x1={arrowX - 2}
        y1={y + cellH / 2}
        x2={arrowX + 10}
        y2={y + cellH / 2}
        stroke={LINK}
        strokeWidth={2}
        markerEnd="url(#pairing-arrow)"
      />
      <defs>
        <marker
          id="pairing-arrow"
          viewBox="0 0 6 6"
          refX={5}
          refY={3}
          markerWidth={6}
          markerHeight={6}
          orient="auto"
        >
          <path d="M0,0 L6,3 L0,6 Z" fill={LINK} />
        </marker>
      </defs>

      {/* to セル */}
      <rect
        x={nextX}
        y={y}
        width={cellW}
        height={cellH}
        rx={3}
        fill={toColor.bg}
        stroke={toColor.fg}
        strokeWidth={1.4}
      />
      <text
        x={nextX + cellW / 2}
        y={y + cellH / 2 + 4}
        fontSize={fontSizeFor(toText)}
        fontWeight={700}
        fill={toColor.fg}
        textAnchor="middle"
      >
        {toText}
      </text>

      {/* ペア数の表示 */}
      <text x={40} y={60} fontSize={12} fontWeight={700} fill={LINK} textAnchor="middle">
        {pairs.length === 1 ? "1:1" : `${pairs.length}組`}
      </text>
    </svg>
  );
};
