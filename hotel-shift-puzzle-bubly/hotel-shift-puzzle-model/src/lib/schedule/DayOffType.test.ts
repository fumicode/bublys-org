import { describe, it, expect } from "vitest";
import { DayOffType } from "./DayOffType.js";
import {
  createGovernmentDayOffTypeSet,
  GOV_TALLY,
} from "./DayOffTypeSet.js";

describe("DayOffType", () => {
  it("基本属性を持つ", () => {
    const t = DayOffType.of("weekly", "週休", "週");
    expect(t.id).toBe("weekly");
    expect(t.name).toBe("週休");
    expect(t.shortName).toBe("週");
    expect(t.tallyCategory).toBeUndefined();
    expect(t.countsAsFullDayAbsence).toBe(false);
  });

  it("集計属性を設定できる", () => {
    const t = DayOffType.of("weekly", "週休", "週", {
      tallyCategory: "週休",
      countsAsFullDayAbsence: true,
    });
    expect(t.tallyCategory).toBe("週休");
    expect(t.countsAsFullDayAbsence).toBe(true);
  });
});

describe("createGovernmentDayOffTypeSet", () => {
  const set = createGovernmentDayOffTypeSet("test");

  it("11種の休日種別を持つ", () => {
    expect(set.types.length).toBe(11);
  });

  it("週休は「週休」カテゴリで1日不在扱い", () => {
    const weekly = set.find("weekly")!;
    expect(weekly.tallyCategory).toBe(GOV_TALLY.WEEKLY_REST);
    expect(weekly.countsAsFullDayAbsence).toBe(true);
  });

  it("祝日は「祝・代」カテゴリ", () => {
    const holiday = set.find("holiday")!;
    expect(holiday.tallyCategory).toBe(GOV_TALLY.HOLIDAY_SUBSTITUTE);
  });

  it("代休は「祝・代」カテゴリ", () => {
    const sub = set.find("substitute")!;
    expect(sub.tallyCategory).toBe(GOV_TALLY.HOLIDAY_SUBSTITUTE);
  });

  it("年休は「休」カテゴリで1日不在扱い", () => {
    const annual = set.find("annual-leave")!;
    expect(annual.tallyCategory).toBe(GOV_TALLY.REST);
    expect(annual.countsAsFullDayAbsence).toBe(true);
  });

  it("半休（PM年休/AM年休）は人数控除対象外", () => {
    const pm = set.find("pm-annual-leave")!;
    const am = set.find("am-annual-leave")!;
    expect(pm.countsAsFullDayAbsence).toBe(false);
    expect(am.countsAsFullDayAbsence).toBe(false);
  });

  it("全種別に集計カテゴリが設定されている", () => {
    for (const t of set.types) {
      expect(t.tallyCategory).toBeDefined();
    }
  });
});

describe("GOV_TALLY", () => {
  it("3つの集計カテゴリを定義", () => {
    expect(GOV_TALLY.WEEKLY_REST).toBe("週休");
    expect(GOV_TALLY.HOLIDAY_SUBSTITUTE).toBe("祝・代");
    expect(GOV_TALLY.REST).toBe("休");
  });
});
