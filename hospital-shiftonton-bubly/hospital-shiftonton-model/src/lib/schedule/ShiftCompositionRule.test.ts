import { describe, it, expect } from "vitest";
import { ShiftCompositionRule } from "./ShiftCompositionRule.js";
import { DutyType } from "./DutyType.js";
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { WorkingDay } from "./WorkingDay.js";
import { CalendarMonthPeriod } from "./SchedulePeriod.js";

// --- テスト用の勤務区分 ---
const pNight = DutyType.of("p-night", "準夜", "←", {
  present: true,
  start: { hour: 16 }, end: { hour: 24, minute: 30 },
  breakMinutes: 45,
  tallyContributions: [{ category: "準夜", weight: 1 }],
  tags: ["三交代"],
});

const pNightLeader = DutyType.of("p-night-leader", "準夜リーダー", "⬅", {
  present: true,
  start: { hour: 16 }, end: { hour: 24, minute: 30 },
  breakMinutes: 45,
  tallyContributions: [{ category: "準夜", weight: 1 }],
  tags: ["三交代", "リーダー"],
});

const pNightIrregular = DutyType.of("p-night-irregular", "準夜変則3", "＜", {
  present: true,
  start: { hour: 20, minute: 30 }, end: { hour: 24, minute: 20 },
  tallyContributions: [{ category: "準夜", weight: 1 }],
  tags: ["変則"],
});

const pNightIrregularLeader = DutyType.of("p-night-irregular-leader", "準夜変則3リーダー", "≪", {
  present: true,
  start: { hour: 20, minute: 30 }, end: { hour: 24, minute: 20 },
  tallyContributions: [{ category: "準夜", weight: 1 }],
  tags: ["変則", "リーダー"],
});

const dayShift = DutyType.of("day", "日勤", "", {
  present: true,
  start: { hour: 8, minute: 30 }, end: { hour: 17 },
  breakMinutes: 45,
  tallyContributions: [{ category: "日勤", weight: 1 }],
});

const dutyTypeMap = new Map<string, DutyType>([
  [pNight.id, pNight],
  [pNightLeader.id, pNightLeader],
  [pNightIrregular.id, pNightIrregular],
  [pNightIrregularLeader.id, pNightIrregularLeader],
  [dayShift.id, dayShift],
]);

const day1 = WorkingDay.of(2026, 12, 1);

function emptySchedule(): MonthlyStaffSchedule {
  return MonthlyStaffSchedule.create({
    id: "test",
    storeId: "s",
    period: CalendarMonthPeriod.of(2026, 12),
  });
}

function scheduleWith(assignments: Record<string, string>): MonthlyStaffSchedule {
  let schedule = emptySchedule();
  for (const [staffId, shiftId] of Object.entries(assignments)) {
    schedule = schedule.assignShift(staffId, day1, shiftId);
  }
  return schedule;
}

// 統合ルール：準夜帯に三交代≥1、変則≥1、リーダー≥1
const pNightComposition = new ShiftCompositionRule({
  key: "p-night-composition",
  label: "準夜帯構成",
  tallyCategory: "準夜",
  requirements: [
    { tag: "三交代", minCount: 1 },
    { tag: "変則", minCount: 1 },
    { tag: "リーダー", minCount: 1 },
  ],
});

describe("ShiftCompositionRule", () => {
  describe("matchesDutyType", () => {
    it("準夜L は準夜カテゴリに該当", () => {
      expect(pNightComposition.matchesDutyType(pNightLeader)).toBe(true);
    });

    it("準夜変則3L も準夜カテゴリに該当", () => {
      expect(pNightComposition.matchesDutyType(pNightIrregularLeader)).toBe(true);
    });

    it("日勤は準夜カテゴリに該当しない", () => {
      expect(pNightComposition.matchesDutyType(dayShift)).toBe(false);
    });

    it("タグ指定でフィルタできる", () => {
      expect(pNightComposition.matchesDutyType(pNightLeader, "リーダー")).toBe(true);
      expect(pNightComposition.matchesDutyType(pNight, "リーダー")).toBe(false);
    });
  });

  describe("countsByTagOnDay", () => {
    it("タグ別カウントを返す", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-leader",
        s3: "p-night-irregular",
      });
      const counts = pNightComposition.countsByTagOnDay(schedule, day1, dutyTypeMap);
      expect(counts.get("三交代")).toBe(2); // pNight + pNightLeader
      expect(counts.get("変則")).toBe(1);
      expect(counts.get("リーダー")).toBe(1);
    });

    it("空の勤務表では全タグ 0", () => {
      const counts = pNightComposition.countsByTagOnDay(emptySchedule(), day1, dutyTypeMap);
      expect(counts.get("三交代")).toBe(0);
      expect(counts.get("変則")).toBe(0);
      expect(counts.get("リーダー")).toBe(0);
    });
  });

  describe("checkOnDay", () => {
    it("全条件の充足結果を返す", () => {
      const schedule = scheduleWith({
        s1: "p-night-leader",   // 三交代 + リーダー
        s2: "p-night-irregular", // 変則
      });
      const results = pNightComposition.checkOnDay(schedule, day1, dutyTypeMap);
      expect(results).toEqual([
        { tag: "三交代", minCount: 1, actual: 1, satisfied: true },
        { tag: "変則", minCount: 1, actual: 1, satisfied: true },
        { tag: "リーダー", minCount: 1, actual: 1, satisfied: true },
      ]);
    });

    it("不足しているタグは satisfied: false", () => {
      const schedule = scheduleWith({ s1: "p-night" }); // 三交代のみ
      const results = pNightComposition.checkOnDay(schedule, day1, dutyTypeMap);
      expect(results[0]).toEqual({ tag: "三交代", minCount: 1, actual: 1, satisfied: true });
      expect(results[1]).toEqual({ tag: "変則", minCount: 1, actual: 0, satisfied: false });
      expect(results[2]).toEqual({ tag: "リーダー", minCount: 1, actual: 0, satisfied: false });
    });
  });

  describe("isSatisfiedOn", () => {
    it("三交代＋変則＋リーダーが揃えば充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",           // 三交代
        s2: "p-night-leader",    // 三交代 + リーダー
        s3: "p-night-irregular", // 変則
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(true);
    });

    it("準夜変則3L で変則＋リーダーの両方を満たせる", () => {
      const schedule = scheduleWith({
        s1: "p-night",                  // 三交代
        s2: "p-night-irregular-leader", // 変則 + リーダー
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(true);
    });

    it("リーダーがいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-irregular",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(false);
    });

    it("変則がいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-leader",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(false);
    });

    it("三交代がいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night-irregular",
        s2: "p-night-irregular-leader",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(false);
    });

    it("日勤しかいなければ全条件不充足", () => {
      const schedule = scheduleWith({ s1: "day", s2: "day" });
      expect(pNightComposition.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(false);
    });
  });

  describe("unsatisfiedOn", () => {
    it("不充足のタグだけを返す", () => {
      const schedule = scheduleWith({
        s1: "p-night", // 三交代のみ
      });
      const unsat = pNightComposition.unsatisfiedOn(schedule, day1, dutyTypeMap);
      expect(unsat).toHaveLength(2);
      expect(unsat.map((r) => r.tag)).toEqual(["変則", "リーダー"]);
    });

    it("全充足なら空配列", () => {
      const schedule = scheduleWith({
        s1: "p-night-leader",
        s2: "p-night-irregular",
      });
      expect(pNightComposition.unsatisfiedOn(schedule, day1, dutyTypeMap)).toEqual([]);
    });
  });

  describe("minCount > 1", () => {
    it("minCount: 2 で不足判定", () => {
      const rule = new ShiftCompositionRule({
        key: "test",
        label: "テスト",
        tallyCategory: "準夜",
        requirements: [{ tag: "三交代", minCount: 2 }],
      });
      const schedule = scheduleWith({ s1: "p-night" }); // 三交代 1人
      expect(rule.isSatisfiedOn(schedule, day1, dutyTypeMap)).toBe(false);

      const schedule2 = scheduleWith({ s1: "p-night", s2: "p-night-leader" }); // 三交代 2人
      expect(rule.isSatisfiedOn(schedule2, day1, dutyTypeMap)).toBe(true);
    });
  });

  describe("withRequirements", () => {
    it("requirements を差し替えた新インスタンスを返す", () => {
      const updated = pNightComposition.withRequirements([{ tag: "三交代", minCount: 2 }]);
      expect(updated.requirements).toEqual([{ tag: "三交代", minCount: 2 }]);
      expect(updated.key).toBe(pNightComposition.key);
      expect(pNightComposition.requirements).toHaveLength(3); // 元は変わらない
    });
  });
});
