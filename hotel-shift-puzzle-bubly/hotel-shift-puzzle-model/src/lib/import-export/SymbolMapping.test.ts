import { describe, it, expect } from "vitest";
import {
  GOVERNMENT_SYMBOL_MAPPING,
  GOVERNMENT_EXTRA_SYMBOL_ENTRIES,
  SymbolMapping,
  buildSymbolEntriesFromDutyTypeSet,
  buildSymbolMappingFromDutyTypeSet,
  dutyWishKey,
} from "./SymbolMapping.js";
import { createGovernmentDutyTypeSet } from "../schedule/DutyTypeSet.js";
import { DutyType } from "../schedule/DutyType.js";

describe("GOVERNMENT_SYMBOL_MAPPING", () => {
  const mapping = GOVERNMENT_SYMBOL_MAPPING;

  describe("休みの希望", () => {
    it("「週」は週休の希望", () => {
      const result = mapping.interpret("週");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("weekly"), preference: "want" }],
      });
    });

    it("「祝」は祝日の希望", () => {
      const result = mapping.interpret("祝");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("holiday"), preference: "want" }],
      });
    });
  });

  describe("休暇の希望", () => {
    it("「年」は年休の希望", () => {
      const result = mapping.interpret("年");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("annual-leave"), preference: "want" }],
      });
    });

    it("「PM年」は午後年休の希望", () => {
      const result = mapping.interpret("PM年");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("pm-annual-leave"), preference: "want" }],
      });
    });

    it("「介護」は介護休暇の希望", () => {
      const result = mapping.interpret("介護");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("care-leave"), preference: "want" }],
      });
    });
  });

  describe("勤務帯の希望", () => {
    it("「B」は B勤務の希望", () => {
      const result = mapping.interpret("B");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("shift-B"), preference: "want" }],
      });
    });

    it("「①」は ①勤務の希望", () => {
      const result = mapping.interpret("①");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("shift-①"), preference: "want" }],
      });
    });
  });

  describe("曖昧な希望（カンマ/or 区切り）", () => {
    it("「①ｏｒ②」は ①と② 両方の want", () => {
      const result = mapping.interpret("①ｏｒ②");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("shift-①"), preference: "want" },
          { optionKey: dutyWishKey("shift-②"), preference: "want" },
        ],
      });
    });

    it("半角の「①or②」も同じ", () => {
      const result = mapping.interpret("①or②");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("shift-①"), preference: "want" },
          { optionKey: dutyWishKey("shift-②"), preference: "want" },
        ],
      });
    });

    it("半角カンマ「①,②」も同じ", () => {
      const result = mapping.interpret("①,②");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("shift-①"), preference: "want" },
          { optionKey: dutyWishKey("shift-②"), preference: "want" },
        ],
      });
    });

    it("全角カンマ「①，②」も同じ", () => {
      const result = mapping.interpret("①，②");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("shift-①"), preference: "want" },
          { optionKey: dutyWishKey("shift-②"), preference: "want" },
        ],
      });
    });

    it("カンマの前後に空白があっても解釈できる", () => {
      const result = mapping.interpret("① , ②");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("shift-①"), preference: "want" },
          { optionKey: dutyWishKey("shift-②"), preference: "want" },
        ],
      });
    });

    it("3つ以上の希望もカンマで並べられる", () => {
      const result = mapping.interpret("①,②,A");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("shift-①"), preference: "want" },
          { optionKey: dutyWishKey("shift-②"), preference: "want" },
          { optionKey: dutyWishKey("shift-A"), preference: "want" },
        ],
      });
    });

    it("休暇と勤務帯を混ぜてカンマで並べられる", () => {
      const result = mapping.interpret("年,B");
      expect(result).toEqual({
        kind: "wish",
        options: [
          { optionKey: dutyWishKey("annual-leave"), preference: "want" },
          { optionKey: dutyWishKey("shift-B"), preference: "want" },
        ],
      });
    });

    it("未知の記号が混ざると全体が undefined", () => {
      expect(mapping.interpret("①,不明")).toBeUndefined();
    });

    it("確定休みが混ざると全体が undefined", () => {
      const withDayOff = mapping.addEntry({
        symbol: "確休",
        interpretation: { kind: "confirmed-day-off", reason: "weekly" },
        label: "確定休み",
      });
      expect(withDayOff.interpret("確休,①")).toBeUndefined();
    });

    it("1つだけの記号はカンマ区切りとして扱わない", () => {
      expect(mapping.interpret("①")).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("shift-①"), preference: "want" }],
      });
    });
  });

  describe("空欄", () => {
    it("空文字列は空欄", () => {
      expect(mapping.isEmpty("")).toBe(true);
    });

    it("空白のみも空欄", () => {
      expect(mapping.isEmpty("  ")).toBe(true);
    });

    it("「B」は空欄ではない", () => {
      expect(mapping.isEmpty("B")).toBe(false);
    });
  });

  describe("未知の記号", () => {
    it("未知の記号は undefined", () => {
      expect(mapping.interpret("不明")).toBeUndefined();
    });
  });

  describe("逆引き", () => {
    it("週休の記号を逆引き", () => {
      expect(mapping.symbolForWish(dutyWishKey("weekly"))).toBe("週");
    });

    it("祝日の記号を逆引き", () => {
      expect(mapping.symbolForWish(dutyWishKey("holiday"))).toBe("祝");
    });

    it("年休の記号を逆引き", () => {
      expect(mapping.symbolForWish(dutyWishKey("annual-leave"))).toBe("年");
    });

    it("B勤務の記号を逆引き", () => {
      expect(mapping.symbolForWish(dutyWishKey("shift-B"))).toBe("B");
    });
  });

  describe("前後の空白はトリムする", () => {
    it("「 B 」でも B として解釈する", () => {
      const result = mapping.interpret(" B ");
      expect(result).toEqual({
        kind: "wish",
        options: [{ optionKey: dutyWishKey("shift-B"), preference: "want" }],
      });
    });
  });

  describe("更新（不変）", () => {
    it("記号を追加できる", () => {
      const updated = mapping.addEntry({
        symbol: "新規",
        interpretation: { kind: "wish", options: [{ optionKey: "custom:new", preference: "want" }] },
        label: "新規追加",
      });
      expect(updated.interpret("新規")).toEqual({
        kind: "wish",
        options: [{ optionKey: "custom:new", preference: "want" }],
      });
      expect(mapping.interpret("新規")).toBeUndefined();
    });

    it("同じ記号を追加すると上書きされる", () => {
      const updated = mapping.addEntry({
        symbol: "週",
        interpretation: { kind: "empty" },
        label: "変更後",
      });
      expect(updated.interpret("週")).toEqual({ kind: "empty" });
      expect(updated.entries.filter((e) => e.symbol === "週")).toHaveLength(1);
    });

    it("記号を削除できる", () => {
      const updated = mapping.removeEntry("週");
      expect(updated.interpret("週")).toBeUndefined();
      expect(mapping.interpret("週")).toBeDefined();
    });

    it("記号のラベルを更新できる", () => {
      const updated = mapping.updateEntry("週", { label: "定休日" });
      const entry = updated.entries.find((e) => e.symbol === "週");
      expect(entry?.label).toBe("定休日");
      expect(updated.interpret("週")?.kind).toBe("wish");
    });
  });

  describe("シリアライズ", () => {
    it("toPlain → fromPlain で往復できる", () => {
      const plain = mapping.toPlain();
      const restored = SymbolMapping.fromPlain(plain);
      expect(restored.entries).toHaveLength(mapping.entries.length);
      expect(restored.interpret("週")).toEqual(mapping.interpret("週"));
      expect(restored.interpret("B")).toEqual(mapping.interpret("B"));
      expect(restored.interpret("①ｏｒ②")).toEqual(mapping.interpret("①ｏｒ②"));
    });

    it("plain は JSON.stringify できる", () => {
      const plain = mapping.toPlain();
      const json = JSON.stringify(plain);
      const parsed = JSON.parse(json);
      const restored = SymbolMapping.fromPlain(parsed);
      expect(restored.interpret("年")).toEqual(mapping.interpret("年"));
    });
  });
});

describe("buildSymbolEntriesFromDutyTypeSet", () => {
  const gov = createGovernmentDutyTypeSet("test");
  const entries = buildSymbolEntriesFromDutyTypeSet(gov);

  it("全 DutyType からエントリが生成される", () => {
    expect(entries.length).toBe(gov.types.length);
  });

  it("在席の勤務帯は duty:<id> の希望になる", () => {
    const aEntry = entries.find((e) => e.symbol === "A");
    expect(aEntry).toBeDefined();
    expect(aEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: dutyWishKey("shift-A"), preference: "want" }],
    });
  });

  it("在席の勤務帯は時間帯をラベルに含む", () => {
    const aEntry = entries.find((e) => e.symbol === "A");
    expect(aEntry!.label).toContain("8:00〜16:45");
  });

  it("不在の休暇も duty:<id> の希望になる", () => {
    const weekEntry = entries.find((e) => e.symbol === "週");
    expect(weekEntry).toBeDefined();
    expect(weekEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: dutyWishKey("weekly"), preference: "want" }],
    });
  });

  it("不在勤務（研修・出張）も duty:<id> になる", () => {
    const trainEntry = entries.find((e) => e.symbol === "研");
    expect(trainEntry).toBeDefined();
    expect(trainEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: dutyWishKey("training"), preference: "want" }],
    });
  });

  it("半日休暇の shortName でエントリが生成される", () => {
    const amEntry = entries.find((e) => e.symbol === "AM年");
    expect(amEntry).toBeDefined();
    expect(amEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: dutyWishKey("am-annual-leave"), preference: "want" }],
    });
  });

  it("aliases があるとエイリアス分もエントリに含まれる", () => {
    const withAlias = DutyType.of("x", "X勤務", "X", {
      present: true,
      start: { hour: 9 },
      aliases: ["x", "eks"],
    });
    const set = gov.addType(withAlias);
    const built = buildSymbolEntriesFromDutyTypeSet(set);
    const aliasEntries = built.filter(
      (e) => e.symbol === "x" || e.symbol === "eks",
    );
    expect(aliasEntries).toHaveLength(2);
    expect(aliasEntries[0].interpretation).toEqual(
      aliasEntries[1].interpretation,
    );
  });
});

describe("buildSymbolMappingFromDutyTypeSet", () => {
  const gov = createGovernmentDutyTypeSet("test");

  it("extraEntries なしでも SymbolMapping が作れる", () => {
    const mapping = buildSymbolMappingFromDutyTypeSet(gov);
    expect(mapping.interpret("A")).toBeDefined();
    expect(mapping.interpret("週")).toBeDefined();
  });

  it("extraEntries を渡すと追加エントリも解釈できる", () => {
    const mapping = buildSymbolMappingFromDutyTypeSet(
      gov,
      GOVERNMENT_EXTRA_SYMBOL_ENTRIES,
    );
    expect(mapping.interpret("①ｏｒ②")).toEqual({
      kind: "wish",
      options: [
        { optionKey: dutyWishKey("shift-①"), preference: "want" },
        { optionKey: dutyWishKey("shift-②"), preference: "want" },
      ],
    });
    expect(mapping.interpret("週か代")).toEqual({
      kind: "confirmed-day-off",
      reason: "weekly",
    });
  });

  it("自動生成は全 DutyType の shortName を網羅する", () => {
    const mapping = buildSymbolMappingFromDutyTypeSet(
      gov,
      GOVERNMENT_EXTRA_SYMBOL_ENTRIES,
    );
    for (const dt of gov.types) {
      const entry = mapping.interpret(dt.shortName);
      expect(entry, `symbol "${dt.shortName}" for ${dt.name}`).toBeDefined();
      expect(entry!.kind).toBe("wish");
    }
  });

  it("duty:<id> で逆引きできる", () => {
    const mapping = buildSymbolMappingFromDutyTypeSet(gov);
    expect(mapping.symbolForWish(dutyWishKey("shift-A"))).toBe("A");
    expect(mapping.symbolForWish(dutyWishKey("weekly"))).toBe("週");
    expect(mapping.symbolForWish(dutyWishKey("training"))).toBe("研");
    expect(mapping.symbolForWish(dutyWishKey("am-annual-leave"))).toBe("AM年");
  });
});
