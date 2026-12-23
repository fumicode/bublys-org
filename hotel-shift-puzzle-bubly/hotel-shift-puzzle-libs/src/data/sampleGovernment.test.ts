import { describe, expect, it } from "vitest";
import { isNationalHoliday } from "../feature/rokuyoNote.js";
import { isDayOffChosen, isWorkWish, workWishKey, workWishShiftId } from "../ui/shiftWishOptions.js";
import { createGovernmentSample } from "./sampleGovernment.js";

describe("行政版の例データ", () => {
  const sample = createGovernmentSample();

  it("テンプレートの期とスタッフ（正規11人＋会計年度8人）を読む", () => {
    expect(sample.period.days().map((d) => d.key).slice(0, 1)).toEqual(["2026-10-25"]);
    expect(sample.period.days()).toHaveLength(28);
    expect(sample.staffList).toHaveLength(19);
    expect(new Set(sample.staffList.map((s) => s.name)).size).toBe(19);
    expect(sample.staffGroup.members.filter((m) => m.subNumber !== undefined)).toHaveLength(8);
  });

  it("名簿の前半を A、後半を B のグループにする", () => {
    const [a, b] = sample.departments;
    expect([a.name, b.name]).toEqual(["Aグループ", "Bグループ"]);
    expect(sample.staffList.map((s) => s.departmentId)).toEqual([
      ...Array(10).fill(a.id),
      ...Array(9).fill(b.id),
    ]);
  });

  it("正規は A・B・E・H・h、会計年度は丸数字の勤務だけに入れる", () => {
    const allowed = (id: string) => sample.staffGroup.memberOf(id)?.state.allowedShiftIds;
    expect(allowed("gov-staff-01")).toEqual(["shift-A", "shift-B", "shift-E", "shift-H", "shift-h"]);
    expect(allowed("gov-staff-12")).toEqual(["shift-①", "shift-②", "shift-③", "shift-⑥", "shift-⑦"]);
    expect(sample.attendanceKindSet.workKinds()).toHaveLength(10);
  });

  it("割当はまっさらで始まり、祝日には必要人数を置かない", () => {
    const days = sample.period.days();
    const required = (key: string) =>
      sample.schedule.requiredFor(days.find((d) => d.key === key)!, "A勤務");
    expect(required("2026-11-02")).toBe(3);
    expect(required("2026-11-03")).toBe(0);
    expect(required("2026-11-01")).toBe(0);
  });

  it("月間休暇日数（9日）を休みの下限にする", () => {
    expect(sample.constraintSet.minMonthlyDayOff).toBe(9);
  });

  it("全員が希望を出していて、どれも平日（土日祝は無い）", () => {
    expect(sample.wishes.map((w) => w.staffId)).toEqual(sample.staffList.map((s) => s.id));
    for (const wish of sample.wishes) {
      const days = sample.period.days().filter((d) => !wish.isEmptyOn(d));
      expect(days).toHaveLength(3);
      expect(days.every((d) => d.isWeekday && !isNationalHoliday(d))).toBe(true);
    }
  });

  it("希望の勤務は、その人が入れる勤務だけを指す", () => {
    for (const wish of sample.wishes) {
      const allowed = sample.staffGroup.memberOf(wish.staffId)!.state.allowedShiftIds!;
      const keys = sample.period.days().flatMap((d) => Object.keys(wish.wishesOn(d)));
      for (const key of keys.filter(isWorkWish)) expect(allowed).toContain(workWishShiftId(key));
    }
  });

  it("グループごとに 4 人のリーダーがいて、人の要る日は希望どおり休んでも 2 人残る", () => {
    const rules = sample.constraintSet.leaderRules;
    expect(rules.map((r) => [r.label, r.leaderStaffIds.length, r.minCount])).toEqual([
      ["Aリーダー", 4, 2],
      ["Bリーダー", 4, 2],
    ]);
    const wishOf = new Map(sample.wishes.map((w) => [w.staffId, w]));
    rules.forEach((rule, i) => {
      const groups = rule.leaderStaffIds.map((id) => sample.staffList.find((s) => s.id === id)!.departmentId);
      expect(new Set(groups)).toEqual(new Set([sample.departments[i].id]));
      for (const day of sample.period.days()) {
        if (!rule.appliesToDay(sample.schedule, day)) continue;
        const free = rule.leaderStaffIds.filter((id) => {
          const wish = wishOf.get(id)!;
          return !isDayOffChosen(wish, day) && wish.preferenceFor(day, workWishKey(rule.shiftId)) !== "avoid";
        });
        expect(free.length).toBeGreaterThanOrEqual(2);
      }
    });
  });

  it("リーダーは、土日と祝日には求めない", () => {
    const [rule] = sample.constraintSet.leaderRules;
    const applied = sample.period.days().filter((d) => rule.appliesToDay(sample.schedule, d)).map((d) => d.key);
    expect(applied).toContain("2026-11-02");
    expect(applied).not.toContain("2026-11-03");
    expect(applied).not.toContain("2026-11-01");
  });

  it("相性は 2 組。どちらも同じグループの 2 人", () => {
    const groupOf = (id: string) => sample.staffList.find((s) => s.id === id)!.departmentId;
    expect(sample.constraintSet.affinityRules).toHaveLength(2);
    for (const rule of sample.constraintSet.affinityRules) {
      expect(groupOf(rule.staffIdA)).toBe(groupOf(rule.staffIdB));
    }
  });
});
