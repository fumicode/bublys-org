import { describe, it, expect } from "vitest";
import { isIchiryuManbai } from "./ichiryuManbai.js";

describe("isIchiryuManbai", () => {
  it("一粒万倍日と判定される日がある", () => {
    // 2026年の一粒万倍日を数える（1年で50日前後あるはず）
    let count = 0;
    for (let m = 1; m <= 12; m++) {
      const daysInMonth = new Date(2026, m, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        if (isIchiryuManbai({ year: 2026, month: m, day: d })) count++;
      }
    }
    // 一粒万倍日は年に約50〜60日
    expect(count).toBeGreaterThan(40);
    expect(count).toBeLessThan(70);
  });

  it("旧暦の範囲外は false", () => {
    expect(isIchiryuManbai({ year: 2000, month: 1, day: 1 })).toBe(false);
  });

  it("連続する日が全部一粒万倍日にはならない", () => {
    // 7日連続で全部 true にはならないはず
    let consecutive = 0;
    for (let d = 1; d <= 28; d++) {
      if (isIchiryuManbai({ year: 2026, month: 6, day: d })) {
        consecutive++;
      } else {
        consecutive = 0;
      }
      expect(consecutive).toBeLessThan(3);
    }
  });
});
