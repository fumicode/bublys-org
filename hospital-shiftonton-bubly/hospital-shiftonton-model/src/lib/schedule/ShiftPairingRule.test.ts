import { describe, test, expect } from "vitest";
import { ShiftPairingRule } from "./ShiftPairingRule.js";

describe("ShiftPairingRule", () => {
  const rule = new ShiftPairingRule({
    key: "p-to-d",
    label: "準夜→深夜",
    pairs: [
      { from: "準夜", to: "深夜" },
      { from: "準夜リーダー", to: "深夜リーダー" },
      { from: "準夜変則3", to: "深夜変則3" },
      { from: "準夜変則3リーダー", to: "深夜変則3リーダー" },
    ],
  });

  test("前日が準夜なら翌日は深夜のみ許可", () => {
    expect(rule.allowsNextDay("準夜", "深夜")).toBe(true);
    expect(rule.allowsNextDay("準夜", "日勤")).toBe(false);
    expect(rule.allowsNextDay("準夜", "準夜")).toBe(false);
  });

  test("翌日が対象外（休みなど）なら許可しない", () => {
    expect(rule.allowsNextDay("準夜", undefined)).toBe(false);
  });

  test("リーダー同士のペアリング", () => {
    expect(rule.allowsNextDay("準夜リーダー", "深夜リーダー")).toBe(true);
    expect(rule.allowsNextDay("準夜リーダー", "深夜")).toBe(false);
  });

  test("変則3同士のペアリング", () => {
    expect(rule.allowsNextDay("準夜変則3", "深夜変則3")).toBe(true);
    expect(rule.allowsNextDay("準夜変則3", "深夜変則3リーダー")).toBe(false);
  });

  test("変則3リーダー同士のペアリング", () => {
    expect(rule.allowsNextDay("準夜変則3リーダー", "深夜変則3リーダー")).toBe(true);
    expect(rule.allowsNextDay("準夜変則3リーダー", "深夜変則3")).toBe(false);
  });

  test("対象外の勤務帯なら何でも許可", () => {
    expect(rule.allowsNextDay("日勤", "日勤")).toBe(true);
    expect(rule.allowsNextDay("日勤", undefined)).toBe(true);
  });

  test("前日が未定なら何でも許可", () => {
    expect(rule.allowsNextDay(undefined, "深夜")).toBe(true);
  });

  test("pairedTo で対応する to を引ける", () => {
    expect(rule.pairedTo("準夜")).toBe("深夜");
    expect(rule.pairedTo("準夜リーダー")).toBe("深夜リーダー");
    expect(rule.pairedTo("日勤")).toBeUndefined();
  });

  test("allShiftNames で from と to の全名前を返す", () => {
    expect(rule.allShiftNames).toEqual([
      "準夜", "準夜リーダー", "準夜変則3", "準夜変則3リーダー",
      "深夜", "深夜リーダー", "深夜変則3", "深夜変則3リーダー",
    ]);
  });

  test("pairedFrom で対応する from を引ける", () => {
    expect(rule.pairedFrom("深夜")).toBe("準夜");
    expect(rule.pairedFrom("深夜リーダー")).toBe("準夜リーダー");
    expect(rule.pairedFrom("日勤")).toBeUndefined();
  });

  test("逆方向: 翌日が深夜なら前日は準夜のみ許可", () => {
    expect(rule.allowsPrevDay("深夜", "準夜")).toBe(true);
    expect(rule.allowsPrevDay("深夜", "日勤")).toBe(false);
    expect(rule.allowsPrevDay("深夜", undefined)).toBe(false);
  });

  test("逆方向: 翌日が対象外なら何でも許可", () => {
    expect(rule.allowsPrevDay("日勤", "準夜")).toBe(true);
    expect(rule.allowsPrevDay("日勤", undefined)).toBe(true);
  });

  test("逆方向: 翌日が未定なら何でも許可", () => {
    expect(rule.allowsPrevDay(undefined, "準夜")).toBe(true);
  });

  test("逆方向: リーダー同士のペアリング", () => {
    expect(rule.allowsPrevDay("深夜リーダー", "準夜リーダー")).toBe(true);
    expect(rule.allowsPrevDay("深夜リーダー", "準夜")).toBe(false);
  });

  test("describe でペア対応表を出す", () => {
    expect(rule.describe()).toContain("準夜→深夜");
    expect(rule.describe()).toContain("準夜リーダー→深夜リーダー");
  });
});
