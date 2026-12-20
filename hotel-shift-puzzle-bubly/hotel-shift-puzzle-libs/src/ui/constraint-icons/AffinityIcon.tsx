'use client';

/**
 * AffinityIcon — 相性制約の動的アイコン（ペア数を表示）。
 *
 * 2人が反発する波のモチーフ。ペア数が0なら何も描かない（バーに出さない）。
 */
import type { FC } from "react";
import { ICON_SIZE } from "./common.js";

type Props = {
  pairCount: number;
  size?: number;
};

export const AffinityIcon: FC<Props> = ({ pairCount, size = ICON_SIZE }) => {
  return (
    <svg
      className="e-icon-svg"
      width={size}
      height={size}
      viewBox="0 0 80 80"
    >
      {/* 左の人 */}
      <circle cx={24} cy={36} r={8} fill="#e53935" fillOpacity={0.15} stroke="#e53935" strokeWidth={1.5} />
      <circle cx={24} cy={36} r={14} fill="none" stroke="#e53935" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.5} />
      <circle cx={24} cy={36} r={20} fill="none" stroke="#e53935" strokeWidth={0.5} strokeDasharray="2 4" opacity={0.3} />

      {/* 右の人 */}
      <circle cx={56} cy={36} r={8} fill="#e53935" fillOpacity={0.15} stroke="#e53935" strokeWidth={1.5} />
      <circle cx={56} cy={36} r={14} fill="none" stroke="#e53935" strokeWidth={0.8} strokeDasharray="3 3" opacity={0.5} />
      <circle cx={56} cy={36} r={20} fill="none" stroke="#e53935" strokeWidth={0.5} strokeDasharray="2 4" opacity={0.3} />

      {/* 反発の矢印（←→） */}
      <line x1={33} y1={36} x2={47} y2={36} stroke="#c62828" strokeWidth={1.5} strokeDasharray="4 3" />
      <polyline points="34,33 31,36 34,39" fill="none" stroke="#c62828" strokeWidth={1.5} />
      <polyline points="46,33 49,36 46,39" fill="none" stroke="#c62828" strokeWidth={1.5} />

      {/* ペア数 */}
      <text
        x={40}
        y={68}
        fontSize={13}
        fontWeight={700}
        fill="#c62828"
        textAnchor="middle"
      >
        {pairCount}組
      </text>
    </svg>
  );
};
