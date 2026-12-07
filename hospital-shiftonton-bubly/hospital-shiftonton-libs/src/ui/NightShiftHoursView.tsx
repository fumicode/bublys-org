'use client';

import { FC } from "react";
import type { HTMLAttributes } from "react";
import styled from "styled-components";
import type { StaffNightShiftHours } from "@bublys-org/hospital-shiftonton-model";

type NightShiftHoursViewProps = {
  staffHours: StaffNightShiftHours[];
  staffNameOf: (staffId: string) => string;
  limitHours: number;
};

export const NightShiftHoursView: FC<NightShiftHoursViewProps> = ({
  staffHours,
  staffNameOf,
  limitHours,
}) => {
  return (
    <StyledView>
      <div className="e-header">
        <h3>夜勤時間（参考値）</h3>
        <span className="e-note">
          基準: 月{limitHours}時間以内 ※正式判定は病院確認後
        </span>
      </div>

      <table className="e-table">
        <thead>
          <tr>
            <th className="e-name">スタッフ</th>
            <th className="e-num">回数</th>
            <th className="e-num">時間</th>
            <th className="e-bar-head">進捗</th>
          </tr>
        </thead>
        <tbody>
          {staffHours.map((sh) => {
            const ratio = limitHours > 0 ? sh.totalHours / limitHours : 0;
            const over = sh.totalHours > limitHours;
            return (
              <tr key={sh.staffId} className={over ? "is-over" : ""}>
                <td className="e-name">{staffNameOf(sh.staffId)}</td>
                <td className="e-num">{sh.count}</td>
                <td className="e-num">{formatHours(sh.totalHours)}</td>
                <td className="e-bar-cell">
                  <div className="e-bar-track">
                    <div
                      className={`e-bar-fill ${over ? "is-over" : ""}`}
                      style={{ width: `${Math.min(ratio * 100, 100)}%` }}
                    />
                    {over && (
                      <div
                        className="e-bar-excess"
                        style={{ width: `${Math.min((ratio - 1) * 100, 100)}%` }}
                      />
                    )}
                  </div>
                  <span className="e-bar-label">
                    {Math.round(ratio * 100)}%
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {staffHours.length === 0 && (
        <p className="e-empty">勤務割当がありません</p>
      )}
    </StyledView>
  );
};

function formatHours(h: number): string {
  if (h === 0) return "0";
  return h % 1 === 0 ? String(h) : h.toFixed(1);
}

const StyledView = styled.div<HTMLAttributes<HTMLDivElement>>`
  padding: 12px 14px;
  font-size: 0.86em;
  color: #37474f;

  .e-header {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 10px;

    h3 {
      margin: 0;
      font-size: 1.05em;
    }
  }

  .e-note {
    font-size: 0.78em;
    color: #90a4ae;
  }

  .e-table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  thead th {
    font-size: 0.78em;
    font-weight: 700;
    color: #90a4ae;
    text-align: left;
    padding: 2px 6px 4px;
    border-bottom: 1px solid #e0e4e7;
  }

  tbody td {
    padding: 5px 6px;
    border-bottom: 1px solid #f0f2f4;
  }

  .e-name {
    white-space: nowrap;
    min-width: 60px;
  }

  .e-num {
    text-align: right;
    white-space: nowrap;
    min-width: 36px;
  }

  .e-bar-head {
    width: 50%;
  }

  .e-bar-cell {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .e-bar-track {
    flex: 1;
    height: 14px;
    background: #eceff1;
    border-radius: 7px;
    overflow: hidden;
    position: relative;
  }

  .e-bar-fill {
    height: 100%;
    background: #66bb6a;
    border-radius: 7px 0 0 7px;
    transition: width 0.2s;

    &.is-over {
      background: #ef5350;
      border-radius: 7px;
    }
  }

  .e-bar-excess {
    position: absolute;
    top: 0;
    right: 0;
    height: 100%;
    background: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 2px,
      rgba(239, 83, 80, 0.3) 2px,
      rgba(239, 83, 80, 0.3) 4px
    );
    border-radius: 0 7px 7px 0;
  }

  .e-bar-label {
    font-size: 0.78em;
    min-width: 32px;
    text-align: right;
    color: #78909c;
  }

  tr.is-over .e-bar-label {
    color: #ef5350;
    font-weight: 700;
  }

  .e-empty {
    margin: 16px 0 0;
    color: #b0bec5;
    font-size: 0.85em;
  }
`;
