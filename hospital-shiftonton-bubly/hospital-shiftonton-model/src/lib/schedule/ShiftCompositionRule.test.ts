import { describe, it, expect } from "vitest";
import { ShiftCompositionRule } from "./ShiftCompositionRule.js";
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { WorkingDay } from "./WorkingDay.js";
import { CalendarMonthPeriod } from "./SchedulePeriod.js";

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
  roles: [
    { role: "三交代", minCount: 1 },
    { role: "変則", minCount: 1 },
    { role: "リーダー", minCount: 1 },
  ],
  placements: [
    { dutyTypeId: "p-night", roles: ["三交代"] },
    { dutyTypeId: "p-night-leader", roles: ["三交代", "リーダー"] },
    { dutyTypeId: "p-night-irregular", roles: ["変則"] },
    { dutyTypeId: "p-night-irregular-leader", roles: ["変則", "リーダー"] },
  ],
});

describe("ShiftCompositionRule", () => {
  describe("includesDutyType", () => {
    it("準夜L は配置に含まれる", () => {
      expect(pNightComposition.includesDutyType("p-night-leader")).toBe(true);
    });

    it("準夜変則3L も配置に含まれる", () => {
      expect(pNightComposition.includesDutyType("p-night-irregular-leader")).toBe(true);
    });

    it("日勤は配置に含まれない", () => {
      expect(pNightComposition.includesDutyType("day")).toBe(false);
    });

    it("役割指定でフィルタできる", () => {
      expect(pNightComposition.includesDutyType("p-night-leader", "リーダー")).toBe(true);
      expect(pNightComposition.includesDutyType("p-night", "リーダー")).toBe(false);
    });
  });

  describe("dutyTypeIdsForRole", () => {
    it("三交代の勤務帯を返す", () => {
      expect(pNightComposition.dutyTypeIdsForRole("三交代")).toEqual([
        "p-night",
        "p-night-leader",
      ]);
    });

    it("リーダーの勤務帯を返す", () => {
      expect(pNightComposition.dutyTypeIdsForRole("リーダー")).toEqual([
        "p-night-leader",
        "p-night-irregular-leader",
      ]);
    });
  });

  describe("countsByRoleOnDay", () => {
    it("役割別カウントを返す", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-leader",
        s3: "p-night-irregular",
      });
      const counts = pNightComposition.countsByRoleOnDay(schedule, day1);
      expect(counts.get("三交代")).toBe(2); // pNight + pNightLeader
      expect(counts.get("変則")).toBe(1);
      expect(counts.get("リーダー")).toBe(1);
    });

    it("空の勤務表では全役割 0", () => {
      const counts = pNightComposition.countsByRoleOnDay(emptySchedule(), day1);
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
      const results = pNightComposition.checkOnDay(schedule, day1);
      expect(results).toEqual([
        { role: "三交代", minCount: 1, actual: 1, satisfied: true },
        { role: "変則", minCount: 1, actual: 1, satisfied: true },
        { role: "リーダー", minCount: 1, actual: 1, satisfied: true },
      ]);
    });

    it("不足している役割は satisfied: false", () => {
      const schedule = scheduleWith({ s1: "p-night" }); // 三交代のみ
      const results = pNightComposition.checkOnDay(schedule, day1);
      expect(results[0]).toEqual({ role: "三交代", minCount: 1, actual: 1, satisfied: true });
      expect(results[1]).toEqual({ role: "変則", minCount: 1, actual: 0, satisfied: false });
      expect(results[2]).toEqual({ role: "リーダー", minCount: 1, actual: 0, satisfied: false });
    });
  });

  describe("isSatisfiedOn", () => {
    it("三交代＋変則＋リーダーが揃えば充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",           // 三交代
        s2: "p-night-leader",    // 三交代 + リーダー
        s3: "p-night-irregular", // 変則
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(true);
    });

    it("準夜変則3L で変則＋リーダーの両方を満たせる", () => {
      const schedule = scheduleWith({
        s1: "p-night",                  // 三交代
        s2: "p-night-irregular-leader", // 変則 + リーダー
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(true);
    });

    it("リーダーがいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-irregular",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });

    it("変則がいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-leader",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });

    it("三交代がいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night-irregular",
        s2: "p-night-irregular-leader",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });

    it("配置に含まれない勤務帯は無視される", () => {
      const schedule = scheduleWith({ s1: "day", s2: "day" });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });
  });

  describe("unsatisfiedOn", () => {
    it("不充足の役割だけを返す", () => {
      const schedule = scheduleWith({
        s1: "p-night", // 三交代のみ
      });
      const unsat = pNightComposition.unsatisfiedOn(schedule, day1);
      expect(unsat).toHaveLength(2);
      expect(unsat.map((r) => r.role)).toEqual(["変則", "リーダー"]);
    });

    it("全充足なら空配列", () => {
      const schedule = scheduleWith({
        s1: "p-night-leader",
        s2: "p-night-irregular",
      });
      expect(pNightComposition.unsatisfiedOn(schedule, day1)).toEqual([]);
    });
  });

  describe("minCount > 1", () => {
    it("minCount: 2 で不足判定", () => {
      const rule = new ShiftCompositionRule({
        key: "test",
        label: "テスト",
        roles: [{ role: "三交代", minCount: 2 }],
        placements: [
          { dutyTypeId: "p-night", roles: ["三交代"] },
          { dutyTypeId: "p-night-leader", roles: ["三交代", "リーダー"] },
        ],
      });
      const schedule = scheduleWith({ s1: "p-night" }); // 三交代 1人
      expect(rule.isSatisfiedOn(schedule, day1)).toBe(false);

      const schedule2 = scheduleWith({ s1: "p-night", s2: "p-night-leader" }); // 三交代 2人
      expect(rule.isSatisfiedOn(schedule2, day1)).toBe(true);
    });
  });

  describe("withRoles", () => {
    it("roles を差し替えた新インスタンスを返す", () => {
      const updated = pNightComposition.withRoles([{ role: "三交代", minCount: 2 }]);
      expect(updated.roles).toEqual([{ role: "三交代", minCount: 2 }]);
      expect(updated.key).toBe(pNightComposition.key);
      expect(pNightComposition.roles).toHaveLength(3); // 元は変わらない
    });
  });

  describe("placeDutyType / removeDutyType", () => {
    it("勤務帯を配置に追加できる", () => {
      const rule = new ShiftCompositionRule({
        key: "test",
        label: "テスト",
        roles: [{ role: "三交代" }],
        placements: [],
      });
      const updated = rule.placeDutyType("p-night", ["三交代"]);
      expect(updated.placements).toEqual([{ dutyTypeId: "p-night", roles: ["三交代"] }]);
    });

    it("同じ勤務帯を再配置すると上書きされる", () => {
      const updated = pNightComposition.placeDutyType("p-night", ["三交代", "リーダー"]);
      const placement = updated.placements.find((p) => p.dutyTypeId === "p-night");
      expect(placement?.roles).toEqual(["三交代", "リーダー"]);
    });

    it("勤務帯を配置から外せる", () => {
      const updated = pNightComposition.removeDutyType("p-night");
      expect(updated.placedDutyTypeIds).not.toContain("p-night");
      expect(updated.placements).toHaveLength(3);
    });
  });

  describe("setMinCount", () => {
    it("役割の下限人数を変更できる", () => {
      const updated = pNightComposition.setMinCount("三交代", 2);
      expect(updated.roles.find((r) => r.role === "三交代")?.minCount).toBe(2);
      expect(updated.roles.find((r) => r.role === "変則")?.minCount).toBe(1); // 他は変わらない
    });
  });
});
