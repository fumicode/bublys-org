'use client';

import { DragEvent, FC, useState } from "react";
import type { HTMLAttributes, SVGProps } from "react";
import styled, { keyframes } from "styled-components";
import { parseDragPayload } from "@bublys-org/bubbles-ui";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { type AffinityGroup, type AffinityRule, Staff } from "../domain/index.js";
import { AffinityRuleSingleView } from "./AffinityRuleSingleView.js";

type ViewMode = "group" | "pair";

type AffinityRuleDiagramProps = {
  groups: readonly AffinityGroup[];
  /** トグルの「ペア表示」で使う全ルール一覧 */
  allRules: readonly AffinityRule[];
  staffOf: (staffId: string) => Staff | undefined;
  /** 図の空き領域にドロップ → 新しいアンカー追加 */
  onDropAnchor?: (url: string) => void;
  /** グループ内にドロップ → パートナー追加 */
  onDropPartner?: (anchorStaffId: string, url: string) => void;
  dropAcceptTypes?: string[];
  onRemoveAnchor?: (anchorStaffId: string) => void;
  onRemovePartner?: (anchorStaffId: string, partnerStaffId: string) => void;
};

const ROW_H = 30;
const ROW_GAP = 10;
const SVG_W = 72;
const REPULSE_COLOR = "#e53935";
const REPULSE_BG = "#ffebee";

const repulseWave = keyframes`
  0% { r: 4; opacity: 0.6; }
  100% { r: 14; opacity: 0; }
`;

export const AffinityRuleDiagram: FC<AffinityRuleDiagramProps> = ({
  groups,
  allRules,
  staffOf,
  onDropAnchor,
  onDropPartner,
  dropAcceptTypes,
  onRemoveAnchor,
  onRemovePartner,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>("group");
  const [dragOverRoot, setDragOverRoot] = useState(false);
  const droppable = !!onDropAnchor;

  const handleRootDragOver = (e: DragEvent) => {
    if (!onDropAnchor) return;
    const types = Array.from(e.dataTransfer.types);
    if (!(dropAcceptTypes ?? []).some((t) => types.includes(t))) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    if (!dragOverRoot) setDragOverRoot(true);
  };
  const handleRootDragLeave = () => setDragOverRoot(false);
  const handleRootDrop = (e: DragEvent) => {
    const payload = parseDragPayload(e, { acceptTypes: dropAcceptTypes });
    if (!payload || !onDropAnchor) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverRoot(false);
    onDropAnchor(payload.url);
  };

  const hasGroups = groups.length > 0;
  const hasRules = allRules.length > 0;

  return (
    <StyledDiagram
      className={droppable && dragOverRoot ? "is-dragover" : undefined}
      onDragOver={droppable ? handleRootDragOver : undefined}
      onDragLeave={droppable ? handleRootDragLeave : undefined}
      onDrop={droppable ? handleRootDrop : undefined}
    >
      <div className="e-head">
        <span className="e-chip">斥力ペア</span>
        <span className="e-desc">同じ日の同じ勤務帯に入れない組み合わせ</span>
        {hasRules && (
          <span className="e-toggle">
            <button
              type="button"
              className={viewMode === "group" ? "is-active" : undefined}
              onClick={() => setViewMode("group")}
            >グループ</button>
            <button
              type="button"
              className={viewMode === "pair" ? "is-active" : undefined}
              onClick={() => setViewMode("pair")}
            >個別</button>
          </span>
        )}
      </div>

      {!hasGroups ? (
        <div className="e-empty">
          （斥力ペアなし）
          {droppable && <div className="e-empty-hint">人をドロップしてアンカーを追加</div>}
        </div>
      ) : viewMode === "group" || !hasRules ? (
        <>
          <div className="e-groups">
            {groups.map((group) => (
              <GroupRow
                key={group.anchorStaffId}
                group={group}
                staffOf={staffOf}
                dropAcceptTypes={dropAcceptTypes}
                onDropPartner={onDropPartner}
                onRemoveAnchor={onRemoveAnchor}
                onRemovePartner={onRemovePartner}
              />
            ))}
          </div>
          {droppable && (
            <div className="e-drop-hint">＋ ここに人をドロップで新しいアンカーを追加</div>
          )}
        </>
      ) : (
        <div className="e-pair-list">
          {allRules.map((rule) => (
            <AffinityRuleSingleView
              key={rule.key}
              rule={rule}
              staffA={staffOf(rule.staffIdA)}
              staffB={staffOf(rule.staffIdB)}
            />
          ))}
        </div>
      )}
    </StyledDiagram>
  );
};

const GroupRow: FC<{
  group: AffinityGroup;
  staffOf: (staffId: string) => Staff | undefined;
  dropAcceptTypes?: string[];
  onDropPartner?: (anchorStaffId: string, url: string) => void;
  onRemoveAnchor?: (anchorStaffId: string) => void;
  onRemovePartner?: (anchorStaffId: string, partnerStaffId: string) => void;
}> = ({ group, staffOf, dropAcceptTypes, onDropPartner, onRemoveAnchor, onRemovePartner }) => {
  const anchor = staffOf(group.anchorStaffId);
  const anchorName = anchor?.name ?? group.anchorStaffId;
  const partners = group.partners;
  const n = partners.length;

  const [dragOver, setDragOver] = useState(false);
  const droppable = !!onDropPartner;

  const handleDragOver = (e: DragEvent) => {
    if (!onDropPartner) return;
    const types = Array.from(e.dataTransfer.types);
    if (!(dropAcceptTypes ?? []).some((t) => types.includes(t))) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
    if (!dragOver) setDragOver(true);
  };
  const handleDragLeave = () => setDragOver(false);
  const handleDrop = (e: DragEvent) => {
    const payload = parseDragPayload(e, { acceptTypes: dropAcceptTypes });
    if (!payload || !onDropPartner) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    onDropPartner(group.anchorStaffId, payload.url);
  };

  const svgH = Math.max(ROW_H, n > 0 ? n * ROW_H + (n - 1) * ROW_GAP : ROW_H);
  const anchorCy = svgH / 2;

  return (
    <StyledGroupRow
      className={droppable && dragOver ? "is-dragover" : undefined}
      onDragOver={droppable ? handleDragOver : undefined}
      onDragLeave={droppable ? handleDragLeave : undefined}
      onDrop={droppable ? handleDrop : undefined}
    >
      <div className="e-body">
        {/* アンカー（左側） */}
        <div className="e-anchor">
          <span className="e-anchor-chip">
            {anchor ? (
              <ObjectView object={anchor} label={anchorName} openingPosition="origin-side">
                <span className="e-name-text">{anchorName}</span>
              </ObjectView>
            ) : (
              <span className="e-name-text">{anchorName}</span>
            )}
          </span>
          {onRemoveAnchor && (
            <button
              type="button"
              className="e-delete-anchor"
              onClick={() => onRemoveAnchor(group.anchorStaffId)}
              title={`${anchorName} のグループを削除`}
            >
              🗑
            </button>
          )}
        </div>

        {/* 斥力の矢印（SVG） */}
        <svg className="e-arrows" width={SVG_W} height={svgH} viewBox={`0 0 ${SVG_W} ${svgH}`} aria-hidden>
          {n === 0 ? (
            <>
              <line x1={0} y1={anchorCy} x2={SVG_W} y2={anchorCy} stroke="#cfd8dc" strokeWidth={1} strokeDasharray="4 3" />
            </>
          ) : partners.map((rule, i) => {
            const partnerY = i * (ROW_H + ROW_GAP) + ROW_H / 2;
            return (
              <g key={rule.key}>
                <RepulseLine x1={0} y1={anchorCy} x2={SVG_W} y2={partnerY} />
                <RepulseWaveCircle cx={SVG_W / 2} cy={(anchorCy + partnerY) / 2} style={{ animationDelay: `${i * 300}ms` }} />
                {/* 斥力矢印（中央から左右に飛ばす） */}
                <ArrowHead cx={SVG_W * 0.3} cy={anchorCy + (partnerY - anchorCy) * 0.3} dx={-1} dy={anchorCy > partnerY ? 1 : -1} />
                <ArrowHead cx={SVG_W * 0.7} cy={anchorCy + (partnerY - anchorCy) * 0.7} dx={1} dy={anchorCy > partnerY ? -1 : 1} />
              </g>
            );
          })}
        </svg>

        {/* パートナー（右側） */}
        <ul className="e-partners" style={{ gap: ROW_GAP }}>
          {n === 0 && <li className="e-partner-empty">（該当者なし）</li>}
          {partners.map((rule) => {
            const partnerId = rule.peerOf(group.anchorStaffId)!;
            const partner = staffOf(partnerId);
            const partnerName = partner?.name ?? partnerId;
            return (
              <li key={rule.key} className="e-partner-chip">
                {partner ? (
                  <ObjectView object={partner} label={partnerName} openingPosition="origin-side">
                    <span className="e-name-text">{partnerName}</span>
                  </ObjectView>
                ) : (
                  <span className="e-name-text">{partnerName}</span>
                )}
                {onRemovePartner && (
                  <button
                    type="button"
                    className="e-remove"
                    onClick={() => onRemovePartner(group.anchorStaffId, partnerId)}
                    title={`${partnerName} を外す`}
                  >
                    ×
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {droppable && (
        <div className="e-group-drop-hint">↑ ここに人をドロップで斥力相手を追加</div>
      )}
    </StyledGroupRow>
  );
};

const ArrowHead: FC<{ cx: number; cy: number; dx: number; dy: number }> = ({ cx, cy, dx, dy }) => {
  const len = 5;
  return (
    <path
      d={`M${cx} ${cy} l${dx * len} ${dy * len} M${cx} ${cy} l${dx * len} ${-dy * len}`}
      fill="none" stroke={REPULSE_COLOR} strokeWidth={1.2} strokeLinecap="round"
    />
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

const RepulseLine = styled.line.attrs<SVGProps<SVGLineElement>>(
  () => ({
    stroke: REPULSE_COLOR,
    strokeWidth: 1.5,
    strokeDasharray: "4 3",
  })
)<SVGProps<SVGLineElement>>``;

const StyledGroupRow = styled.div<HTMLAttributes<HTMLDivElement>>`
  padding: 10px 12px;
  border-radius: 8px;
  background: ${REPULSE_BG};
  border: 1px solid #ffcdd2;
  outline: 2px dashed transparent;
  outline-offset: -2px;
  transition: outline-color 0.12s ease;

  &.is-dragover {
    outline-color: ${REPULSE_COLOR};
  }

  .e-body {
    display: flex;
    align-items: center;
  }

  .e-anchor {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .e-anchor-chip {
    display: inline-flex;
    align-items: center;
    height: ${ROW_H}px;
    padding: 0 10px;
    border-radius: 6px;
    font-weight: 700;
    white-space: nowrap;
    background: #fff;
    border: 2px solid ${REPULSE_COLOR};
    color: ${REPULSE_COLOR};
  }
  .e-delete-anchor {
    border: none;
    background: transparent;
    font-size: 0.75em;
    cursor: pointer;
    opacity: 0.5;
    &:hover { opacity: 1; }
  }

  .e-arrows {
    flex-shrink: 0;
  }

  .e-partners {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
  }
  .e-partner-chip {
    display: flex;
    align-items: center;
    gap: 6px;
    height: ${ROW_H}px;
    padding: 0 8px 0 10px;
    border-radius: 6px;
    font-weight: 600;
    white-space: nowrap;
    background: #fff;
    border: 1px solid #ffcdd2;
    color: #c62828;
  }
  .e-partner-empty {
    display: flex;
    align-items: center;
    height: ${ROW_H}px;
    padding: 0 10px;
    border: 1px dashed #ffcdd2;
    border-radius: 6px;
    color: #ef9a9a;
  }

  .e-remove {
    flex-shrink: 0;
    margin-left: auto;
    border: none;
    background: transparent;
    color: #c62828;
    opacity: 0.5;
    font-size: 1.1em;
    line-height: 1;
    padding: 0 2px;
    cursor: pointer;
    &:hover { opacity: 1; }
  }

  .e-group-drop-hint {
    margin-top: 4px;
    font-size: 0.72em;
    color: #ef9a9a;
    text-align: center;
  }
`;

const StyledDiagram = styled.div<HTMLAttributes<HTMLDivElement>>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 8px;
  outline: 2px dashed transparent;
  outline-offset: -4px;
  transition: outline-color 0.12s ease, background 0.12s ease;
  font-size: 0.86em;
  color: #37474f;

  &.is-dragover {
    outline-color: ${REPULSE_COLOR};
    background: ${REPULSE_BG};
  }

  .e-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .e-chip {
    flex-shrink: 0;
    font-weight: bold;
    line-height: 1;
    padding: 3px 7px;
    border-radius: 4px;
    background: ${REPULSE_BG};
    color: ${REPULSE_COLOR};
    border: 1px solid #ffcdd2;
  }
  .e-desc {
    color: #78909c;
    font-size: 0.92em;
  }
  .e-toggle {
    margin-left: auto;
    display: inline-flex;
    border: 1px solid #cfd8dc;
    border-radius: 4px;
    overflow: hidden;
    button {
      border: none;
      background: #fff;
      padding: 2px 8px;
      font-size: 0.78em;
      color: #78909c;
      cursor: pointer;
      &.is-active {
        background: ${REPULSE_BG};
        color: ${REPULSE_COLOR};
        font-weight: 600;
      }
      &:not(:last-child) {
        border-right: 1px solid #cfd8dc;
      }
    }
  }
  .e-pair-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .e-groups {
    display: flex;
    flex-direction: column;
    gap: ${ROW_GAP}px;
  }

  .e-empty {
    padding: 16px;
    text-align: center;
    color: #9e9e9e;
    border: 1px dashed #dfe4e7;
    border-radius: 8px;
  }
  .e-empty-hint {
    margin-top: 4px;
    font-size: 0.85em;
  }

  .e-drop-hint {
    margin-top: 2px;
    font-size: 0.78em;
    color: #90a4ae;
    border-top: 1px dashed #e0e4e7;
    padding-top: 8px;
  }
`;
