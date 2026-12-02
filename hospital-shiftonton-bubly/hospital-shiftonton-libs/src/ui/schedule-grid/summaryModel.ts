import type {
  MonthlyStaffSchedule,
  WorkShift,
  WorkingDay,
  ShiftLeaderRule,
  ShiftCompositionRule,
  DutyType,
} from "../../domain/index.js";

/**
 * 集計行（責任者ロール＋カテゴリ別人数＋休み）。
 */
export type SummaryRow = {
  key: string;
  label: string;
  bg: string;
  fg: string;
  count: (dayIndex: number) => number;
  /** 必要人数（分母）。休みなど必要数の概念が無い行は undefined */
  required?: (dayIndex: number) => number;
  /**
   * 責任者行のとき、その稼働日に担当勤務帯へ責任者が入っているか（◯/✕）。
   * これが定義されている行は人数（count）ではなく ◯/✕ を表示する。
   */
  leaderPresent?: (dayIndex: number) => boolean;
  /** 責任者行のロールキー（例: "early"）。未充足 ✕ から違反バブルを開く導線に使う。 */
  ruleKey?: string;
  /** この人数を超えた日は赤く警告する（休み行の「1日の休み上限」など） */
  warnOver?: number;
  /** 勤務帯行の代表 shiftId（同名勤務帯の先頭）。人数不足セルのホバー起点に使う。 */
  shiftId?: string;
  /** 必要人数の読み書きに使うキー名。カテゴリ行では label（"日勤計"）と異なる（"日勤"）。 */
  requiredShiftName?: string;
};

// ── カテゴリ別集計行の定義 ──

type CategoryGroupDef = {
  category: string;
  label: string;
  bg: string;
  fg: string;
  excludeIds?: ReadonlySet<string>;
};

const CATEGORY_GROUPS: CategoryGroupDef[] = [
  { category: "深夜", label: "深夜計", bg: "#e8eaf6", fg: "#283593" },
  { category: "準夜", label: "準夜計", bg: "#ede7f6", fg: "#4a148c" },
  { category: "日勤", label: "日勤計", bg: "#e8f5e9", fg: "#2e7d32", excludeIds: new Set(["mid"]) },
];

/**
 * 集計行を組み立てる。
 * 先頭に責任者ロール行（◯/✕）、続いてカテゴリ別人数（深夜計・準夜計・日勤計）、
 * 最後に「休み」行。
 *
 * カテゴリは DutyType の tallyContributions から自動的にグループ化する。
 */
export function buildSummaryRows(
  schedule: MonthlyStaffSchedule,
  days: WorkingDay[],
  shiftOptions: WorkShift[],
  dutyTypes: readonly DutyType[],
  countsByDay: Map<string, number>[],
  dayOffByDay: number[],
  leaderRules: ShiftLeaderRule[] = [],
  leaderOnly = false,
  maxDayOffPerDay?: number,
  compositionRules: ShiftCompositionRule[] = [],
): SummaryRow[] {
  // 責任者行用: 勤務帯名 → ID 集合
  const shiftGroups: { name: string; shiftIds: string[] }[] = [];
  const groupIndexByName = new Map<string, number>();
  for (const w of shiftOptions) {
    let idx = groupIndexByName.get(w.name);
    if (idx === undefined) {
      idx = shiftGroups.length;
      groupIndexByName.set(w.name, idx);
      shiftGroups.push({ name: w.name, shiftIds: [] });
    }
    shiftGroups[idx].shiftIds.push(w.id);
  }
  const shiftIdsByName = new Map(
    shiftGroups.map((g) => [g.name, new Set(g.shiftIds)] as const),
  );

  const leaderRows: SummaryRow[] = leaderRules.map((rule) => ({
    key: `leader:${rule.key}`,
    ruleKey: rule.key,
    label: rule.label,
    bg: "#eceff1",
    fg: "#455a64",
    count: () => 0,
    leaderPresent: (i: number) =>
      rule.isSatisfiedOn(
        schedule,
        days[i],
        shiftIdsByName.get(rule.shiftName) ?? new Set<string>(),
      ),
  }));

  // 勤務帯構成ルール行（◯/✕）。shiftId → DutyType のマップで判定する。
  const dutyTypeMap = new Map(dutyTypes.map((dt) => [dt.id, dt]));
  const compositionRows: SummaryRow[] = compositionRules.map((rule) => ({
    key: `composition:${rule.key}`,
    ruleKey: rule.key,
    label: rule.label,
    bg: "#eceff1",
    fg: "#455a64",
    count: () => 0,
    leaderPresent: (i: number) =>
      rule.isSatisfiedOn(schedule, days[i], dutyTypeMap),
  }));

  if (leaderOnly) return [...leaderRows, ...compositionRows];

  // カテゴリ → 該当 DutyType の ID 集合＋勤務帯名集合を作る
  const categoryIdSets = CATEGORY_GROUPS.map((def) => {
    const ids: string[] = [];
    const shiftNames = new Set<string>();
    for (const dt of dutyTypes) {
      if (!dt.present) continue;
      if (def.excludeIds?.has(dt.id)) continue;
      if (dt.tallyContributions.some((c) => c.category === def.category)) {
        ids.push(dt.id);
        shiftNames.add(dt.name);
      }
    }
    return { ...def, ids, shiftNames };
  });

  return [
    ...leaderRows,
    ...compositionRows,
    ...categoryIdSets.map((g) => ({
      key: `category:${g.category}`,
      label: g.label,
      bg: g.bg,
      fg: g.fg,
      count: (i: number) =>
        g.ids.reduce((sum, id) => sum + (countsByDay[i].get(id) ?? 0), 0),
      required: (i: number) => {
        let sum = 0;
        for (const name of g.shiftNames) {
          sum += schedule.requiredFor(days[i], name);
        }
        return sum;
      },
      requiredShiftName: g.category,
    })),
    {
      key: "day-off",
      label: "休み",
      bg: "#f5f5f5",
      fg: "#9e9e9e",
      count: (i: number) => dayOffByDay[i],
      warnOver: maxDayOffPerDay,
    },
  ];
}
