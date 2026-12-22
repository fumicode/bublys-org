'use client';

import { FC } from "react";
import styled, { keyframes } from "styled-components";
import type { HTMLAttributes, SVGProps } from "react";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { type AffinityRule, Staff } from "../domain/index.js";

type StaffAffinitySectionProps = {
  staff: Staff;
  rules: readonly AffinityRule[];
  staffOf: (staffId: string) => Staff | undefined;
  /** 単体ペアバブルの URL。渡すとペアをクリックで開ける */
  pairBubbleUrl?: (rule: AffinityRule) => string;
};

const REPULSE_COLOR = "#e53935";
const ROW_H = 26;
const ROW_GAP = 6;
const SVG_W = 56;

const repulseWave = keyframes`
  0% { r: 3; opacity: 0.5; }
  100% { r: 12; opacity: 0; }
`;

export const StaffAffinitySection: FC<StaffAffinitySectionProps> = ({
  staff,
  rules,
  staffOf,
  pairBubbleUrl,
}) => {
  if (rules.length === 0) return null;

  const n = rules.length;
  const svgH = Math.max(ROW_H, n * ROW_H + (n - 1) * ROW_GAP);
  const anchorCy = svgH / 2;

  return (
    <Wrapper>
      <div className="e-header">🧲 斥力</div>
      <div className="e-body">
        <div className="e-anchor">
          <span className="e-anchor-chip">{staff.name}</span>
        </div>

        <svg className="e-lines" width={SVG_W} height={svgH} viewBox={`0 0 ${SVG_W} ${svgH}`} aria-hidden>
          {rules.map((rule, i) => {
            const peerY = i * (ROW_H + ROW_GAP) + ROW_H / 2;
            return (
              <g key={rule.key}>
                <line
                  x1={0} y1={anchorCy} x2={SVG_W} y2={peerY}
                  stroke={REPULSE_COLOR} strokeWidth={1.2} strokeDasharray="4 3"
                />
                <WaveCircle cx={SVG_W / 2} cy={(anchorCy + peerY) / 2} style={{ animationDelay: `${i * 250}ms` }} />
              </g>
            );
          })}
        </svg>

        <ul className="e-peers">
          {rules.map((rule) => {
            const peerId = rule.peerOf(staff.id)!;
            const peer = staffOf(peerId);
            const peerName = peer?.name ?? peerId;
            return (
              <li key={rule.key} className="e-peer-chip" style={{ height: ROW_H }}>
                {peer ? (
                  <ObjectView object={peer} label={peerName} openingPosition="origin-side">
                    <span className="e-peer-name">{peerName}</span>
                  </ObjectView>
                ) : (
                  <span className="e-peer-name">{peerName}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </Wrapper>
  );
};

const WaveCircle = styled.circle.attrs<SVGProps<SVGCircleElement>>(
  () => ({
    fill: "none",
    stroke: REPULSE_COLOR,
    strokeWidth: 1,
    r: 3,
  })
)<SVGProps<SVGCircleElement>>`
  animation: ${repulseWave} 1.6s ease-out infinite;
`;

const Wrapper = styled.div<HTMLAttributes<HTMLDivElement>>`
  .e-header {
    font-size: 0.82em;
    font-weight: 700;
    color: ${REPULSE_COLOR};
    margin-bottom: 6px;
  }

  .e-body {
    display: flex;
    align-items: center;
    padding: 8px 10px;
    background: #ffebee;
    border-radius: 8px;
    border: 1px solid #ffcdd2;
  }

  .e-anchor {
    flex-shrink: 0;
  }
  .e-anchor-chip {
    display: inline-flex;
    align-items: center;
    height: ${ROW_H}px;
    padding: 0 8px;
    border-radius: 6px;
    font-weight: 700;
    white-space: nowrap;
    background: #fff;
    border: 2px solid ${REPULSE_COLOR};
    color: ${REPULSE_COLOR};
    font-size: 0.85em;
  }

  .e-lines {
    flex-shrink: 0;
  }

  .e-peers {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: ${ROW_GAP}px;
  }
  .e-peer-chip {
    display: flex;
    align-items: center;
    padding: 0 8px;
    border-radius: 6px;
    font-weight: 600;
    white-space: nowrap;
    background: #fff;
    border: 1px solid #ffcdd2;
    color: #c62828;
    font-size: 0.85em;
  }
`;
