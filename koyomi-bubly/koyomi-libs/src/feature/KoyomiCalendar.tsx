'use client';

/**
 * 暦のカレンダー（月ごと）。
 *
 * 祝日一覧とメモ帳を持ち、カレンダーに表示する。
 * いまは useState で管理（世界線やReduxには載せない）。
 * 永続化は次のステップ。
 */
import { FC, useCallback, useMemo, useState } from "react";
import {
  rokuyoOf,
  HolidayCalendar as HolidayCalendarModel,
  DayMemoBook,
  KoyomiColumnBook,
  japaneseHolidayCalendar,
} from "@bublys-org/koyomi-model";
import styled from "styled-components";
import { RokuyoCalendarView, type DayInfo } from "../ui/RokuyoCalendarView.js";
import { DayDetailView } from "../ui/DayDetailView.js";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

type Props = {
  year?: number;
  month?: number;
  /** 外から祝日一覧を渡す（省略時は空） */
  holidays?: HolidayCalendarModel;
  /** 外からメモ帳を渡す（省略時は空） */
  memoBook?: DayMemoBook;
  /** メモ帳が変わったとき */
  onMemoBookChange?: (book: DayMemoBook) => void;
  /** 外からカテゴリー列帳を渡す（省略時は空） */
  columnBook?: KoyomiColumnBook;
  /** カテゴリー列帳が変わったとき */
  onColumnBookChange?: (book: KoyomiColumnBook) => void;
};

export const KoyomiCalendar: FC<Props> = ({
  year,
  month,
  holidays: externalHolidays,
  memoBook: externalMemoBook,
  onMemoBookChange,
  columnBook: externalColumnBook,
  onColumnBookChange,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }, []);

  const [shown, setShown] = useState({
    year: year ?? today.year,
    month: month ?? today.month,
  });

  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const [internalMemoBook, setInternalMemoBook] = useState(() => DayMemoBook.empty());
  const memoBook = externalMemoBook ?? internalMemoBook;
  const updateMemoBook = useCallback(
    (book: DayMemoBook) => {
      if (onMemoBookChange) {
        onMemoBookChange(book);
      } else {
        setInternalMemoBook(book);
      }
    },
    [onMemoBookChange],
  );

  const [internalColumnBook, setInternalColumnBook] = useState(() => KoyomiColumnBook.empty());
  const columnBook = externalColumnBook ?? internalColumnBook;
  const updateColumnBook = useCallback(
    (book: KoyomiColumnBook) => {
      if (onColumnBookChange) {
        onColumnBookChange(book);
      } else {
        setInternalColumnBook(book);
      }
    },
    [onColumnBookChange],
  );

  const [columnPanelOpen, setColumnPanelOpen] = useState(false);
  const [pasteTarget, setPasteTarget] = useState<string | null>(null);
  const [pasteDraft, setPasteDraft] = useState("");
  const [newColumnName, setNewColumnName] = useState("");

  const holidays =
    externalHolidays ?? japaneseHolidayCalendar(shown.year);

  const shift = (n: number) =>
    setShown(({ year: y, month: m }) => {
      const d = new Date(y, m - 1 + n, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });

  const daysInMonth = new Date(shown.year, shown.month, 0).getDate();
  const dayInfoMap = useMemo(() => {
    const map = new Map<number, DayInfo>();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = { year: shown.year, month: shown.month, day: d };
      const holiday = holidays.holidayOf(date);
      const memos = memoBook.memosOf(date);
      const columns = columnBook.textsOf(date);
      if (holiday || memos.length > 0 || columns.length > 0) {
        map.set(d, { holiday, memos, columns });
      }
    }
    return map;
  }, [shown.year, shown.month, daysInMonth, holidays, memoBook, columnBook]);

  const selectedDate = selectedDay
    ? { year: shown.year, month: shown.month, day: selectedDay }
    : null;
  const selectedWd = selectedDay
    ? new Date(shown.year, shown.month - 1, selectedDay).getDay()
    : 0;

  const handlePaste = () => {
    if (!pasteTarget || !pasteDraft.trim()) return;
    const col = columnBook.column(pasteTarget);
    if (!col) return;
    const updated = col.pasteMonth(shown.year, shown.month, pasteDraft);
    updateColumnBook(columnBook.updateColumn(updated));
    setPasteDraft("");
    setPasteTarget(null);
  };

  const handleAddColumn = () => {
    const name = newColumnName.trim();
    if (!name) return;
    updateColumnBook(columnBook.addColumn(name));
    setNewColumnName("");
  };

  return (
    <StyledWrapper>
      <RokuyoCalendarView
        year={shown.year}
        month={shown.month}
        today={today}
        dayInfoMap={dayInfoMap}
        onDayClick={(day) => setSelectedDay(day === selectedDay ? null : day)}
        onPrev={() => {
          shift(-1);
          setSelectedDay(null);
        }}
        onNext={() => {
          shift(1);
          setSelectedDay(null);
        }}
      />


      <div className="e-column-panel">
        <button
          type="button"
          className="e-column-toggle"
          onClick={() => setColumnPanelOpen(!columnPanelOpen)}
        >
          <span className={`e-toggle-arrow${columnPanelOpen ? " is-open" : ""}`}>›</span>
          カテゴリー列{columnBook.names.length > 0 && ` (${columnBook.names.length})`}
        </button>
        {columnPanelOpen && (
          <div className="e-column-body">
            {columnBook.names.map((name) => (
              <div key={name} className="e-column-row">
                <span className="e-column-name">{name}</span>
                <button
                  type="button"
                  className="e-column-paste-btn"
                  onClick={() => setPasteTarget(pasteTarget === name ? null : name)}
                >
                  {pasteTarget === name ? "閉じる" : "貼り付け"}
                </button>
                <button
                  type="button"
                  className="e-column-remove-btn"
                  onClick={() => updateColumnBook(columnBook.removeColumn(name))}
                >
                  ✕
                </button>
              </div>
            ))}
            {pasteTarget && (
              <div className="e-paste-area">
                <div className="e-paste-label">
                  「{pasteTarget}」— {shown.year}年{shown.month}月（1行=1日）
                </div>
                <textarea
                  className="e-paste-input"
                  value={pasteDraft}
                  onChange={(e) => setPasteDraft(e.target.value)}
                  placeholder={"1日目のデータ\n2日目のデータ\n3日目のデータ\n…"}
                  rows={8}
                />
                <button
                  type="button"
                  className="e-paste-apply"
                  onClick={handlePaste}
                  disabled={!pasteDraft.trim()}
                >
                  適用
                </button>
              </div>
            )}
            <div className="e-add-column">
              <input
                type="text"
                value={newColumnName}
                onChange={(e) => setNewColumnName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddColumn(); }}
                placeholder="カテゴリー名…"
                className="e-add-column-input"
              />
              <button
                type="button"
                onClick={handleAddColumn}
                disabled={!newColumnName.trim()}
                className="e-add-column-btn"
              >
                追加
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedDate && (
        <DayDetailView
          year={selectedDate.year}
          month={selectedDate.month}
          day={selectedDate.day}
          weekday={WEEKDAYS[selectedWd]}
          rokuyo={rokuyoOf(selectedDate) ?? undefined}
          holiday={holidays.holidayOf(selectedDate)}
          columns={columnBook.textsOf(selectedDate)}
          allColumnNames={columnBook.names}
          onColumnChange={(name, text) => {
            const col = columnBook.column(name);
            if (!col) return;
            updateColumnBook(columnBook.updateColumn(col.set(selectedDate, text)));
          }}
          memos={memoBook.memosOf(selectedDate)}
          onAddMemo={(text) =>
            updateMemoBook(memoBook.addMemo(selectedDate, { text }))
          }
          onRemoveMemo={(index) =>
            updateMemoBook(memoBook.removeMemo(selectedDate, index))
          }
          onUpdateMemo={(index, text) =>
            updateMemoBook(memoBook.updateMemo(selectedDate, index, { text }))
          }
          onClose={() => setSelectedDay(null)}
        />
      )}
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  .e-column-panel {
    padding: 4px 8px;
    font-size: 13px;
  }

  .e-column-toggle {
    display: flex;
    align-items: center;
    gap: 4px;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 0.85em;
    color: #888;
    padding: 2px 0;
  }

  .e-column-toggle:hover {
    color: #555;
  }

  .e-toggle-arrow {
    display: inline-block;
    transition: transform 0.15s;
    font-size: 1.1em;
  }

  .e-toggle-arrow.is-open {
    transform: rotate(90deg);
  }

  .e-column-body {
    margin-top: 4px;
    padding-left: 4px;
  }

  .e-column-row {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 3px 0;
    border-bottom: 1px solid #f0f0f0;
  }

  .e-column-name {
    flex: 1;
    font-size: 0.9em;
  }

  .e-column-paste-btn {
    border: 1px solid #6a1b9a;
    background: white;
    color: #6a1b9a;
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 11px;
    cursor: pointer;
  }

  .e-column-remove-btn {
    border: none;
    background: none;
    cursor: pointer;
    font-size: 11px;
    color: #ccc;
    padding: 2px;
  }

  .e-column-remove-btn:hover {
    color: #c62828;
  }

  .e-paste-area {
    margin: 6px 0;
    padding: 8px;
    background: #f9f0ff;
    border-radius: 4px;
  }

  .e-paste-label {
    font-size: 0.85em;
    color: #6a1b9a;
    margin-bottom: 4px;
  }

  .e-paste-input {
    width: 100%;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 6px 8px;
    font-size: 12px;
    font-family: monospace;
    resize: vertical;
    outline: none;
    box-sizing: border-box;
  }

  .e-paste-input:focus {
    border-color: #6a1b9a;
  }

  .e-paste-apply {
    margin-top: 4px;
    border: 1px solid #6a1b9a;
    background: #6a1b9a;
    color: white;
    border-radius: 4px;
    padding: 4px 12px;
    font-size: 12px;
    cursor: pointer;
  }

  .e-paste-apply:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .e-add-column {
    display: flex;
    gap: 4px;
    margin-top: 6px;
  }

  .e-add-column-input {
    flex: 1;
    border: 1px solid #ddd;
    border-radius: 4px;
    padding: 4px 8px;
    font-size: 12px;
    outline: none;
  }

  .e-add-column-input:focus {
    border-color: #6a1b9a;
  }

  .e-add-column-btn {
    border: 1px solid #6a1b9a;
    background: #6a1b9a;
    color: white;
    border-radius: 4px;
    padding: 4px 10px;
    font-size: 12px;
    cursor: pointer;
  }

  .e-add-column-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;
