import { describe, it, expect } from "vitest";
import { etoOf } from "./eto.js";

describe("etoOf", () => {
  it("基準日 2000-01-07 は甲子（番号 0）", () => {
    const e = etoOf({ year: 2000, month: 1, day: 7 });
    expect(e.index).toBe(0);
    expect(e.label).toBe("甲子");
  });

  it("2000-01-08 は乙丑（番号 1）", () => {
    const e = etoOf({ year: 2000, month: 1, day: 8 });
    expect(e.index).toBe(1);
    expect(e.label).toBe("乙丑");
  });

  it("60日後は同じ甲子に戻る", () => {
    const e = etoOf({ year: 2000, month: 3, day: 7 });
    expect(e.index).toBe(0);
    expect(e.label).toBe("甲子");
  });

  it("2026-01-01 の干支が正しい", () => {
    // 2000-01-07 から 2026-01-01 は 9491日。9491 % 60 = 11
    const e = etoOf({ year: 2026, month: 1, day: 1 });
    expect(e.index).toBe(11);
    expect(e.kan).toBe("乙");
    expect(e.shi).toBe("亥");
    expect(e.label).toBe("乙亥");
  });
});
