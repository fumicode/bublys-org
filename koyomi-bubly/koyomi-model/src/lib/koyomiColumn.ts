/**
 * カテゴリー列 — 任意の暦情報を日ごとに持つ。
 *
 * 「十干十二支」「天赦日」「マヤ暦」など、計算で出せないものを
 * コピペで一括入力するための仕組み。
 * 1行 = 1日分のテキストとして、複数行テキストから月のデータを一括で取り込む。
 */
import type { CalendarDate } from "./kyureki.js";
import { dateKey } from "./dateKey.js";

/** カテゴリー列の1日分 */
export type ColumnEntry = {
  readonly date: CalendarDate;
  readonly text: string;
};

/** カテゴリー列の保存形 */
export type KoyomiColumnState = {
  readonly name: string;
  readonly entries: readonly ColumnEntry[];
};

/**
 * 1つのカテゴリー列。不変。
 */
export class KoyomiColumn {
  private readonly byKey: ReadonlyMap<string, ColumnEntry>;

  constructor(readonly state: KoyomiColumnState) {
    const map = new Map<string, ColumnEntry>();
    for (const entry of state.entries) {
      map.set(dateKey(entry.date), entry);
    }
    this.byKey = map;
  }

  get name(): string {
    return this.state.name;
  }

  /** その日のテキスト。なければ undefined */
  textOf(date: CalendarDate): string | undefined {
    return this.byKey.get(dateKey(date))?.text;
  }

  /** 1日分を設定した新しい列を返す。空文字なら削除 */
  set(date: CalendarDate, text: string): KoyomiColumn {
    const key = dateKey(date);
    if (!text) {
      return new KoyomiColumn({
        ...this.state,
        entries: this.state.entries.filter((e) => dateKey(e.date) !== key),
      });
    }
    const entry: ColumnEntry = { date, text };
    const exists = this.byKey.has(key);
    const entries = exists
      ? this.state.entries.map((e) => (dateKey(e.date) === key ? entry : e))
      : [...this.state.entries, entry];
    return new KoyomiColumn({ ...this.state, entries });
  }

  /**
   * 複数行テキストから月のデータを一括入力。
   * 1行目 = 1日、2行目 = 2日、…。空行はその日のデータを消す。
   * 既存の他の月のデータは保持する。
   */
  pasteMonth(year: number, month: number, text: string): KoyomiColumn {
    const lines = text.split("\n");
    const daysInMonth = new Date(year, month, 0).getDate();

    const prefix = `${String(year)}-${String(month).padStart(2, "0")}-`;
    let entries = this.state.entries.filter(
      (e) => !dateKey(e.date).startsWith(prefix),
    );

    const count = Math.min(lines.length, daysInMonth);
    for (let i = 0; i < count; i++) {
      const trimmed = lines[i].trim();
      if (trimmed) {
        entries = [...entries, { date: { year, month, day: i + 1 }, text: trimmed }];
      }
    }

    return new KoyomiColumn({ ...this.state, entries });
  }

  static create(name: string): KoyomiColumn {
    return new KoyomiColumn({ name, entries: [] });
  }
}

/** 複数カテゴリー列の保存形 */
export type KoyomiColumnBookState = {
  readonly columns: readonly KoyomiColumnState[];
};

/**
 * カテゴリー列の集まり。不変。
 */
export class KoyomiColumnBook {
  private readonly byName: ReadonlyMap<string, KoyomiColumn>;

  constructor(readonly state: KoyomiColumnBookState) {
    const map = new Map<string, KoyomiColumn>();
    for (const col of state.columns) {
      map.set(col.name, new KoyomiColumn(col));
    }
    this.byName = map;
  }

  /** すべてのカテゴリー列名 */
  get names(): readonly string[] {
    return this.state.columns.map((c) => c.name);
  }

  /** 名前でカテゴリー列を取得 */
  column(name: string): KoyomiColumn | undefined {
    return this.byName.get(name);
  }

  /** カテゴリー列を追加した新しい帳を返す。同名があれば何もしない */
  addColumn(name: string): KoyomiColumnBook {
    if (this.byName.has(name)) return this;
    return new KoyomiColumnBook({
      columns: [...this.state.columns, { name, entries: [] }],
    });
  }

  /** カテゴリー列を削除した新しい帳を返す */
  removeColumn(name: string): KoyomiColumnBook {
    if (!this.byName.has(name)) return this;
    return new KoyomiColumnBook({
      columns: this.state.columns.filter((c) => c.name !== name),
    });
  }

  /** カテゴリー列を更新した新しい帳を返す */
  updateColumn(column: KoyomiColumn): KoyomiColumnBook {
    const name = column.name;
    if (!this.byName.has(name)) return this;
    return new KoyomiColumnBook({
      columns: this.state.columns.map((c) =>
        c.name === name ? column.state : c,
      ),
    });
  }

  /** ある日の全カテゴリー列のテキストを取得 */
  textsOf(date: CalendarDate): readonly { name: string; text: string }[] {
    const result: { name: string; text: string }[] = [];
    for (const [name, col] of this.byName) {
      const text = col.textOf(date);
      if (text) result.push({ name, text });
    }
    return result;
  }

  static empty(): KoyomiColumnBook {
    return new KoyomiColumnBook({ columns: [] });
  }
}
