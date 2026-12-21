'use client';

/**
 * 1日の詳細パネル — 祝日の表示とメモの編集。
 * カレンダーのセルをクリックしたときに開く。
 */
import { FC, useState } from "react";
import styled from "styled-components";
import type { Rokuyo, Holiday, DayMemo } from "@bublys-org/koyomi-model";

import type { ColumnText } from "./RokuyoCalendarView.js";

type Props = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  rokuyo?: Rokuyo;
  holiday?: Holiday;
  columns?: readonly ColumnText[];
  /** 全カテゴリー名（値のないカテゴリーも含む） */
  allColumnNames?: readonly string[];
  /** カテゴリー列の値を変更 */
  onColumnChange?: (name: string, text: string) => void;
  memos: readonly DayMemo[];
  onAddMemo: (text: string) => void;
  onRemoveMemo: (index: number) => void;
  onUpdateMemo: (index: number, text: string) => void;
  onClose: () => void;
};

export const DayDetailView: FC<Props> = ({
  year,
  month,
  day,
  weekday,
  rokuyo,
  holiday,
  columns,
  allColumnNames,
  onColumnChange,
  memos,
  onAddMemo,
  onRemoveMemo,
  onUpdateMemo,
  onClose,
}) => {
  const [draft, setDraft] = useState("");

  const handleAdd = () => {
    const text = draft.trim();
    if (!text) return;
    onAddMemo(text);
    setDraft("");
  };

  return (
    <StyledDetail>
      <div className="e-header">
        <span className="e-date">
          {month}/{day}（{weekday}）
        </span>
        {rokuyo && <span className="e-rokuyo">{rokuyo.label}</span>}
        <button type="button" className="e-close" onClick={onClose} aria-label="閉じる">
          ✕
        </button>
      </div>

      {holiday && (
        <div className="e-holiday">
          🎌 {holiday.name}
        </div>
      )}

      {allColumnNames && allColumnNames.length > 0 && (
        <div className="e-columns">
          <div className="e-columns-title">カテゴリー</div>
          {allColumnNames.map((name) => {
            const existing = columns?.find((c) => c.name === name);
            return (
              <ColumnItem
                key={name}
                name={name}
                text={existing?.text ?? ""}
                onSave={onColumnChange ? (text) => onColumnChange(name, text) : undefined}
              />
            );
          })}
        </div>
      )}

      <div className="e-memos">
        <div className="e-memos-title">メモ</div>
        {memos.length === 0 && <div className="e-empty">メモはありません</div>}
        {memos.map((memo, i) => (
          <MemoItem
            key={i}
            text={memo.text}
            onUpdate={(text) => onUpdateMemo(i, text)}
            onRemove={() => onRemoveMemo(i)}
          />
        ))}
        <div className="e-add">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
            }}
            placeholder="メモを追加…"
            className="e-input"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!draft.trim()}
            className="e-add-btn"
          >
            追加
          </button>
        </div>
      </div>
    </StyledDetail>
  );
};

const ColumnItem: FC<{
  name: string;
  text: string;
  onSave?: (text: string) => void;
}> = ({ name, text, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);

  if (editing && onSave) {
    return (
      <div className="e-col-item">
        <span className="e-col-name">{name}</span>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onSave(draft.trim());
              setEditing(false);
            }
            if (e.key === "Escape") {
              setDraft(text);
              setEditing(false);
            }
          }}
          onBlur={() => {
            onSave(draft.trim());
            setEditing(false);
          }}
          className="e-col-input"
          autoFocus
          placeholder="値を入力…"
        />
      </div>
    );
  }

  return (
    <div
      className={`e-col-item${onSave ? " is-editable" : ""}`}
      onClick={onSave ? () => { setDraft(text); setEditing(true); } : undefined}
    >
      <span className="e-col-name">{name}</span>
      {text ? (
        <span className="e-col-value">{text}</span>
      ) : (
        <span className="e-col-empty">—</span>
      )}
    </div>
  );
};

const MemoItem: FC<{
  text: string;
  onUpdate: (text: string) => void;
  onRemove: () => void;
}> = ({ text, onUpdate, onRemove }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);

  if (editing) {
    return (
      <div className="e-memo-item">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onUpdate(draft.trim() || text);
              setEditing(false);
            }
            if (e.key === "Escape") {
              setDraft(text);
              setEditing(false);
            }
          }}
          onBlur={() => {
            onUpdate(draft.trim() || text);
            setEditing(false);
          }}
          className="e-input"
          autoFocus
        />
      </div>
    );
  }

  return (
    <div className="e-memo-item">
      <span className="e-memo-text" onClick={() => setEditing(true)}>
        {text}
      </span>
      <button type="button" className="e-remove" onClick={onRemove} aria-label="削除">
        ✕
      </button>
    </div>
  );
};

const StyledDetail = styled.div`
  padding: 8px;
  min-width: 260px;
  font-size: 13px;

  .e-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
  }

  .e-date {
    font-weight: bold;
    font-size: 1.1em;
  }

  .e-rokuyo {
    font-size: 0.85em;
    color: #888;
  }

  .e-close {
    margin-left: auto;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 14px;
    color: #888;
  }

  .e-holiday {
    padding: 4px 8px;
    margin-bottom: 8px;
    background: #fff3e0;
    border-radius: 4px;
    color: #e65100;
    font-size: 0.95em;
  }

  .e-columns {
    margin-bottom: 8px;
  }

  .e-columns-title {
    font-weight: bold;
    margin-bottom: 4px;
    font-size: 0.9em;
    color: #555;
  }

  .e-col-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 0;
    font-size: 0.9em;
    border-bottom: 1px solid #f0f0f0;
  }

  .e-col-item.is-editable {
    cursor: pointer;
    border-radius: 3px;
    padding: 3px 4px;
  }

  .e-col-item.is-editable:hover {
    background: #f9f0ff;
  }

  .e-col-name {
    color: #888;
    flex-shrink: 0;
  }

  .e-col-name::after {
    content: ":";
  }

  .e-col-value {
    color: #6a1b9a;
    font-weight: bold;
  }

  .e-col-empty {
    color: #ccc;
  }

  .e-col-input {
    flex: 1;
    border: 1px solid #ce93d8;
    border-radius: 4px;
    padding: 2px 6px;
    font-size: 13px;
    outline: none;
  }

  .e-col-input:focus {
    border-color: #6a1b9a;
  }

  .e-memos-title {
    font-weight: bold;
    margin-bottom: 4px;
    font-size: 0.9em;
    color: #555;
  }

  .e-empty {
    font-size: 0.85em;
    color: #aaa;
    margin-bottom: 6px;
  }

  .e-memo-item {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 3px 0;
    border-bottom: 1px solid #f0f0f0;
  }

  .e-memo-text {
    flex: 1;
    cursor: pointer;
    padding: 2px 4px;
    border-radius: 3px;
  }

  .e-memo-text:hover {
    background: #f5f5f5;
  }

  .e-remove {
    border: none;
    background: none;
    cursor: pointer;
    font-size: 11px;
    color: #ccc;
    padding: 2px;
  }

  .e-remove:hover {
    color: #c62828;
  }

  .e-add {
    display: flex;
    gap: 4px;
    margin-top: 6px;
  }

  .e-input {
    flex: 1;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 4px 8px;
    font-size: 13px;
    outline: none;
  }

  .e-input:focus {
    border-color: #1976d2;
  }

  .e-add-btn {
    border: 1px solid #1976d2;
    background: #1976d2;
    color: white;
    border-radius: 4px;
    padding: 4px 10px;
    font-size: 12px;
    cursor: pointer;
  }

  .e-add-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;
