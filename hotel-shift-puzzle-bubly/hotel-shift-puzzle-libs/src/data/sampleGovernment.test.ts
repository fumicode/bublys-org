import { describe, expect, it } from "vitest";
import { createGovernmentSample } from "./sampleGovernment.js";

describe("行政版の例データ", () => {
  const sample = createGovernmentSample();

  it("テンプレートの期とスタッフ（正規12人＋会計年度7人、イニシャル）を読む", () => {
    expect(sample.period.days().map((d) => d.key).slice(0, 1)).toEqual(["2026-10-25"]);
    expect(sample.period.days()).toHaveLength(28);
    expect(sample.staffList).toHaveLength(19);
    expect(sample.staffList.every((s) => /^[A-ZＡ-Ｚ][\s　][A-ZＡ-Ｚ][2２]?$/.test(s.name))).toBe(true);
    expect(sample.staffGroup.members.filter((m) => m.subNumber !== undefined)).toHaveLength(7);
  });

  it("正規は A・B・E・H・h、会計年度は丸数字の勤務だけに入れる", () => {
    const allowed = (id: string) => sample.staffGroup.memberOf(id)?.state.allowedShiftIds;
    expect(allowed("gov-staff-01")).toEqual(["shift-A", "shift-B", "shift-E", "shift-H", "shift-h"]);
    expect(allowed("gov-staff-13")).toEqual(["shift-①", "shift-②", "shift-③", "shift-⑥", "shift-⑦"]);
    expect(sample.attendanceKindSet.workKinds()).toHaveLength(10);
  });

  it("全員の希望が入り、祝日には必要人数を置かない", () => {
    expect(sample.wishes).toHaveLength(19);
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
});
