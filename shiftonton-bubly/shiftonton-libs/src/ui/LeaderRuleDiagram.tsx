'use client';

import { DragEvent, FC, useEffect, useMemo, useState } from "react";
import type { CSSProperties, HTMLAttributes, LiHTMLAttributes, SVGProps } from "react";
import styled, { css, keyframes } from "styled-components";
import type { Keyframes } from "styled-components";
import { parseDragPayload } from "@bublys-org/bubbles-ui";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { ShiftLeaderRule, Staff } from "../domain/index.js";
import { leaderRoleStyle } from "./leaderRoleColors.js";
import { SHIFT_BG, SHIFT_FG } from "./schedule-grid/constants.js";

type LeaderRuleDiagramProps = {
  /** 描画する宣言的ルール（解決済み。leaderStaffIds が候補者集合） */
  rule: ShiftLeaderRule;
  /**
   * スタッフID → その人（ドメインオブジェクト）。
   * 名前を出すだけなら文字列で足りるが、候補者ひとりひとりが ObjectView（＝ドラッグでき、
   * ダブルクリックで本人のバブルが開く）として振る舞うために、人そのものを受け取る。
   */
  staffOf: (staffId: string) => Staff | undefined;
  /**
   * 担当勤務帯の id（例: "early"）。流れ（名前ハイライト・腕・合流点・ターゲット）は
   * 制約の色ではなく「入るべき勤務帯の色」で塗るため、勤務帯 id を受けて SHIFT_BG/FG で色付ける。
   */
  shiftId?: string;
  /**
   * 人（Staff）の URL をドロップしたとき呼ぶ。渡すと図が drop を受け付け、その人を候補に加えられる。
   * dropAcceptTypes と併せて指定する。
   */
  onDropUrl?: (url: string) => void;
  /** 受け付けるドラッグ型（例: Staff の drag type）。 */
  dropAcceptTypes?: string[];

  // --- 編集（編集用コールバックを渡すと、その項目が編集可能になる） ---
  /** 担当勤務帯の呼び名（ルールは勤務帯を id で指すので、名前は外から渡す）。 */
  shiftLabel?: string;
  /** 選べる勤務帯の一覧（「入るべき時間帯」セレクトの選択肢）。onChangeShift と併せて渡す。 */
  shifts?: readonly { id: string; name: string }[];
  /** 担当勤務帯（入るべき時間帯）を変えたとき呼ぶ（勤務帯の id）。渡すとバッジがセレクトになる。 */
  onChangeShift?: (shiftId: string) => void;
  /** 表示ラベルを変えたとき呼ぶ。渡すとチップが入力欄になる。 */
  onChangeLabel?: (label: string) => void;
  /** 最低必要人数を変えたとき呼ぶ。渡すと人数が数値入力になる。 */
  onChangeMinCount?: (minCount: number) => void;
  /** 候補者から人を外すとき呼ぶ。渡すと各候補者に × が付く。 */
  onRemoveStaff?: (staffId: string) => void;
  /** ルールを丸ごと削除するとき呼ぶ。渡すと削除ボタンが出る。 */
  onDeleteRule?: () => void;
};

// 行のレイアウト寸法（名前カラムと SVG で座標を共有するため JS 側で持つ）
const ROW_H = 30; // 名前チップの高さ
const ROW_GAP = 14; // 行間
const SVG_W = 104; // ブレース部分の幅
const JOIN_X = 72; // 候補者の腕が合流する点（ブレースの先端）の x
const SLOT_MS = 700; // 1本あたりの点灯スロット（巡回1周 = n * SLOT）

const OFF_STROKE = "#d7dde1";
const NAME_OFF = { bg: "#fff", fg: "#546e7a", border: "#dfe4e7" };

/**
 * 巡回ハイライトは CSS `@keyframes` で行う（JS の setInterval/再レンダーだとフレームが
 * 不規則でガクつくため）。1スロット（duration の 1/n）の中で「フェードイン→点灯→フェード
 * アウト」し、各腕/名前を animation-delay で 1 スロットずつずらして順に光らせる。
 * on の値は要素側の CSS 変数（--on / --on-bg …）で受けるので、ロール色ごとに使い回せる。
 */
const armBlink = (onPct: number) => keyframes`
  0% { stroke: ${OFF_STROKE}; stroke-width: 1.4px; }
  ${(onPct * 0.15).toFixed(3)}% { stroke: var(--on); stroke-width: 2.6px; }
  ${(onPct * 0.85).toFixed(3)}% { stroke: var(--on); stroke-width: 2.6px; }
  ${onPct.toFixed(3)}% { stroke: ${OFF_STROKE}; stroke-width: 1.4px; }
  100% { stroke: ${OFF_STROKE}; stroke-width: 1.4px; }
`;

const nameBlink = (onPct: number) => keyframes`
  0% { background: ${NAME_OFF.bg}; color: ${NAME_OFF.fg}; border-color: ${NAME_OFF.border}; }
  ${(onPct * 0.15).toFixed(3)}% { background: var(--on-bg); color: var(--on-fg); border-color: var(--on-border); }
  ${(onPct * 0.85).toFixed(3)}% { background: var(--on-bg); color: var(--on-fg); border-color: var(--on-border); }
  ${onPct.toFixed(3)}% { background: ${NAME_OFF.bg}; color: ${NAME_OFF.fg}; border-color: ${NAME_OFF.border}; }
  100% { background: ${NAME_OFF.bg}; color: ${NAME_OFF.fg}; border-color: ${NAME_OFF.border}; }
`;

/**
 * 責任者ルールを「OR（このうち誰か一人はいなければならない）」としてビジュアル化する図。
 * 候補者を縦に並べ、各候補者から合流点へ伸びる腕（ブレース `}`）で束ね、その先を勤務帯へつなぐ。
 * 純粋な表示：ShiftLeaderRule だけから導出する（特定の稼働日の割当には依存しない）。
 */
export const LeaderRuleDiagram: FC<LeaderRuleDiagramProps> = ({
  rule,
  staffOf,
  shiftId,
  onDropUrl,
  dropAcceptTypes,
  shiftLabel,
  shifts,
  onChangeShift,
  onChangeLabel,
  onChangeMinCount,
  onRemoveStaff,
  onDeleteRule,
}) => {
  const ids = rule.leaderStaffIds;
  const n = ids.length;
  const animated = n > 1;

  // ラベルは打鍵ごとに保存すると世界線にノードが増えるので、下書きを持って blur/Enter で確定する。
  const [labelDraft, setLabelDraft] = useState(rule.label);
  useEffect(() => setLabelDraft(rule.label), [rule.key, rule.label]);
  const commitLabel = () => {
    const next = labelDraft.trim();
    if (next && next !== rule.label) onChangeLabel?.(next);
    else setLabelDraft(rule.label);
  };

  // 勤務帯セレクトの選択肢。現在値が一覧に無い場合（新規ルール等）は先頭に補って必ず選べるようにする。
  // 選択中の値は解決済みの id（shiftId）。名前で書かれた古い記録でも、いまの勤務帯が選ばれて見える。
  const currentShiftId = shiftId ?? rule.shiftId;
  const currentShiftLabel = shiftLabel ?? rule.shiftId;
  const shiftOptions = useMemo(() => {
    const base = shifts ?? [];
    return base.some((w) => w.id === currentShiftId)
      ? base
      : [{ id: currentShiftId, name: currentShiftLabel }, ...base];
  }, [shifts, currentShiftId, currentShiftLabel]);

  // 人（Staff）をドロップして候補に追加する drop ゾーン。
  const [dragOver, setDragOver] = useState(false);
  const droppable = !!onDropUrl;
  const handleDragOver = (e: DragEvent) => {
    if (!onDropUrl) return;
    // dragover 中はブラウザのセキュリティ制約で getData() が空を返すため、payload は読めない。
    // 受け入れ可否は dataTransfer.types（型キーだけは読める）で判定する。
    const types = Array.from(e.dataTransfer.types);
    if (!(dropAcceptTypes ?? []).some((t) => types.includes(t))) return;
    e.preventDefault(); // drop を許可
    e.dataTransfer.dropEffect = "copy";
    if (!dragOver) setDragOver(true);
  };
  const handleDragLeave = () => setDragOver(false);
  const handleDrop = (e: DragEvent) => {
    const payload = parseDragPayload(e, { acceptTypes: dropAcceptTypes });
    if (!payload || !onDropUrl) return;
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    onDropUrl(payload.url);
  };

  // 流れの色 = 入るべき勤務帯の色（早番＝青 …）。制約（早責/予責/夜責）の色ではない。
  const shiftBg = (shiftId && SHIFT_BG[shiftId]) || "#eceff1";
  const shiftFg = (shiftId && SHIFT_FG[shiftId]) || "#455a64";
  const shiftBorder = `${shiftFg}59`; // 勤務帯色の半透明ボーダー
  const shiftBadgeStyle = {
    background: shiftBg,
    color: shiftFg,
    border: `1px solid ${shiftBorder}`,
  };

  const onPct = n > 0 ? 100 / n : 100;
  const armKf = useMemo(() => armBlink(onPct), [onPct]);
  const nameKf = useMemo(() => nameBlink(onPct), [onPct]);
  const durMs = Math.max(1, n) * SLOT_MS;

  const svgH = Math.max(ROW_H, n * ROW_H + (n - 1) * ROW_GAP);
  const midY = svgH / 2;
  const rowCenterY = (i: number) => i * (ROW_H + ROW_GAP) + ROW_H / 2;

  const quota =
    rule.minCount <= 1
      ? "誰か一人はいなければならない"
      : `最低${rule.minCount}人はいなければならない`;

  return (
    <StyledDiagram
      className={droppable && dragOver ? "is-dragover" : undefined}
      style={droppable ? ({ "--drop-accent": shiftFg } as CSSProperties) : undefined}
      onDragOver={droppable ? handleDragOver : undefined}
      onDragLeave={droppable ? handleDragLeave : undefined}
      onDrop={droppable ? handleDrop : undefined}
    >
      <div className="e-head">
        {onChangeLabel ? (
          <input
            className="e-chip-input"
            style={leaderRoleStyle(rule.key)}
            value={labelDraft}
            onChange={(e) => setLabelDraft(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            aria-label="責任者ラベル"
          />
        ) : (
          <span className="e-chip" style={leaderRoleStyle(rule.key)}>
            {rule.label}
          </span>
        )}
        {onChangeMinCount ? (
          <span className="e-cond">
            担当勤務帯に 最低{" "}
            <input
              className="e-min-input"
              type="number"
              min={1}
              value={rule.minCount}
              onChange={(e) => onChangeMinCount(Number(e.target.value))}
              aria-label="最低必要人数"
            />{" "}
            人
          </span>
        ) : (
          <span className="e-cond">
            「{currentShiftLabel}」に <strong>{quota}</strong>
          </span>
        )}
      </div>

      <div className="e-body">
        <ul className="e-names" style={{ gap: ROW_GAP }}>
          {n === 0 && <li className="e-name-empty">（該当者なし）</li>}
          {ids.map((id, i) => {
            const staff = staffOf(id);
            const name = staff?.name ?? id;
            return (
              <NameItem
                key={id}
                $animated={animated}
                $anim={nameKf}
                $dur={durMs}
                $delay={i * SLOT_MS}
                $onBg={shiftBg}
                $onFg={shiftFg}
                $onBorder={shiftBorder}
              >
                {/* 候補者は「その人」そのもの。ドラッグして持ち出せるし、
                    ダブルクリックすれば本人のバブルが開く。 */}
                {staff ? (
                  <ObjectView object={staff} label={name} openingPosition="origin-side">
                    <span className="e-name-text">{name}</span>
                  </ObjectView>
                ) : (
                  <span className="e-name-text">{name}</span>
                )}
                {onRemoveStaff && (
                  <button
                    type="button"
                    className="e-remove"
                    onClick={() => onRemoveStaff(id)}
                    title={`${name} を候補から外す`}
                    aria-label={`${name} を候補から外す`}
                  >
                    ×
                  </button>
                )}
              </NameItem>
            );
          })}
        </ul>

        <svg
          className="e-brace"
          width={SVG_W}
          height={svgH}
          viewBox={`0 0 ${SVG_W} ${svgH}`}
          aria-hidden
        >
          {ids.map((id, i) => {
            const y = rowCenterY(i);
            const d = `M 0 ${y} C ${JOIN_X * 0.55} ${y}, ${JOIN_X * 0.55} ${midY}, ${JOIN_X} ${midY}`;
            return (
              <ArmPath
                key={id}
                d={d}
                fill="none"
                strokeLinecap="round"
                style={{ ["--on" as string]: shiftFg }}
                $animated={animated}
                $anim={armKf}
                $dur={durMs}
                $delay={i * SLOT_MS}
              />
            );
          })}
          {/* 合流点 → 右端（勤務帯へ）。常時点灯。勤務帯の色。 */}
          <path
            d={`M ${JOIN_X} ${midY} L ${SVG_W} ${midY}`}
            fill="none"
            stroke={shiftFg}
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          <circle cx={JOIN_X} cy={midY} r={3.5} fill={shiftFg} />
        </svg>

        <div className="e-target">
          {onChangeShift ? (
            <select
              className="e-shift-select"
              style={shiftBadgeStyle}
              value={currentShiftId}
              onChange={(e) => onChangeShift(e.target.value)}
              aria-label="入るべき時間帯（勤務帯）"
            >
              {shiftOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name || "（勤務帯を選択）"}
                </option>
              ))}
            </select>
          ) : (
            <span className="e-leader-badge" style={shiftBadgeStyle}>
              {currentShiftLabel}
            </span>
          )}
        </div>
      </div>

      {droppable && (
        <div className="e-drop-hint">＋ ここに人をドロップで候補に追加</div>
      )}

      {onDeleteRule && (
        <div className="e-actions">
          <button
            type="button"
            className="e-delete-rule"
            onClick={onDeleteRule}
            title="この責任者ルールを削除する"
          >
            🗑 このルールを削除
          </button>
        </div>
      )}
    </StyledDiagram>
  );
};

/** 候補者チップ。animated のときは CSS keyframes で巡回点灯、単独のときは静的に点灯。 */
const NameItem = styled.li<
  LiHTMLAttributes<HTMLLIElement> & {
    $animated: boolean;
    $anim: Keyframes;
    $dur: number;
    $delay: number;
    $onBg: string;
    $onFg: string;
    $onBorder: string;
  }
>`
  display: flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: ${ROW_H}px;
  padding: 0 8px 0 10px;
  border-radius: 6px;
  white-space: nowrap;
  font-weight: 600;
  --on-bg: ${({ $onBg }) => $onBg};
  --on-fg: ${({ $onFg }) => $onFg};
  --on-border: ${({ $onBorder }) => $onBorder};
  ${({ $animated, $anim, $dur, $delay, $onBg, $onFg, $onBorder }) =>
    $animated
      ? css`
          background: ${NAME_OFF.bg};
          color: ${NAME_OFF.fg};
          border: 1px solid ${NAME_OFF.border};
          animation: ${$anim} ${$dur}ms linear ${$delay}ms infinite;
        `
      : css`
          background: ${$onBg};
          color: ${$onFg};
          border: 1px solid ${$onBorder};
        `}

  .e-name-text {
    flex: 1;
  }
  /* 候補者を外す × ボタン。控えめに置き、hover で目立たせる。 */
  .e-remove {
    flex-shrink: 0;
    border: none;
    background: transparent;
    color: currentColor;
    opacity: 0.5;
    font-size: 1.1em;
    line-height: 1;
    padding: 0 2px;
    cursor: pointer;
    &:hover {
      opacity: 1;
    }
  }
`;

/** 候補者→合流点の腕。animated のときは CSS keyframes で巡回点灯、単独のときは静的に点灯。 */
const ArmPath = styled.path<
  SVGProps<SVGPathElement> & {
    $animated: boolean;
    $anim: Keyframes;
    $dur: number;
    $delay: number;
  }
>`
  ${({ $animated, $anim, $dur, $delay }) =>
    $animated
      ? css`
          stroke: ${OFF_STROKE};
          stroke-width: 1.4px;
          animation: ${$anim} ${$dur}ms linear ${$delay}ms infinite;
        `
      : css`
          stroke: var(--on);
          stroke-width: 2.6px;
        `}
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

  /* 人をドラッグして上に乗せているときの受け入れハイライト（勤務帯色） */
  &.is-dragover {
    outline-color: var(--drop-accent, #90a4ae);
    background: color-mix(in srgb, var(--drop-accent, #90a4ae) 8%, transparent);
  }

  .e-drop-hint {
    margin-top: 2px;
    font-size: 0.78em;
    color: #90a4ae;
    border-top: 1px dashed #e0e4e7;
    padding-top: 8px;
  }
  font-size: 0.86em;
  color: #37474f;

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
  }
  /* 編集時のラベル入力（チップと同じ配色を inline style で受ける） */
  .e-chip-input {
    flex-shrink: 0;
    width: 6em;
    font-weight: bold;
    line-height: 1;
    padding: 3px 7px;
    border-radius: 4px;
    border: 1px solid transparent;
    outline: none;
    &:focus {
      filter: brightness(0.97);
    }
  }
  .e-cond strong {
    color: #263238;
  }
  /* 編集時の最低人数入力 */
  .e-min-input {
    width: 3em;
    text-align: center;
    font-weight: 700;
    padding: 2px 4px;
    border: 1px solid #cfd8dc;
    border-radius: 4px;
    outline: none;
    &:focus {
      border-color: #3949ab;
    }
  }

  .e-body {
    display: flex;
    align-items: center;
  }

  .e-names {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
  }
  .e-name-empty {
    display: flex;
    align-items: center;
    height: ${ROW_H}px;
    padding: 0 10px;
    border: 1px dashed #dfe4e7;
    border-radius: 6px;
    color: #9e9e9e;
  }

  .e-target {
    display: flex;
    align-items: center;
  }
  .e-leader-badge {
    font-weight: bold;
    line-height: 1;
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 1.05em;
  }
  /* 編集時の勤務帯セレクト（バッジと同じ配色を inline style で受ける） */
  .e-shift-select {
    font-weight: bold;
    line-height: 1;
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 1.05em;
    cursor: pointer;
    outline: none;
    appearance: auto;
  }

  /* ルール削除など、ルール単位の操作 */
  .e-actions {
    margin-top: 2px;
    display: flex;
    justify-content: flex-end;
  }
  .e-delete-rule {
    border: 1px solid #ef9a9a;
    border-radius: 6px;
    background: #fff;
    color: #c62828;
    font-size: 0.82em;
    padding: 3px 10px;
    cursor: pointer;
    &:hover {
      background: #ffebee;
      border-color: #e57373;
    }
  }
`;
