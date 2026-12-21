import { describe, it, expect } from "vitest";
import { isTensha } from "./tensha.js";
import { etoOf } from "./eto.js";

describe("isTensha", () => {
  it("天赦日は年に5〜6回", () => {
    let count = 0;
    const days: string[] = [];
    for (let m = 1; m <= 12; m++) {
      const daysInMonth = new Date(2026, m, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        if (isTensha({ year: 2026, month: m, day: d })) {
          count++;
          days.push(`${m}/${d}`);
        }
      }
    }
    expect(count).toBeGreaterThanOrEqual(4);
    expect(count).toBeLessThanOrEqual(7);
  });

  it("春の天赦日は戊寅", () => {
    // 2026年の春（立春2/4〜立夏5/5の前日）で天赦日を探す
    for (let m = 2; m <= 4; m++) {
      const daysInMonth = new Date(2026, m, 0).getDate();
      for (let d = 1; d <= daysInMonth; d++) {
        const date = { year: 2026, month: m, day: d };
        if (isTensha(date)) {
          const eto = etoOf(date);
          expect(eto.label).toBe("戊寅");
        }
      }
    }
  });

  it("テーブル範囲外は false", () => {
    expect(isTensha({ year: 2019, month: 6, day: 1 })).toBe(false);
    expect(isTensha({ year: 2033, month: 6, day: 1 })).toBe(false);
  });
});
