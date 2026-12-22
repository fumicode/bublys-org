'use client';

import { FC } from "react";
import styled, { keyframes } from "styled-components";
import type { HTMLAttributes, SVGProps } from "react";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { type AffinityRule, Staff } from "../domain/index.js";

type AffinityRuleSingleViewProps = {
  rule: AffinityRule;
  staffA: Staff | undefined;
  staffB: Staff | undefined;
};

const REPULSE_COLOR = "#e53935";

const repulseWave = keyframes`
  0% { r: 4; opacity: 0.6; }
  100% { r: 18; opacity: 0; }
`;

export const AffinityRuleSingleView: FC<AffinityRuleSingleViewProps> = ({
  rule,
  staffA,
  staffB,
}) => {
  const nameA = staffA?.name ?? rule.staffIdA;
  const nameB = staffB?.name ?? rule.staffIdB;

  return (
    <Wrapper>
      <div className="e-label">🧲 斥力ペア</div>
      <div className="e-pair">
        <div className="e-person">
          {staffA ? (
            <ObjectView object={staffA} label={nameA} openingPosition="origin-side">
              <span className="e-name">{nameA}</span>
            </ObjectView>
          ) : (
            <span className="e-name">{nameA}</span>
          )}
        </div>

        <svg className="e-arrow" width={80} height={40} viewBox="0 0 80 40" aria-hidden>
          <line x1={4} y1={20} x2={76} y2={20} stroke={REPULSE_COLOR} strokeWidth={1.5} strokeDasharray="5 3" />
          <RepulseWaveCircle cx={40} cy={20} />
          <path d="M30 20 l-6 -4 M30 20 l-6 4" fill="none" stroke={REPULSE_COLOR} strokeWidth={1.5} strokeLinecap="round" />
          <path d="M50 20 l6 -4 M50 20 l6 4" fill="none" stroke={REPULSE_COLOR} strokeWidth={1.5} strokeLinecap="round" />
        </svg>

        <div className="e-person">
          {staffB ? (
            <ObjectView object={staffB} label={nameB} openingPosition="origin-side">
              <span className="e-name">{nameB}</span>
            </ObjectView>
          ) : (
            <span className="e-name">{nameB}</span>
          )}
        </div>
      </div>

      <div className="e-desc">同じ日の同じ勤務帯に入れない</div>
      {rule.reason && <div className="e-reason">{rule.reason}</div>}
    </Wrapper>
  );
};

const RepulseWaveCircle = styled.circle.attrs<SVGProps<SVGCircleElement>>(
  () => ({
    fill: "none",
    stroke: REPULSE_COLOR,
    strokeWidth: 1,
    r: 4,
  })
)<SVGProps<SVGCircleElement>>`
  animation: ${repulseWave} 1.6s ease-out infinite;
`;

const Wrapper = styled.div<HTMLAttributes<HTMLDivElement>>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 20px 16px;

  .e-label {
    font-size: 0.82em;
    font-weight: 700;
    color: ${REPULSE_COLOR};
    padding: 2px 10px;
    border-radius: 4px;
    background: #ffebee;
    border: 1px solid #ffcdd2;
  }

  .e-pair {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .e-person {
    display: inline-flex;
    align-items: center;
    padding: 4px 12px;
    border-radius: 8px;
    background: #fff;
    border: 2px solid ${REPULSE_COLOR};
    font-weight: 700;
    color: ${REPULSE_COLOR};
    white-space: nowrap;
  }

  .e-arrow {
    flex-shrink: 0;
  }

  .e-desc {
    font-size: 0.82em;
    color: #78909c;
  }

  .e-reason {
    font-size: 0.8em;
    color: #546e7a;
    padding: 4px 10px;
    background: #f5f5f5;
    border-radius: 4px;
  }
`;
