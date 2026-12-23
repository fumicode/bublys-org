/**
 * dutyTally — DutyType の tallyContributions に基づく休み集計（#257-266）
 *
 * 勤務表のスタッフ×日の割当を DutyType に解決し、カテゴリごとに寄与量を合算する。
 * 純粋関数。React も Redux も import しない。
 */
import type { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import type { DutyType } from "./DutyType.js";
import type { ShiftAssignment } from "./ShiftAssignment.js";

/** スタッフ1人のカテゴリ別集計 */
export type StaffTally = {
  staffId: string;
  /** カテゴリ名 → 合算した寄与量（例: "週" → 4, "年休" → 1.5） */
  byCategory: ReadonlyMap<string, number>;
  /** 「計」列の値（countsTowardTotal なカテゴリの合算） */
  total: number;
};

/** カテゴリの並び順（DutyType[] に登場する順） */
export type TallyCategory = {
  name: string;
  /** このカテゴリの値が「計」に算入されるか */
  countsTowardTotal: boolean;
};

/**
 * DutyType 配列から集計カテゴリ一覧を導出する（出現順を保つ）。
 */
export function tallyCategories(dutyTypes: readonly DutyType[]): TallyCategory[] {
  const seen = new Map<string, TallyCategory>();
  const categories: TallyCategory[] = [];
  for (const dt of dutyTypes) {
    for (const c of dt.tallyContributions) {
      if (!seen.has(c.category)) {
        const cat: TallyCategory = {
          name: c.category,
          countsTowardTotal: c.countsTowardTotal !== false,
        };
        seen.set(c.category, cat);
        categories.push(cat);
      }
    }
  }
  return categories;
}

/** 「計」に算入するカテゴリがあるか */
export function hasTotalColumn(categories: readonly TallyCategory[]): boolean {
  return categories.some((c) => c.countsTowardTotal);
}

type DutyTypeLookup = {
  byId: Map<string, DutyType>;
  byName: Map<string, DutyType>;
};

function buildLookup(dutyTypes: readonly DutyType[]): DutyTypeLookup {
  const byId = new Map<string, DutyType>();
  const byName = new Map<string, DutyType>();
  for (const dt of dutyTypes) {
    byId.set(dt.id, dt);
    byName.set(dt.name, dt);
  }
  return { byId, byName };
}

/**
 * 1つの割当（セル）を DutyType に解決する。
 *   - 出勤（shiftId あり）→ DutyType.id が一致するもの
 *   - 休み（dayOffReason あり）→ name が一致するもの
 *   - 休み（reason なし）/ 未定 → undefined
 */
function resolveDutyType(a: ShiftAssignment, lookup: DutyTypeLookup): DutyType | undefined {
  if (a.shiftId) return lookup.byId.get(a.shiftId);
  if (a.isDayOff && a.dayOffReason) return lookup.byName.get(a.dayOffReason);
  return undefined;
}

/** 割当（セル）→ 勤務区分 の引き方。集計と同じ解き方を、ほかの読み手にも使わせる */
export function dutyTypeResolver(
  dutyTypes: readonly DutyType[],
): (assignment: ShiftAssignment) => DutyType | undefined {
  const lookup = buildLookup(dutyTypes);
  return (a) => resolveDutyType(a, lookup);
}

/**
 * スタッフ1人の全稼働日を走査し、カテゴリ別の寄与量を合算する。
 */
function tallyForStaff(
  schedule: MonthlyStaffSchedule,
  staffId: string,
  lookup: DutyTypeLookup,
  totalCategories: ReadonlySet<string>,
): StaffTally {
  const totals = new Map<string, number>();
  for (const a of schedule.assignmentsForStaff(staffId)) {
    const dt = resolveDutyType(a, lookup);
    if (!dt) continue;
    for (const c of dt.tallyContributions) {
      totals.set(c.category, (totals.get(c.category) ?? 0) + c.weight);
    }
  }
  let total = 0;
  for (const [cat, val] of totals) {
    if (totalCategories.has(cat)) total += val;
  }
  return { staffId, byCategory: totals, total };
}

/**
 * 勤務表の全スタッフの休み集計を計算する。
 */
export function computeDutyTally(
  schedule: MonthlyStaffSchedule,
  staffIds: readonly string[],
  dutyTypes: readonly DutyType[],
  categories?: readonly TallyCategory[],
): StaffTally[] {
  const lookup = buildLookup(dutyTypes);
  const cats = categories ?? tallyCategories(dutyTypes);
  const totalCats = new Set(
    cats.filter((c) => c.countsTowardTotal).map((c) => c.name),
  );
  return staffIds.map((staffId) =>
    tallyForStaff(schedule, staffId, lookup, totalCats),
  );
}

/**
 * 1カテゴリの寄与量を表示用文字列にする。
 * 整数なら小数点なし、半端（0.5 等）なら小数1桁。
 */
export function formatTallyValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/**
 * 自動シフトが休みを置くときの既定の reason（name）を返す。
 * 「計」に算入される不在の DutyType のうち最初のもの（＝週休）。なければ undefined。
 */
export function defaultWeeklyRestReason(
  dutyTypes: readonly DutyType[],
): string | undefined {
  for (const dt of dutyTypes) {
    if (dt.present) continue;
    for (const c of dt.tallyContributions) {
      if (c.countsTowardTotal !== false) return dt.name;
    }
  }
  return undefined;
}
