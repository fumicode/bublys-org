import { describe, it, expect } from "vitest";
import {
  GOVERNMENT_SYMBOL_MAPPING,
  SymbolMapping,
  buildSymbolEntriesFromAttendanceKindSet,
  buildSymbolMappingFromAttendanceKindSet,
  wishKeyForAttendanceKind,
} from "./SymbolMapping.js";
import {
  createGovernmentAttendanceKindSet,
  AttendanceKind,
} from "@bublys-org/shiftonton-model";

describe("wishKeyForAttendanceKind", () => {
  it("work カテゴリは work:<id> を返す", () => {
    const kind = AttendanceKind.of("shift-B", "B勤務", "B", { category: "work" });
    expect(wishKeyForAttendanceKind(kind)).toBe("work:shift-B");
  });

  it("dayOff カテゴリは day-off:<id> を返す", () => {
    const kind = AttendanceKind.of("weekly", "週休", "週", { category: "dayOff" });
    expect(wishKeyForAttendanceKind(kind)).toBe("day-off:weekly");
  });

  it("leave カテゴリは day-off:<id> を返す", () => {
    const kind = AttendanceKind.of("annual-leave", "年次有給休暇", "年", { category: "leave" });
    expect(wishKeyForAttendanceKind(kind)).toBe("day-off:annual-leave");
  });
});

describe("GOVERNMENT_SYMBOL_MAPPING", () => {
  const mapping = GOVERNMENT_SYMBOL_MAPPING;

  describe("休みの希望", () => {
    it("「週」は週休の希望", () => {
      expect(mapping.interpret("週")).toEqual({
        kind: "wish",
        options: [{ optionKey: "day-off:weekly", preference: "want" }],
      });
    });

    it("「祝」は祝日の希望", () => {
      expect(mapping.interpret("祝")).toEqual({
        kind: "wish",
        options: [{ optionKey: "day-off:holiday", preference: "want" }],
      });
    });
  });

  describe("休暇の希望", () => {
    it("「年」は年休の希望", () => {
      expect(mapping.interpret("年")).toEqual({
        kind: "wish",
        options: [{ optionKey: "day-off:annual-leave", preference: "want" }],
      });
    });

    it("「PM年」は午後年休の希望", () => {
      expect(mapping.interpret("PM年")).toEqual({
        kind: "wish",
        options: [{ optionKey: "day-off:pm-annual-leave", preference: "want" }],
      });
    });

    it("「介護」は介護休暇の希望", () => {
      expect(mapping.interpret("介護")).toEqual({
        kind: "wish",
        options: [{ optionKey: "day-off:care-leave", preference: "want" }],
      });
    });
  });

  describe("勤務帯の希望", () => {
    it("「B」は B勤務の希望", () => {
      expect(mapping.interpret("B")).toEqual({
        kind: "wish",
        options: [{ optionKey: "work:shift-B", preference: "want" }],
      });
    });

    it("「①」は ①勤務の希望", () => {
      expect(mapping.interpret("①")).toEqual({
        kind: "wish",
        options: [{ optionKey: "work:shift-①", preference: "want" }],
      });
    });
  });

  describe("曖昧な希望（カンマ/or/か 区切り）", () => {
    it("「①ｏｒ②」は ①と② 両方の want", () => {
      expect(mapping.interpret("①ｏｒ②")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "work:shift-①", preference: "want" },
          { optionKey: "work:shift-②", preference: "want" },
        ],
      });
    });

    it("半角の「①or②」も同じ", () => {
      expect(mapping.interpret("①or②")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "work:shift-①", preference: "want" },
          { optionKey: "work:shift-②", preference: "want" },
        ],
      });
    });

    it("半角カンマ「①,②」も同じ", () => {
      expect(mapping.interpret("①,②")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "work:shift-①", preference: "want" },
          { optionKey: "work:shift-②", preference: "want" },
        ],
      });
    });

    it("全角カンマ「①，②」も同じ", () => {
      expect(mapping.interpret("①，②")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "work:shift-①", preference: "want" },
          { optionKey: "work:shift-②", preference: "want" },
        ],
      });
    });

    it("「か」区切り「週か代」は週と代の希望", () => {
      expect(mapping.interpret("週か代")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "day-off:weekly", preference: "want" },
          { optionKey: "day-off:substitute", preference: "want" },
        ],
      });
    });

    it("カンマの前後に空白があっても解釈できる", () => {
      expect(mapping.interpret("① , ②")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "work:shift-①", preference: "want" },
          { optionKey: "work:shift-②", preference: "want" },
        ],
      });
    });

    it("3つ以上の希望もカンマで並べられる", () => {
      expect(mapping.interpret("①,②,A")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "work:shift-①", preference: "want" },
          { optionKey: "work:shift-②", preference: "want" },
          { optionKey: "work:shift-A", preference: "want" },
        ],
      });
    });

    it("休暇と勤務帯を混ぜてカンマで並べられる", () => {
      expect(mapping.interpret("年,B")).toEqual({
        kind: "wish",
        options: [
          { optionKey: "day-off:annual-leave", preference: "want" },
          { optionKey: "work:shift-B", preference: "want" },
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
        options: [{ optionKey: "work:shift-①", preference: "want" }],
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
      expect(mapping.symbolForWish("day-off:weekly")).toBe("週");
    });

    it("年休の記号を逆引き", () => {
      expect(mapping.symbolForWish("day-off:annual-leave")).toBe("年");
    });

    it("B勤務の記号を逆引き", () => {
      expect(mapping.symbolForWish("work:shift-B")).toBe("B");
    });
  });

  describe("前後の空白はトリムする", () => {
    it("「 B 」でも B として解釈する", () => {
      expect(mapping.interpret(" B ")).toEqual({
        kind: "wish",
        options: [{ optionKey: "work:shift-B", preference: "want" }],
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

describe("buildSymbolEntriesFromAttendanceKindSet", () => {
  const gov = createGovernmentAttendanceKindSet("test");
  const entries = buildSymbolEntriesFromAttendanceKindSet(gov);

  it("全 AttendanceKind からエントリが生成される", () => {
    expect(entries.length).toBe(gov.kinds.length);
  });

  it("work の勤務帯は work:<id> の希望になる", () => {
    const aEntry = entries.find((e) => e.symbol === "A");
    expect(aEntry).toBeDefined();
    expect(aEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: "work:shift-A", preference: "want" }],
    });
  });

  it("work の勤務帯は時間帯をラベルに含む", () => {
    const aEntry = entries.find((e) => e.symbol === "A");
    expect(aEntry!.label).toContain("8:00〜16:45");
  });

  it("dayOff の休日は day-off:<id> の希望になる", () => {
    const weekEntry = entries.find((e) => e.symbol === "週");
    expect(weekEntry).toBeDefined();
    expect(weekEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: "day-off:weekly", preference: "want" }],
    });
  });

  it("leave の休暇も day-off:<id> の希望になる", () => {
    const annualEntry = entries.find((e) => e.symbol === "年");
    expect(annualEntry).toBeDefined();
    expect(annualEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: "day-off:annual-leave", preference: "want" }],
    });
  });

  it("leave の研修も day-off:<id> になる", () => {
    const trainEntry = entries.find((e) => e.symbol === "研");
    expect(trainEntry).toBeDefined();
    expect(trainEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: "day-off:training", preference: "want" }],
    });
  });

  it("半日休暇は時間帯をラベルに含む", () => {
    const amEntry = entries.find((e) => e.symbol === "AM年");
    expect(amEntry).toBeDefined();
    expect(amEntry!.label).toContain("8:30〜12:15");
    expect(amEntry!.interpretation).toEqual({
      kind: "wish",
      options: [{ optionKey: "day-off:am-annual-leave", preference: "want" }],
    });
  });

  it("aliases があるとエイリアス分もエントリに含まれる", () => {
    const withAlias = AttendanceKind.of("x", "X勤務", "X", {
      category: "work",
      start: { hour: 9 },
      aliases: ["x", "eks"],
    });
    const set = gov.add(withAlias);
    const built = buildSymbolEntriesFromAttendanceKindSet(set);
    const aliasEntries = built.filter(
      (e) => e.symbol === "x" || e.symbol === "eks",
    );
    expect(aliasEntries).toHaveLength(2);
    expect(aliasEntries[0].interpretation).toEqual(
      aliasEntries[1].interpretation,
    );
  });
});

describe("buildSymbolMappingFromAttendanceKindSet", () => {
  const gov = createGovernmentAttendanceKindSet("test");

  it("extraEntries なしでも SymbolMapping が作れる", () => {
    const mapping = buildSymbolMappingFromAttendanceKindSet(gov);
    expect(mapping.interpret("A")).toBeDefined();
    expect(mapping.interpret("週")).toBeDefined();
  });

  it("自動生成は全 AttendanceKind の shortName を網羅する", () => {
    const mapping = buildSymbolMappingFromAttendanceKindSet(gov);
    for (const kind of gov.kinds) {
      const entry = mapping.interpret(kind.shortName);
      expect(entry, `symbol "${kind.shortName}" for ${kind.name}`).toBeDefined();
      expect(entry!.kind).toBe("wish");
    }
  });

  it("work:<id> で逆引きできる", () => {
    const mapping = buildSymbolMappingFromAttendanceKindSet(gov);
    expect(mapping.symbolForWish("work:shift-A")).toBe("A");
    expect(mapping.symbolForWish("work:shift-B")).toBe("B");
  });

  it("day-off:<id> で逆引きできる", () => {
    const mapping = buildSymbolMappingFromAttendanceKindSet(gov);
    expect(mapping.symbolForWish("day-off:weekly")).toBe("週");
    expect(mapping.symbolForWish("day-off:annual-leave")).toBe("年");
    expect(mapping.symbolForWish("day-off:training")).toBe("研");
    expect(mapping.symbolForWish("day-off:am-annual-leave")).toBe("AM年");
  });

  it("曖昧な希望（カンマ/or 区切り）が動く", () => {
    const mapping = buildSymbolMappingFromAttendanceKindSet(gov);
    expect(mapping.interpret("①ｏｒ②")).toEqual({
      kind: "wish",
      options: [
        { optionKey: "work:shift-①", preference: "want" },
        { optionKey: "work:shift-②", preference: "want" },
      ],
    });
  });

  it("「か」区切りが動く", () => {
    const mapping = buildSymbolMappingFromAttendanceKindSet(gov);
    expect(mapping.interpret("週か代")).toEqual({
      kind: "wish",
      options: [
        { optionKey: "day-off:weekly", preference: "want" },
        { optionKey: "day-off:substitute", preference: "want" },
      ],
    });
  });
});
