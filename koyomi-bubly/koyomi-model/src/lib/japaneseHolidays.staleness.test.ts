/**
 * 祝日の生成物が、スクリプトで作り直したものと一致することを確かめる。
 * 食い違ったら:
 *   node koyomi-bubly/tools/generate-holidays.mjs 2020 2032 > koyomi-bubly/koyomi-model/src/lib/japaneseHolidays.ts
 */
import { describe, it, expect } from "vitest";
import { execSync } from "child_process";
import { readFileSync } from "fs";
import { resolve } from "path";

describe("祝日の生成物", () => {
  it("スクリプトで作り直したものと一致する", () => {
    const generated = execSync(
      "node koyomi-bubly/tools/generate-holidays.mjs 2020 2032",
      { cwd: resolve(import.meta.dirname, "../../../.."), encoding: "utf-8" },
    );
    const current = readFileSync(
      resolve(import.meta.dirname, "japaneseHolidays.ts"),
      "utf-8",
    );
    expect(current).toBe(generated);
  });
});
