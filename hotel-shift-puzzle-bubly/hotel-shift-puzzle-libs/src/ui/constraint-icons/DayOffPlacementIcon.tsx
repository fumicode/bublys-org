'use client';

/**
 * DayOffPlacementIcon — 「休みの配置チェック」（per-person・on/off）の動的アイコン。
 *
 * 既定の休みの形（style）に合わせて、その形のパターンだけを色付きで強調する。
 * - spread（分散型）: 離れた休みのパターンを強調
 * - clustered（連休型）: 隣り合った休みのパターンを強調
 * 無効（off）なら全体を淡色にする。
 */
import { FC } from "react";
import { ICON_SIZE } from "./common.js";

type Props = {
  on: boolean;
  /** 既定の休みの形。"spread" or "clustered" */
  style?: "spread" | "clustered";
  size?: number;
};

const DAYS_SPREAD = [false, true, false, false, true, false, false];
const DAYS_CLUSTERED = [false, false, false, false, true, true, false];

export const DayOffPlacementIcon: FC<Props> = ({ on, style = "spread", size = ICON_SIZE }) => {
  const isSpread = style === "spread";

  const activeOffBg = "#c8e6c9";
  const activeOffStroke = "#43a047";
  const activeWorkBg = "#fff";
  const activeWorkStroke = "#cfd8dc";
  const dimOffBg = "#f0f0f0";
  const dimOffStroke = "#ccc";
  const dimWorkBg = "#f9f9f9";
  const dimWorkStroke = "#e8e8e8";
  const offBg = "#e0e0e0";
  const offStroke = "#bdbdbd";
  const offWorkBg = "#f5f5f5";
  const offWorkStroke = "#e0e0e0";
  const textColor = on ? "#455a64" : "#bdbdbd";

  const renderStrip = (days: boolean[], y: number, active: boolean) =>
    days.map((off, i) => {
      const bg = !on
        ? (off ? offBg : offWorkBg)
        : active
          ? (off ? activeOffBg : activeWorkBg)
          : (off ? dimOffBg : dimWorkBg);
      const stroke = !on
        ? (off ? offStroke : offWorkStroke)
        : active
          ? (off ? activeOffStroke : activeWorkStroke)
          : (off ? dimOffStroke : dimWorkStroke);
      return (
        <rect
          key={i}
          x={8 + i * 10}
          y={y}
          width={8}
          height={14}
          rx={2}
          fill={bg}
          stroke={stroke}
          strokeWidth={1}
        />
      );
    });

  return (
    <svg className="e-icon-svg" width={size} height={size} viewBox="0 0 80 80" aria-hidden>
      {renderStrip(DAYS_SPREAD, 14, on && isSpread)}
      {renderStrip(DAYS_CLUSTERED, 36, on && !isSpread)}
      <text x={40} y={68} fontSize={12} fontWeight={700} fill={textColor} textAnchor="middle">
        {on ? (isSpread ? "分散" : "連休") : "off"}
      </text>
    </svg>
  );
};
