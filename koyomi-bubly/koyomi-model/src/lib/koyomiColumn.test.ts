import { describe, it, expect } from "vitest";
import { KoyomiColumn, KoyomiColumnBook } from "./koyomiColumn.js";

describe("KoyomiColumn", () => {
  it("create で空の列ができる", () => {
    const col = KoyomiColumn.create("十干十二支");
    expect(col.name).toBe("十干十二支");
    expect(col.textOf({ year: 2026, month: 1, day: 1 })).toBeUndefined();
  });

  it("set でテキストを設定・取得できる", () => {
    const col = KoyomiColumn.create("天赦日")
      .set({ year: 2026, month: 3, day: 5 }, "天赦日");
    expect(col.textOf({ year: 2026, month: 3, day: 5 })).toBe("天赦日");
    expect(col.textOf({ year: 2026, month: 3, day: 6 })).toBeUndefined();
  });

  it("set で空文字を渡すと削除される", () => {
    const col = KoyomiColumn.create("test")
      .set({ year: 2026, month: 1, day: 1 }, "あり")
      .set({ year: 2026, month: 1, day: 1 }, "");
    expect(col.textOf({ year: 2026, month: 1, day: 1 })).toBeUndefined();
    expect(col.state.entries).toHaveLength(0);
  });

  it("pasteMonth で複数行テキストから一括入力できる", () => {
    const text = "甲子\n乙丑\n丙寅";
    const col = KoyomiColumn.create("十干十二支").pasteMonth(2026, 6, text);
    expect(col.textOf({ year: 2026, month: 6, day: 1 })).toBe("甲子");
    expect(col.textOf({ year: 2026, month: 6, day: 2 })).toBe("乙丑");
    expect(col.textOf({ year: 2026, month: 6, day: 3 })).toBe("丙寅");
    expect(col.textOf({ year: 2026, month: 6, day: 4 })).toBeUndefined();
  });

  it("pasteMonth の空行はスキップされる", () => {
    const text = "甲子\n\n丙寅";
    const col = KoyomiColumn.create("test").pasteMonth(2026, 1, text);
    expect(col.textOf({ year: 2026, month: 1, day: 1 })).toBe("甲子");
    expect(col.textOf({ year: 2026, month: 1, day: 2 })).toBeUndefined();
    expect(col.textOf({ year: 2026, month: 1, day: 3 })).toBe("丙寅");
  });

  it("pasteMonth は他の月のデータを保持する", () => {
    const col = KoyomiColumn.create("test")
      .set({ year: 2026, month: 5, day: 10 }, "既存データ")
      .pasteMonth(2026, 6, "新データ");
    expect(col.textOf({ year: 2026, month: 5, day: 10 })).toBe("既存データ");
    expect(col.textOf({ year: 2026, month: 6, day: 1 })).toBe("新データ");
  });

  it("pasteMonth は同じ月の既存データを上書きする", () => {
    const col = KoyomiColumn.create("test")
      .set({ year: 2026, month: 6, day: 1 }, "古い")
      .pasteMonth(2026, 6, "新しい");
    expect(col.textOf({ year: 2026, month: 6, day: 1 })).toBe("新しい");
  });

  it("pasteMonth は月の日数を超える行を無視する", () => {
    const lines = Array.from({ length: 35 }, (_, i) => `day${i + 1}`);
    const col = KoyomiColumn.create("test").pasteMonth(2026, 2, lines.join("\n"));
    expect(col.textOf({ year: 2026, month: 2, day: 28 })).toBe("day28");
    expect(col.state.entries).toHaveLength(28);
  });
});

describe("KoyomiColumnBook", () => {
  it("empty で空の帳ができる", () => {
    const book = KoyomiColumnBook.empty();
    expect(book.names).toEqual([]);
  });

  it("addColumn でカテゴリーを追加できる", () => {
    const book = KoyomiColumnBook.empty()
      .addColumn("十干十二支")
      .addColumn("天赦日");
    expect(book.names).toEqual(["十干十二支", "天赦日"]);
  });

  it("addColumn は同名を重複追加しない", () => {
    const book = KoyomiColumnBook.empty()
      .addColumn("test")
      .addColumn("test");
    expect(book.names).toEqual(["test"]);
  });

  it("removeColumn でカテゴリーを削除できる", () => {
    const book = KoyomiColumnBook.empty()
      .addColumn("A")
      .addColumn("B")
      .removeColumn("A");
    expect(book.names).toEqual(["B"]);
  });

  it("updateColumn でカテゴリーを更新できる", () => {
    const book = KoyomiColumnBook.empty().addColumn("test");
    const col = book.column("test")!.set({ year: 2026, month: 1, day: 1 }, "データ");
    const updated = book.updateColumn(col);
    expect(updated.column("test")!.textOf({ year: 2026, month: 1, day: 1 })).toBe("データ");
  });

  it("textsOf である日の全カテゴリーのテキストを取得できる", () => {
    const date = { year: 2026, month: 6, day: 1 };
    let book = KoyomiColumnBook.empty()
      .addColumn("干支")
      .addColumn("特異日");
    const col1 = book.column("干支")!.set(date, "甲子");
    book = book.updateColumn(col1);
    const col2 = book.column("特異日")!.set(date, "天赦日");
    book = book.updateColumn(col2);

    const texts = book.textsOf(date);
    expect(texts).toEqual([
      { name: "干支", text: "甲子" },
      { name: "特異日", text: "天赦日" },
    ]);
  });

  it("textsOf はデータのない日には空配列を返す", () => {
    const book = KoyomiColumnBook.empty().addColumn("test");
    expect(book.textsOf({ year: 2026, month: 1, day: 1 })).toEqual([]);
  });
});
