/**
 * attendanceTally — AttendanceKind の tallyContributions に基づく休み集計（#257-266）
 *
 * 勤務表のスタッフ×日の割当を AttendanceKind に解決し、カテゴリごとに寄与量を合算する。
 * 純粋関数。React も Redux も import しない。
 */
import type { SchedulingTable } from "../scheduling/schedule/SchedulingTable.js";
import type { AttendanceKind } from "./AttendanceKind.js";
import type { AttendanceSlot } from "./AttendanceSlot.js";

/** スタッフ1人のカテゴリ別集計 */
export type StaffTally = {
  staffId: string;
  /** カテゴリ名 → 合算した寄与量（例: "週" → 4, "年休" → 1.5） */
  byCategory: ReadonlyMap<string, number>;
  /** 「計」列の値（countsTowardTotal なカテゴリの合算） */
  total: number;
};

/** カテゴリの並び順（AttendanceKind[] に登場する順） */
export type TallyCategory = {
  name: string;
  /** このカテゴリの値が「計」に算入されるか */
  countsTowardTotal: boolean;
};

/**
 * AttendanceKind 配列から集計カテゴリ一覧を導出する（出現順を保つ）。
 */
export function tallyCategories(attendanceKinds: readonly AttendanceKind[]): TallyCategory[] {
  const seen = new Map<string, TallyCategory>();
  const categories: TallyCategory[] = [];
  for (const dt of attendanceKinds) {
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

type AttendanceKindLookup = {
  byId: Map<string, AttendanceKind>;
  byShortName: Map<string, AttendanceKind>;
};

function buildLookup(attendanceKinds: readonly AttendanceKind[]): AttendanceKindLookup {
  const byId = new Map<string, AttendanceKind>();
  const byShortName = new Map<string, AttendanceKind>();
  for (const dt of attendanceKinds) {
    byId.set(dt.id, dt);
    byShortName.set(dt.shortName, dt);
  }
  return { byId, byShortName };
}

/**
 * 1つの割当（セル）に入っている AttendanceKind のすべて。勤務と休みを併せ持つ日は両方。
 *   - 出勤 → AttendanceKind.id が一致するもの
 *   - 休み → id が一致するもの（古い記録の略号も引ける）
 *   - 種別なしの休み / 未定 → 無し
 */
function attendanceKindsIn(slot: AttendanceSlot, lookup: AttendanceKindLookup): AttendanceKind[] {
  const work = slot.workDayRole && lookup.byId.get(slot.workDayRole.kindId);
  const leaves = slot
    .dayOffOrLeaveKindIds()
    .map((id) => lookup.byId.get(id) ?? lookup.byShortName.get(id));
  return [work, ...leaves].filter((kind) => kind !== undefined);
}

/**
 * スタッフ1人の全稼働日を走査し、カテゴリ別の寄与量を合算する。
 */
function tallyForStaff(
  schedule: SchedulingTable,
  staffId: string,
  lookup: AttendanceKindLookup,
  totalCategories: ReadonlySet<string>,
): StaffTally {
  const totals = new Map<string, number>();
  for (const a of schedule.assignmentsForStaff(staffId)) {
    for (const kind of attendanceKindsIn(a.slot, lookup)) {
      for (const c of kind.tallyContributions) {
        totals.set(c.category, (totals.get(c.category) ?? 0) + c.weight);
      }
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
export function computeAttendanceTally(
  schedule: SchedulingTable,
  staffIds: readonly string[],
  attendanceKinds: readonly AttendanceKind[],
  categories?: readonly TallyCategory[],
): StaffTally[] {
  const lookup = buildLookup(attendanceKinds);
  const cats = categories ?? tallyCategories(attendanceKinds);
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
 * 自動シフトが休みを置くときの既定の reason（勤怠区分の id）を返す。
 * 「計」に算入される不在の AttendanceKind のうち最初のもの（＝週休）。なければ undefined。
 */
export function defaultWeeklyRestReason(
  attendanceKinds: readonly AttendanceKind[],
): string | undefined {
  for (const dt of attendanceKinds) {
    if (dt.present) continue;
    for (const c of dt.tallyContributions) {
      if (c.countsTowardTotal !== false) return dt.id;
    }
  }
  return undefined;
}
