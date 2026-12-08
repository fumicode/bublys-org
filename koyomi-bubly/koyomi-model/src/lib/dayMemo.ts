/**
 * 日のメモ — 自由テキストで、1日に複数付けられる。
 *
 * 「12/3 研修会議 10:00〜12:00」のような事実の整理に使う。
 * 構造化やタグ付けは第1スコープでは行わない。
 */
import type { CalendarDate } from "./kyureki.js";
import { dateKey } from "./dateKey.js";

/** メモの1件 */
export type DayMemo = {
  readonly text: string;
};

/** ある日のメモ群 */
export type DayMemoEntry = {
  readonly date: CalendarDate;
  readonly memos: readonly DayMemo[];
};

/** メモ帳の保存形 */
export type DayMemoBookState = {
  readonly entries: readonly DayMemoEntry[];
};

/**
 * 日付ごとのメモの集まり。不変。
 */
export class DayMemoBook {
  private readonly byKey: ReadonlyMap<string, DayMemoEntry>;

  constructor(readonly state: DayMemoBookState) {
    const map = new Map<string, DayMemoEntry>();
    for (const entry of state.entries) {
      map.set(dateKey(entry.date), entry);
    }
    this.byKey = map;
  }

  /** その日のメモ。なければ空配列 */
  memosOf(date: CalendarDate): readonly DayMemo[] {
    return this.byKey.get(dateKey(date))?.memos ?? [];
  }

  /** メモを1件追加した新しい帳を返す */
  addMemo(date: CalendarDate, memo: DayMemo): DayMemoBook {
    const key = dateKey(date);
    const existing = this.byKey.get(key);
    const memos = existing ? [...existing.memos, memo] : [memo];
    return this.withEntry({ date, memos });
  }

  /** 指定インデックスのメモを除いた新しい帳を返す */
  removeMemo(date: CalendarDate, index: number): DayMemoBook {
    const key = dateKey(date);
    const existing = this.byKey.get(key);
    if (!existing) return this;
    const memos = existing.memos.filter((_, i) => i !== index);
    if (memos.length === 0) {
      return new DayMemoBook({
        entries: this.state.entries.filter((e) => dateKey(e.date) !== key),
      });
    }
    return this.withEntry({ date, memos });
  }

  /** 指定インデックスのメモを書き換えた新しい帳を返す */
  updateMemo(date: CalendarDate, index: number, memo: DayMemo): DayMemoBook {
    const key = dateKey(date);
    const existing = this.byKey.get(key);
    if (!existing) return this;
    const memos = existing.memos.map((m, i) => (i === index ? memo : m));
    return this.withEntry({ date, memos });
  }

  private withEntry(entry: DayMemoEntry): DayMemoBook {
    const key = dateKey(entry.date);
    const entries = this.state.entries.some((e) => dateKey(e.date) === key)
      ? this.state.entries.map((e) => (dateKey(e.date) === key ? entry : e))
      : [...this.state.entries, entry];
    return new DayMemoBook({ entries });
  }

  /** 空のメモ帳 */
  static empty(): DayMemoBook {
    return new DayMemoBook({ entries: [] });
  }
}
