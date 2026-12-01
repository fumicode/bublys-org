import { describe, test, expect } from "vitest";
import { ShiftIntervalRule } from "./ShiftIntervalRule.js";

describe("ShiftIntervalRule", () => {
  describe("ブロックリスト（forbiddenNextShiftNames）", () => {
    const rule = new ShiftIntervalRule({
      key: "late",
      fromShiftName: "遅番",
      forbiddenNextShiftNames: ["早番", "中番"],
      minRestHours: 8,
    });

    test("前日が対象の勤務帯なら、禁止リストの勤務帯は入れない", () => {
      expect(rule.allowsNextDay("遅番", "早番")).toBe(false);
      expect(rule.allowsNextDay("遅番", "中番")).toBe(false);
    });

    test("禁止リストにない勤務帯は入れる", () => {
      expect(rule.allowsNextDay("遅番", "遅番")).toBe(true);
    });

    test("前日が対象外なら何でも入れる", () => {
      expect(rule.allowsNextDay("早番", "早番")).toBe(true);
    });

    test("休み・未定（undefined）は常に許可", () => {
      expect(rule.allowsNextDay("遅番", undefined)).toBe(true);
      expect(rule.allowsNextDay(undefined, "早番")).toBe(true);
    });

    test("label は fromShiftName + 明け", () => {
      expect(rule.label).toBe("遅番明け");
    });

    test("describe はブロックリスト形式", () => {
      expect(rule.describe()).toContain("入れない");
    });
  });

  describe("アローリスト（allowedNextShiftNames）", () => {
    const rule = new ShiftIntervalRule({
      key: "p-night",
      fromShiftNames: ["準夜", "準夜リーダー"],
      allowedNextShiftNames: ["深夜", "深夜リーダー"],
      label: "準夜明け",
      minRestHours: 8,
    });

    test("前日が対象の勤務帯なら、許可リストの勤務帯だけ入れる", () => {
      expect(rule.allowsNextDay("準夜", "深夜")).toBe(true);
      expect(rule.allowsNextDay("準夜", "深夜リーダー")).toBe(true);
      expect(rule.allowsNextDay("準夜リーダー", "深夜")).toBe(true);
    });

    test("許可リストにない勤務帯は入れない", () => {
      expect(rule.allowsNextDay("準夜", "日勤")).toBe(false);
      expect(rule.allowsNextDay("準夜", "準夜")).toBe(false);
      expect(rule.allowsNextDay("準夜リーダー", "早出")).toBe(false);
    });

    test("休み・未定（undefined）は常に許可", () => {
      expect(rule.allowsNextDay("準夜", undefined)).toBe(true);
    });

    test("前日が対象外なら何でも入れる", () => {
      expect(rule.allowsNextDay("日勤", "日勤")).toBe(true);
    });

    test("label は明示的に指定した値", () => {
      expect(rule.label).toBe("準夜明け");
    });

    test("describe はアローリスト形式", () => {
      expect(rule.describe()).toContain("のみ");
      expect(rule.describe()).toContain("準夜・準夜リーダー");
    });
  });

  describe("fromShiftNames（複数 from）", () => {
    test("fromShiftName（単数）は fromShiftNames の1要素として返る", () => {
      const rule = new ShiftIntervalRule({
        key: "test",
        fromShiftName: "遅番",
        forbiddenNextShiftNames: ["早番"],
      });
      expect(rule.fromShiftNames).toEqual(["遅番"]);
      expect(rule.fromShiftName).toBe("遅番");
    });

    test("fromShiftNames（複数）の先頭が fromShiftName になる", () => {
      const rule = new ShiftIntervalRule({
        key: "test",
        fromShiftNames: ["準夜", "準夜リーダー"],
        forbiddenNextShiftNames: [],
      });
      expect(rule.fromShiftName).toBe("準夜");
    });
  });

  describe("allShiftNames", () => {
    test("ブロックリストの場合、from と forbidden の全名前を返す", () => {
      const rule = new ShiftIntervalRule({
        key: "test",
        fromShiftName: "遅番",
        forbiddenNextShiftNames: ["早番", "中番"],
      });
      expect(rule.allShiftNames).toEqual(["遅番", "早番", "中番"]);
    });

    test("アローリストの場合、from と allowed の全名前を返す", () => {
      const rule = new ShiftIntervalRule({
        key: "test",
        fromShiftNames: ["準夜", "準夜リーダー"],
        allowedNextShiftNames: ["深夜", "深夜リーダー"],
      });
      expect(rule.allShiftNames).toEqual(["準夜", "準夜リーダー", "深夜", "深夜リーダー"]);
    });
  });
});
