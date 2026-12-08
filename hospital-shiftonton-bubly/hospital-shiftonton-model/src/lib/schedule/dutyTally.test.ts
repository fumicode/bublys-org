import { describe, it, expect } from "vitest";
import {
  computeDutyTally,
  tallyCategories,
  hasTotalColumn,
  formatTallyValue,
  defaultWeeklyRestReason,
} from "./dutyTally.js";
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { DutyType } from "./DutyType.js";
import { createGovernmentDutyTypeSet, GOV_TALLY } from "./DutyTypeSet.js";
import { CalendarMonthPeriod } from "./SchedulePeriod.js";

const period = CalendarMonthPeriod.of(2026, 6);
const days = period.days();

function makeSchedule(
  assignments: { staffId: string; dayIndex: number; shiftId?: string; dayOffReason?: string }[],
): MonthlyStaffSchedule {
  let s = MonthlyStaffSchedule.create({ id: "test", storeId: "store-1", period });
  for (const a of assignments) {
    const day = days[a.dayIndex];
    if (a.shiftId) {
      s = s.setCell(a.staffId, day, { kind: "work", shiftId: a.shiftId });
    } else if (a.dayOffReason !== undefined) {
      s = s.setCell(a.staffId, day, { kind: "day-off", reason: a.dayOffReason });
    } else {
      s = s.setCell(a.staffId, day, { kind: "day-off" });
    }
  }
  return s;
}

describe("tallyCategories", () => {
  it("DutyType[] から出現順でカテゴリ一覧を返す", () => {
    const dts = createGovernmentDutyTypeSet("test");
    const cats = tallyCategories(dts.types);
    const names = cats.map((c) => c.name);
    expect(names).toContain(GOV_TALLY.WEEKLY_REST);
    expect(names).toContain(GOV_TALLY.ANNUAL_LEAVE);
    expect(names).toContain(GOV_TALLY.HOLIDAY_SUBSTITUTE);
    expect(new Set(names).size).toBe(names.length);
  });

  it("countsTowardTotal を導出する", () => {
    const dts = createGovernmentDutyTypeSet("test");
    const cats = tallyCategories(dts.types);
    const weekly = cats.find((c) => c.name === GOV_TALLY.WEEKLY_REST);
    const holiday = cats.find((c) => c.name === GOV_TALLY.HOLIDAY_SUBSTITUTE);
    const annual = cats.find((c) => c.name === GOV_TALLY.ANNUAL_LEAVE);
    expect(weekly?.countsTowardTotal).toBe(true);
    expect(holiday?.countsTowardTotal).toBe(true);
    expect(annual?.countsTowardTotal).toBe(false);
  });
});

describe("hasTotalColumn", () => {
  it("countsTowardTotal なカテゴリがあれば true", () => {
    const dts = createGovernmentDutyTypeSet("test");
    expect(hasTotalColumn(tallyCategories(dts.types))).toBe(true);
  });

  it("全部 false なら false", () => {
    expect(
      hasTotalColumn([{ name: "年休", countsTowardTotal: false }]),
    ).toBe(false);
  });
});

describe("computeDutyTally", () => {
  const dts = createGovernmentDutyTypeSet("test");
  const types = dts.types;

  it("週休を数える（全日 = 1.0）", () => {
    const schedule = makeSchedule([
      { staffId: "alice", dayIndex: 0, dayOffReason: "週休" },
      { staffId: "alice", dayIndex: 1, dayOffReason: "週休" },
      { staffId: "alice", dayIndex: 2, shiftId: "shift-A" },
    ]);
    const [tally] = computeDutyTally(schedule, ["alice"], types);
    expect(tally.byCategory.get(GOV_TALLY.WEEKLY_REST)).toBe(2);
  });

  it("年休（半日 = 0.5）を合算する", () => {
    const schedule = makeSchedule([
      { staffId: "bob", dayIndex: 0, dayOffReason: "AM年休" },
      { staffId: "bob", dayIndex: 1, dayOffReason: "PM年休" },
      { staffId: "bob", dayIndex: 2, dayOffReason: "年次有給休暇" },
    ]);
    const [tally] = computeDutyTally(schedule, ["bob"], types);
    expect(tally.byCategory.get(GOV_TALLY.ANNUAL_LEAVE)).toBe(2.0);
  });

  it("H勤務（在席で週に寄与）を集計に含む", () => {
    const schedule = makeSchedule([
      { staffId: "carol", dayIndex: 0, shiftId: "shift-H" },
      { staffId: "carol", dayIndex: 1, dayOffReason: "週休" },
    ]);
    const [tally] = computeDutyTally(schedule, ["carol"], types);
    expect(tally.byCategory.get(GOV_TALLY.WEEKLY_REST)).toBe(2);
  });

  it("寄与のない勤務帯はカテゴリに現れない", () => {
    const schedule = makeSchedule([
      { staffId: "dave", dayIndex: 0, shiftId: "shift-A" },
      { staffId: "dave", dayIndex: 1, shiftId: "shift-B" },
    ]);
    const [tally] = computeDutyTally(schedule, ["dave"], types);
    expect(tally.byCategory.size).toBe(0);
  });

  it("理由なし休みは集計に含まない", () => {
    const schedule = makeSchedule([
      { staffId: "eve", dayIndex: 0 },
    ]);
    const [tally] = computeDutyTally(schedule, ["eve"], types);
    expect(tally.byCategory.size).toBe(0);
  });

  it("複数スタッフを一度に集計する", () => {
    const schedule = makeSchedule([
      { staffId: "alice", dayIndex: 0, dayOffReason: "週休" },
      { staffId: "bob", dayIndex: 0, dayOffReason: "年次有給休暇" },
    ]);
    const tallies = computeDutyTally(schedule, ["alice", "bob"], types);
    expect(tallies).toHaveLength(2);
    expect(tallies[0].byCategory.get(GOV_TALLY.WEEKLY_REST)).toBe(1);
    expect(tallies[1].byCategory.get(GOV_TALLY.ANNUAL_LEAVE)).toBe(1);
  });

  it("total は countsTowardTotal なカテゴリのみ合算する", () => {
    const schedule = makeSchedule([
      { staffId: "alice", dayIndex: 0, dayOffReason: "週休" },
      { staffId: "alice", dayIndex: 1, dayOffReason: "週休" },
      { staffId: "alice", dayIndex: 2, dayOffReason: "祝日" },
      { staffId: "alice", dayIndex: 3, dayOffReason: "年次有給休暇" },
    ]);
    const [tally] = computeDutyTally(schedule, ["alice"], types);
    // 週2 + 祝・代1 = 3。年休1は計に入らない
    expect(tally.total).toBe(3);
    expect(tally.byCategory.get(GOV_TALLY.ANNUAL_LEAVE)).toBe(1);
  });

  it("振替休日や夏季休暇はどのカテゴリにも寄与しない", () => {
    const schedule = makeSchedule([
      { staffId: "alice", dayIndex: 0, dayOffReason: "振替休日" },
      { staffId: "alice", dayIndex: 1, dayOffReason: "夏季休暇" },
    ]);
    const [tally] = computeDutyTally(schedule, ["alice"], types);
    expect(tally.byCategory.size).toBe(0);
    expect(tally.total).toBe(0);
  });
});

describe("formatTallyValue", () => {
  it("整数は小数点なし", () => {
    expect(formatTallyValue(4)).toBe("4");
  });
  it("半端は小数1桁", () => {
    expect(formatTallyValue(1.5)).toBe("1.5");
  });
  it("0 はそのまま", () => {
    expect(formatTallyValue(0)).toBe("0");
  });
});

describe("defaultWeeklyRestReason", () => {
  it("計に算入される不在 DutyType の name を返す", () => {
    const dutyTypes = createGovernmentDutyTypeSet().types;
    expect(defaultWeeklyRestReason(dutyTypes)).toBe("週休");
  });

  it("不在の DutyType がなければ undefined", () => {
    const onlyPresent = [
      DutyType.of("dt-day", "日勤", "日", { present: true, tallyContributions: [] }),
    ];
    expect(defaultWeeklyRestReason(onlyPresent)).toBeUndefined();
  });

  it("countsTowardTotal: false だけなら undefined", () => {
    const annual = [
      DutyType.of("dt-annual", "年休", "年休", {
        present: false,
        tallyContributions: [{ category: "年休", weight: 1.0, countsTowardTotal: false }],
      }),
    ];
    expect(defaultWeeklyRestReason(annual)).toBeUndefined();
  });
});
