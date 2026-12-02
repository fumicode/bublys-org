'use client';

/**
 * CompositionRuleDiagram — 勤務帯構成ルール（準夜帯構成/深夜帯構成）をビジュアル化する図。
 *
 * カテゴリに属する勤務帯を列挙し、各タグ条件に合致するものをハイライトで結んで見せる。
 * 読み取り専用（編集は将来）。
 */
import { FC } from "react";
import type { HTMLAttributes } from "react";
import styled from "styled-components";
import type { ShiftCompositionRule, DutyType } from "../domain/index.js";
import { SHIFT_BG, SHIFT_FG } from "./schedule-grid/constants.js";

type CompositionRuleDiagramProps = {
  rule: ShiftCompositionRule;
  dutyTypes: readonly DutyType[];
};

const NEUTRAL = { bg: "#eceff1", fg: "#607d8b" };
const MATCH_BG = "#e3f2fd";
const MATCH_BORDER = "#90caf9";

const colorOf = (shiftId?: string) => ({
  bg: (shiftId && SHIFT_BG[shiftId]) || NEUTRAL.bg,
  fg: (shiftId && SHIFT_FG[shiftId]) || NEUTRAL.fg,
});

export const CompositionRuleDiagram: FC<CompositionRuleDiagramProps> = ({
  rule,
  dutyTypes,
}) => {
  const categoryDutyTypes = dutyTypes.filter(
    (dt) => dt.present && dt.tallyContributions.some((c) => c.category === rule.tallyCategory)
  );

  return (
    <StyledDiagram>
      <div className="e-head">
        <span className="e-chip">{rule.label}</span>
        <span className="e-category">（{rule.tallyCategory}帯の構成）</span>
      </div>

      {/* このカテゴリに属する勤務帯 */}
      <div className="e-section">
        <span className="e-section-label">対象の勤務帯</span>
        <div className="e-duty-types">
          {categoryDutyTypes.map((dt) => {
            const c = colorOf(dt.id);
            return (
              <div
                key={dt.id}
                className="e-duty-card"
                style={{ background: c.bg, color: c.fg, borderColor: `${c.fg}59` }}
              >
                <span className="e-duty-name">{dt.name}</span>
                {dt.tags.length > 0 && (
                  <span className="e-duty-tags">
                    {dt.tags.map((t) => (
                      <span key={t} className="e-tag">{t}</span>
                    ))}
                  </span>
                )}
              </div>
            );
          })}
          {categoryDutyTypes.length === 0 && (
            <span className="e-empty">（該当する勤務帯がありません）</span>
          )}
        </div>
      </div>

      {/* タグ条件ごとの要件 */}
      <div className="e-section">
        <span className="e-section-label">必要な構成</span>
        <div className="e-requirements">
          {rule.requirements.map((req) => {
            const min = req.minCount ?? 1;
            const matching = categoryDutyTypes.filter((dt) => dt.hasTag(req.tag));
            return (
              <div key={req.tag} className="e-req-row">
                <div className="e-req-header">
                  <span className="e-req-tag">{req.tag}</span>
                  <span className="e-req-count">≧{min}人</span>
                </div>
                <div className="e-req-matching">
                  {matching.map((dt) => {
                    const c = colorOf(dt.id);
                    return (
                      <span
                        key={dt.id}
                        className="e-match-chip"
                        style={{
                          background: MATCH_BG,
                          color: c.fg,
                          borderColor: MATCH_BORDER,
                        }}
                      >
                        {dt.name}
                      </span>
                    );
                  })}
                  {matching.length === 0 && (
                    <span className="e-no-match">（該当なし）</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="e-note">
        稼働日ごとに、上記の条件をすべて満たしているかを判定します。
        不足している条件があれば違反として表示されます。
      </p>
    </StyledDiagram>
  );
};

const StyledDiagram = styled.div<HTMLAttributes<HTMLDivElement>>`
  display: flex;
  flex-direction: column;
  gap: 14px;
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
    background: #e8eaf6;
    color: #283593;
    border: 1px solid #c5cae9;
    font-weight: 700;
    white-space: nowrap;
  }
  .e-category {
    color: #78909c;
    font-size: 0.9em;
  }

  .e-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .e-section-label {
    font-size: 0.78em;
    font-weight: 700;
    color: #90a4ae;
  }

  .e-duty-types {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .e-duty-card {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border: 1px solid;
    border-radius: 6px;
    white-space: nowrap;
  }
  .e-duty-name {
    font-weight: 700;
  }
  .e-duty-tags {
    display: flex;
    gap: 3px;
  }
  .e-tag {
    font-size: 0.75em;
    padding: 1px 4px;
    border-radius: 3px;
    background: rgba(0, 0, 0, 0.06);
    color: inherit;
  }

  .e-requirements {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .e-req-row {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    background: #fafafa;
    border: 1px solid #eceff1;
    border-radius: 6px;
  }
  .e-req-header {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .e-req-tag {
    font-weight: 700;
    font-size: 1.05em;
    color: #37474f;
  }
  .e-req-count {
    font-size: 0.85em;
    color: #546e7a;
    font-weight: 600;
  }
  .e-req-matching {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .e-match-chip {
    padding: 2px 7px;
    border-radius: 4px;
    border: 1px solid;
    font-size: 0.85em;
    white-space: nowrap;
  }
  .e-no-match {
    font-size: 0.85em;
    color: #ef5350;
  }
  .e-empty {
    color: #b0bec5;
    font-size: 0.85em;
  }

  .e-note {
    margin: 0;
    padding-top: 8px;
    border-top: 1px dashed #e0e4e7;
    font-size: 0.78em;
    color: #b0bec5;
  }
`;
