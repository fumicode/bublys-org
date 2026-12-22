import { describe, it, expect } from "vitest";
import { DayMemoBook } from "./dayMemo.js";
import type { CalendarDate } from "./kyureki.js";

const dec3: CalendarDate = { year: 2026, month: 12, day: 3 };
const dec4: CalendarDate = { year: 2026, month: 12, day: 4 };

describe("DayMemoBook", () => {
  it("空の帳から始められる", () => {
    const book = DayMemoBook.empty();
    expect(book.memosOf(dec3)).toEqual([]);
  });

  it("メモを追加できる", () => {
    const book = DayMemoBook.empty().addMemo(dec3, { text: "研修会議 10:00〜12:00" });
    expect(book.memosOf(dec3)).toEqual([{ text: "研修会議 10:00〜12:00" }]);
  });

  it("同じ日に複数のメモを追加できる", () => {
    const book = DayMemoBook.empty()
      .addMemo(dec3, { text: "研修会議 10:00〜12:00" })
      .addMemo(dec3, { text: "院内感染対策委員会 14:00" });
    expect(book.memosOf(dec3)).toHaveLength(2);
    expect(book.memosOf(dec3)[0].text).toBe("研修会議 10:00〜12:00");
    expect(book.memosOf(dec3)[1].text).toBe("院内感染対策委員会 14:00");
  });

  it("異なる日のメモは独立", () => {
    const book = DayMemoBook.empty()
      .addMemo(dec3, { text: "研修" })
      .addMemo(dec4, { text: "会議" });
    expect(book.memosOf(dec3)).toEqual([{ text: "研修" }]);
    expect(book.memosOf(dec4)).toEqual([{ text: "会議" }]);
  });

  it("メモを除ける", () => {
    const book = DayMemoBook.empty()
      .addMemo(dec3, { text: "研修" })
      .addMemo(dec3, { text: "会議" })
      .removeMemo(dec3, 0);
    expect(book.memosOf(dec3)).toEqual([{ text: "会議" }]);
  });

  it("最後のメモを除くとエントリごと消える", () => {
    const book = DayMemoBook.empty()
      .addMemo(dec3, { text: "研修" })
      .removeMemo(dec3, 0);
    expect(book.memosOf(dec3)).toEqual([]);
    expect(book.state.entries).toHaveLength(0);
  });

  it("メモを書き換えられる", () => {
    const book = DayMemoBook.empty()
      .addMemo(dec3, { text: "研修" })
      .updateMemo(dec3, 0, { text: "研修（午後に変更）" });
    expect(book.memosOf(dec3)).toEqual([{ text: "研修（午後に変更）" }]);
  });
});
