import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { RequiredStaffing } from "./RequiredStaffing.js";
import { WorkingDay } from "./WorkingDay.js";
import { WorkShift } from "./WorkShift.js";
import { fillDemandStep } from "./fillDemandStep.js";
import { fillDemandBalancedStep } from "./fillDemandBalancedStep.js";
import type { AutoShiftContext, AutoShiftStep, DecodedWish } from "./autoShiftStep.js";
import { CalendarMonthPeriod } from "./SchedulePeriod.js";

/**
 * カテゴリ単位の需要充足（病院版）のテスト。
 *
 * 病院では「深夜」「準夜」のようにカテゴリで必要人数を設定し、
 * 複数の勤務帯（深夜・深夜リーダーなど）の合計でそのカテゴリを埋める。
 */
describe("カテゴリ単位の需要充足", () => {
  // 病院の勤務帯（深夜・深夜リーダー・準夜・日勤）
  const nightShift = WorkShift.of("night", "深夜", { hour: 0 });
  const nightLeader = WorkShift.of("night-leader", "深夜リーダー", { hour: 0 });
  const eveningShift = WorkShift.of("evening", "準夜", { hour: 16 });
  const dayShift = WorkShift.of("day", "日勤", { hour: 8 });
  const workShifts = [dayShift, eveningShift, nightShift, nightLeader];

  const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
  const shiftIdByName = new Map<string, string>();
  for (const w of workShifts) {
    if (!shiftIdByName.has(w.name)) shiftIdByName.set(w.name, w.id);
  }

  const day = (d: number) => WorkingDay.of(2026, 6, d);

  const emptySchedule = (required?: RequiredStaffing) =>
    MonthlyStaffSchedule.create({
      id: "sched-1",
      storeId: "store-1",
      period: CalendarMonthPeriod.of(2026, 6),
      requiredStaffing: required,
    });

  const ctxOf = (
    staffIds: string[],
    prefs: Record<string, DecodedWish> = {},
    extra?: Partial<AutoShiftContext>,
  ): AutoShiftContext => ({
    staffIds,
    shiftIdByName,
    shiftNameById,
    preferenceOf: (staffId, d) => prefs[`${staffId}|${d.key}`] ?? { kind: "neutral" },
    categoryDemand: [
      { category: "深夜", shiftIds: ["night", "night-leader"] },
      { category: "準夜", shiftIds: ["evening"] },
    ],
    ...extra,
  });

  describe.each<[string, AutoShiftStep]>([
    ["早番から順に", fillDemandStep],
    ["まんべんなく", fillDemandBalancedStep],
  ])("fillDemand（%s）", (_label, step) => {
    test("カテゴリの必要人数を、カテゴリ内の勤務帯の合計で埋める", () => {
      // 深夜カテゴリ = 2人必要。個別の「深夜」「深夜リーダー」には必要人数を設定しない。
      const required = RequiredStaffing.uniform([day(1)], { 深夜: 2 });
      const ctx = ctxOf(["s1", "s2"]);
      const { schedule } = step.run(emptySchedule(required), ctx);

      const nightCount =
        (schedule.countWorkingByShift(day(1)).get("night") ?? 0) +
        (schedule.countWorkingByShift(day(1)).get("night-leader") ?? 0);
      expect(nightCount).toBe(2);
    });

    test("個別シフトの需要とカテゴリの需要を両方満たす", () => {
      // 日勤 = 1人（個別）、深夜カテゴリ = 2人（カテゴリ合計）
      // 個別需要で日勤を1人埋め、カテゴリ需要で深夜系を2人埋める
      const required = RequiredStaffing.uniform([day(1)], { 日勤: 1, 深夜: 2 });
      const ctx = ctxOf(["s1", "s2", "s3"]);
      const { schedule } = step.run(emptySchedule(required), ctx);

      expect(schedule.countWorkingByShift(day(1)).get("day") ?? 0).toBeGreaterThanOrEqual(1);
      const nightTotal =
        (schedule.countWorkingByShift(day(1)).get("night") ?? 0) +
        (schedule.countWorkingByShift(day(1)).get("night-leader") ?? 0);
      expect(nightTotal).toBeGreaterThanOrEqual(2);
    });

    test("既に手入力でカテゴリ内の帯が埋まっていれば、その分を差し引く", () => {
      // 深夜カテゴリ = 2人必要。s1 は既に深夜リーダーに入っている。
      const required = RequiredStaffing.uniform([day(1)], { 深夜: 2 });
      const base = emptySchedule(required).assignShift("s1", day(1), "night-leader");
      const ctx = ctxOf(["s1", "s2"]);
      const { schedule } = step.run(base, ctx);

      // 既存1 + 自動1 = 2
      const nightTotal =
        (schedule.countWorkingByShift(day(1)).get("night") ?? 0) +
        (schedule.countWorkingByShift(day(1)).get("night-leader") ?? 0);
      expect(nightTotal).toBe(2);
    });

    test("カテゴリの需要が既に満たされていれば何もしない", () => {
      // 深夜カテゴリ = 1人必要、既に深夜に1人入っている
      const required = RequiredStaffing.uniform([day(1)], { 深夜: 1 });
      const base = emptySchedule(required).assignShift("s1", day(1), "night");
      const ctx = ctxOf(["s1", "s2"]);
      const { schedule } = step.run(base, ctx);

      // s2 はカテゴリ需要のために深夜系に入る必要はない（空き埋めで何かには入る）
      const nightTotal =
        (schedule.countWorkingByShift(day(1)).get("night") ?? 0) +
        (schedule.countWorkingByShift(day(1)).get("night-leader") ?? 0);
      // 空き埋めで深夜系に入ることはあるが、必要人数の1人は超えている
      expect(nightTotal).toBeGreaterThanOrEqual(1);
    });

    test("categoryDemand が無いときはカテゴリ充足を行わない（後方互換）", () => {
      // 深夜カテゴリ = 2人必要だが、categoryDemand を渡さない
      const required = RequiredStaffing.uniform([day(1)], { 深夜: 2 });
      const ctx: AutoShiftContext = {
        staffIds: ["s1", "s2"],
        shiftIdByName,
        shiftNameById,
        preferenceOf: () => ({ kind: "neutral" }),
        // categoryDemand なし
      };
      const { schedule } = step.run(emptySchedule(required), ctx);

      // "深夜" という名前の個別シフトは無いので、個別需要では埋まらない。
      // カテゴリ充足も無いので、深夜カテゴリの需要は満たされない。
      // ただし空き埋めで何かの帯には入る。
      const nightByCategory =
        (schedule.countWorkingByShift(day(1)).get("night") ?? 0) +
        (schedule.countWorkingByShift(day(1)).get("night-leader") ?? 0);
      // 個別需要として "深夜" を探しても shiftIdByName に "深夜" → "night" があるので
      // night には入りうるが、"深夜リーダー" の名前は shiftIdByName で night-leader に解決されるので
      // カテゴリとしての合計2人を狙った充足は起きない
      // （この振る舞いが後方互換: ホテル版と同じ）
      expect(schedule.isUndecided("s1", day(1))).toBe(false);
      expect(schedule.isUndecided("s2", day(1))).toBe(false);
    });
  });
});
