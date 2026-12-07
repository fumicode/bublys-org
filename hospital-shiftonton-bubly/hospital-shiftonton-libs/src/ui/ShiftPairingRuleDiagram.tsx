'use client';

/**
 * ShiftPairingRuleDiagram — 必須シーケンス（準夜→深夜）のルールをビジュアル化する図。
 *
 * 「準夜の翌日は深夜」を、左に前日の勤務帯、右に翌日の勤務帯を並べ、
 * 1:1 の矢印で結んで見せる。
 *
 * ShiftIntervalRuleDiagram が「入れないもの」を赤で描くのに対し、
 * こちらは「必ずこの組」を矢印でつなぐ。入れない先は描かない（決まっているので）。
 */
import { FC } from "react";
import type { HTMLAttributes } from "react";
import styled from "styled-components";
import type { ShiftPairingRule, WorkShift } from "../domain/index.js";
import { ShiftSymbol } from "./ShiftSymbol.js";
import { shiftSymbolOf } from "./schedule-grid/shiftSymbol.js";

type ShiftPairingRuleDiagramProps = {
  rule: ShiftPairingRule;
  workShifts: WorkShift[];
};

const ROW_H = 36;
const ROW_GAP = 10;
const ARROW_W = 80;

const LINK = "#1565c0";
/** カードの中の記号の大きさ */
const SYMBOL_SIZE = 24;

export const ShiftPairingRuleDiagram: FC<ShiftPairingRuleDiagramProps> = ({
  rule,
  workShifts,
}) => {
  const pairs = rule.pairs;
  const n = pairs.length;
  const svgH = n * ROW_H + (n - 1) * ROW_GAP;
  const rowCenterY = (i: number) => i * (ROW_H + ROW_GAP) + ROW_H / 2;

  const findShift = (name: string) => workShifts.find((w) => w.name === name);

  return (
    <StyledDiagram>
      <div className="e-head">
        <span className="e-chip">{rule.label}</span>
      </div>

      <div className="e-body">
        {/* 前日 */}
        <div className="e-side">
          <span className="e-side-label">前日</span>
          <ul className="e-list" style={{ gap: ROW_GAP }}>
            {pairs.map((p) => {
              const shift = findShift(p.from);
              return (
                <li
                  key={p.from}
                  className="e-card"
                  style={{ borderColor: `${shiftSymbolOf(shift, p.from).fg}59` }}
                >
                  {/* 勤務表のセルと同じ記号。名前は横に添える */}
                  <ShiftSymbol of={shift} fallbackId={p.from.slice(0, 1)} size={SYMBOL_SIZE} />
                  <span className="e-card-label">{p.from}</span>
                  {shift && <span className="e-card-sub">{shift.startTimeLabel}</span>}
                </li>
              );
            })}
          </ul>
        </div>

        {/* 矢印 */}
        <div className="e-side">
          <span className="e-side-label" aria-hidden>&nbsp;</span>
          <svg
            className="e-arrows"
            width={ARROW_W}
            height={svgH}
            viewBox={`0 0 ${ARROW_W} ${svgH}`}
            aria-hidden
          >
            <defs>
              <marker
                id="pair-arrow"
                viewBox="0 0 8 8"
                refX={7}
                refY={4}
                markerWidth={8}
                markerHeight={8}
                orient="auto"
              >
                <path d="M0,0 L8,4 L0,8 Z" fill={LINK} />
              </marker>
            </defs>
            {pairs.map((_, i) => {
              const y = rowCenterY(i);
              return (
                <line
                  key={i}
                  x1={4}
                  y1={y}
                  x2={ARROW_W - 4}
                  y2={y}
                  stroke={LINK}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  markerEnd="url(#pair-arrow)"
                />
              );
            })}
          </svg>
        </div>

        {/* 翌日 */}
        <div className="e-side">
          <span className="e-side-label">翌日</span>
          <ul className="e-list" style={{ gap: ROW_GAP }}>
            {pairs.map((p) => {
              const shift = findShift(p.to);
              return (
                <li
                  key={p.to}
                  className="e-card"
                  style={{ borderColor: `${shiftSymbolOf(shift, p.to).fg}59` }}
                >
                  {/* 勤務表のセルと同じ記号。名前は横に添える */}
                  <ShiftSymbol of={shift} fallbackId={p.to.slice(0, 1)} size={SYMBOL_SIZE} />
                  <span className="e-card-label">{p.to}</span>
                  {shift && <span className="e-card-sub">{shift.startTimeLabel}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <p className="e-why">{rule.describe()}</p>
      <p className="e-note">
        前日に左の勤務帯に入ったら、翌日は必ず右の勤務帯になります（休みは不可）。
      </p>
    </StyledDiagram>
  );
};

const StyledDiagram = styled.div<HTMLAttributes<HTMLDivElement>>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  font-size: 0.86em;
  color: #37474f;

  .e-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .e-chip {
    padding: 2px 8px;
    border-radius: 999px;
    background: #e3f2fd;
    color: #1565c0;
    border: 1px solid #bbdefb;
    font-weight: 700;
    white-space: nowrap;
  }
  .e-cond {
    color: #546e7a;
  }

  .e-body {
    display: flex;
    align-items: center;
    gap: 4px;
    overflow-x: auto;
  }

  .e-side {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .e-side-label {
    font-size: 0.78em;
    font-weight: 700;
    color: #90a4ae;
    text-align: center;
  }

  .e-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }

  .e-card {
    box-sizing: border-box;
    flex: 0 0 auto;
    height: ${ROW_H}px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 9px 0 5px;
    border: 1px solid;
    border-radius: 6px;
    background: #fff;
    white-space: nowrap;
  }
  .e-card-label {
    font-weight: 700;
  }
  .e-card-sub {
    font-size: 0.8em;
    opacity: 0.75;
    font-variant-numeric: tabular-nums;
  }

  .e-arrows {
    display: block;
    flex-shrink: 0;
  }

  .e-why {
    margin: 0;
    padding-top: 8px;
    border-top: 1px dashed #e0e4e7;
    color: #546e7a;
  }
  .e-note {
    margin: 0;
    font-size: 0.78em;
    color: #b0bec5;
  }
`;
