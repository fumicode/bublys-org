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

// 統合ルール：準夜帯に三交代≥1、変則≥1、リーダー=1、実人数≥3
const pNightComposition = new ShiftCompositionRule({
  key: "p-night-composition",
  label: "準夜帯構成",
  totalMin: 3,
  roles: [
    { role: "三交代", minCount: 1 },
    { role: "変則二交代", minCount: 1 },
    { role: "リーダー", minCount: 1, exact: true },
  ],
  placements: [
    { dutyTypeId: "p-night", roles: ["三交代"] },
    { dutyTypeId: "p-night-leader", roles: ["三交代", "リーダー"] },
    { dutyTypeId: "p-night-irregular", roles: ["変則二交代"] },
    { dutyTypeId: "p-night-irregular-leader", roles: ["変則二交代", "リーダー"] },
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

  describe("countOnDay", () => {
    it("役割別カウントと実人数を返す", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-leader",
        s3: "p-night-irregular",
      });
      const { roleCounts, headcount } = pNightComposition.countOnDay(schedule, day1);
      expect(roleCounts.get("三交代")).toBe(2); // pNight + pNightLeader
      expect(roleCounts.get("変則二交代")).toBe(1);
      expect(roleCounts.get("リーダー")).toBe(1);
      expect(headcount).toBe(3);
    });

    it("空の勤務表では全役割 0", () => {
      const { roleCounts, headcount } = pNightComposition.countOnDay(emptySchedule(), day1);
      expect(roleCounts.get("三交代")).toBe(0);
      expect(roleCounts.get("変則二交代")).toBe(0);
      expect(roleCounts.get("リーダー")).toBe(0);
      expect(headcount).toBe(0);
    });
  });

  describe("checkOnDay", () => {
    it("全条件の充足結果を返す", () => {
      const schedule = scheduleWith({
        s1: "p-night-leader",   // 三交代 + リーダー
        s2: "p-night-irregular", // 変則
      });
      const result = pNightComposition.checkOnDay(schedule, day1);
      expect(result.roles).toEqual([
        { role: "三交代", minCount: 1, exact: false, actual: 1, satisfied: true },
        { role: "変則二交代", minCount: 1, exact: false, actual: 1, satisfied: true },
        { role: "リーダー", minCount: 1, exact: true, actual: 1, satisfied: true },
      ]);
      // 実人数は2人（1人が三交代+リーダーを兼ねる）→ totalMin=3 に不足
      expect(result.actualTotal).toBe(2);
      expect(result.totalSatisfied).toBe(false);
      expect(result.satisfied).toBe(false);
    });

    it("不足している役割は satisfied: false", () => {
      const schedule = scheduleWith({ s1: "p-night" }); // 三交代のみ
      const result = pNightComposition.checkOnDay(schedule, day1);
      expect(result.roles[0]).toEqual({ role: "三交代", minCount: 1, exact: false, actual: 1, satisfied: true });
      expect(result.roles[1]).toEqual({ role: "変則二交代", minCount: 1, exact: false, actual: 0, satisfied: false });
      expect(result.roles[2]).toEqual({ role: "リーダー", minCount: 1, exact: true, actual: 0, satisfied: false });
    });
  });

  describe("isSatisfiedOn", () => {
    it("三交代＋変則＋リーダーが揃い、実人数も足りれば充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",           // 三交代
        s2: "p-night-leader",    // 三交代 + リーダー
        s3: "p-night-irregular", // 変則
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(true);
    });

    it("準夜変則3L で変則＋リーダーの両方を満たせるが、実人数が足りなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",                  // 三交代
        s2: "p-night-irregular-leader", // 変則 + リーダー
      });
      // 役割はすべて充足するが、実人数2人 < totalMin 3
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });

    it("準夜変則3L + 準夜 + 準夜変則3 で全充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",                  // 三交代
        s2: "p-night-irregular-leader", // 変則 + リーダー
        s3: "p-night-irregular",        // 変則
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(true);
    });

    it("リーダーがいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-irregular",
        s3: "p-night",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });

    it("変則がいなければ不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night",
        s2: "p-night-leader",
        s3: "p-night",
      });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });

    it("配置に含まれない勤務帯は無視される", () => {
      const schedule = scheduleWith({ s1: "day", s2: "day", s3: "day" });
      expect(pNightComposition.isSatisfiedOn(schedule, day1)).toBe(false);
    });
  });

  describe("totalMin", () => {
    it("totalMin が明示されていればその値を返す", () => {
      expect(pNightComposition.totalMin).toBe(3);
    });

    it("totalMin が省略されていれば roles の minCount の合計を返す", () => {
      const rule = new ShiftCompositionRule({
        key: "test",
        label: "テスト",
        roles: [
          { role: "A", minCount: 2 },
          { role: "B", minCount: 1 },
        ],
        placements: [],
      });
      expect(rule.totalMin).toBe(3);
    });

    it("役割が重複で充足しても実人数が足りなければ不充足", () => {
      // 1人で三交代+リーダーを満たし、もう1人で変則を満たす → 役割OK、実人数2
      const schedule = scheduleWith({
        s1: "p-night-leader",    // 三交代+リーダー
        s2: "p-night-irregular", // 変則
      });
      const result = pNightComposition.checkOnDay(schedule, day1);
      expect(result.roles.every((r) => r.satisfied)).toBe(true);
      expect(result.totalSatisfied).toBe(false);
      expect(result.satisfied).toBe(false);
    });
  });

  describe("unsatisfiedRolesOn", () => {
    it("不充足の役割だけを返す", () => {
      const schedule = scheduleWith({
        s1: "p-night", // 三交代のみ
      });
      const unsat = pNightComposition.unsatisfiedRolesOn(schedule, day1);
      expect(unsat).toHaveLength(2);
      expect(unsat.map((r) => r.role)).toEqual(["変則二交代", "リーダー"]);
    });

    it("全役割充足なら空配列", () => {
      const schedule = scheduleWith({
        s1: "p-night-leader",
        s2: "p-night-irregular",
      });
      expect(pNightComposition.unsatisfiedRolesOn(schedule, day1)).toEqual([]);
    });
  });

  describe("exact semantics", () => {
    it("exact で count を超えると不充足", () => {
      const schedule = scheduleWith({
        s1: "p-night-leader",
        s2: "p-night-irregular-leader", // リーダー 2人 → exact=1 超過
        s3: "p-night",
      });
      const result = pNightComposition.checkOnDay(schedule, day1);
      const leaderResult = result.roles.find((r) => r.role === "リーダー");
      expect(leaderResult?.satisfied).toBe(false);
      expect(leaderResult?.actual).toBe(2);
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
      expect(updated.roles.find((r) => r.role === "変則二交代")?.minCount).toBe(1); // 他は変わらない
    });
  });

  describe("withTotalMin", () => {
    it("totalMin を変更した新インスタンスを返す", () => {
      const updated = pNightComposition.withTotalMin(5);
      expect(updated.totalMin).toBe(5);
      expect(pNightComposition.totalMin).toBe(3); // 元は変わらない
    });

    it("0 未満にはならない", () => {
      const updated = pNightComposition.withTotalMin(-1);
      expect(updated.totalMin).toBe(0);
    });
  });
});
