import type {
  SchedulingTable,
  WorkShift,
  WorkingDay,
  ShiftLeaderRule,
  AttendanceKind,
  ShiftCompositionRule,
} from "../../domain/index.js";
import { ShiftVocabulary } from "../../domain/index.js";
import { SHIFT_BG, SHIFT_FG } from "./constants.js";

/**
 * 集計行（責任者ロール＋勤務帯ごと＋休み）。勤務帯はセルと同じ色で色分けし、
 * 必要スタッフ数（分母）を持つ。休み行は必要数の概念が無いので required は undefined。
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
   * ルールが求めない日は undefined（空欄）。
   */
  leaderPresent?: (dayIndex: number) => boolean | undefined;
  /** 責任者行のロールキー（例: "early"）。未充足 ✕ から違反バブルを開く導線に使う。 */
  ruleKey?: string;
  /** この人数を超えた日は赤く警告する（休み行の「1日の休み上限」など） */
  warnOver?: number;
  /** 勤務帯行の代表 shiftId（同名勤務帯の先頭）。人数不足セルのホバー起点に使う。 */
  shiftId?: string;
  /** 必要人数の読み書きに使うキー名。カテゴリ行では label（"日勤計"）と異なる（"日勤"）。 */
  requiredShiftName?: string;
};

// ── カテゴリ別集計行の定義（病院版のように tallyContributions で束ねる） ──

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
 *
 * attendanceKinds が渡され、かつ tallyContributions にカテゴリ定義がある場合は
 * カテゴリ別集計（深夜計・準夜計・日勤計）を使う（病院版）。
 * そうでなければ勤務帯ごとの人数を並べる（ホテル版）。
 *
 * 先頭に責任者ロール行（◯/✕）、続いて構成ルール行（◯/✕）、
 * 続いて勤務帯/カテゴリ別人数、最後に「休み」行。
 */
export function buildSummaryRows(
  schedule: SchedulingTable,
  days: WorkingDay[],
  shiftOptions: WorkShift[],
  countsByDay: Map<string, number>[],
  dayOffByDay: number[],
  leaderRules: ShiftLeaderRule[] = [],
  /** true なら責任者行（◯/✕）だけ返す（必要人数・休み行は出さない）。抽出ビュー用 */
  leaderOnly = false,
  /** 1日の休み人数の上限。これを超えた日は休み行を赤く警告する */
  maxDayOffPerDay?: number,
  /** 病院版: 勤怠区分（tallyContributions を持つ）→ カテゴリ別集計を使う */
  attendanceKinds?: readonly AttendanceKind[],
  compositionRules: ShiftCompositionRule[] = [],
): SummaryRow[] {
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

  // 責任者ルールは担当の勤務帯を id で指す（名前で書かれた古い記録は語彙が id 群に読み替える）
  const vocabulary = ShiftVocabulary.of(shiftOptions);

  // 責任者ロール行（早責/夜責 など）。充足判定は宣言的ルール（ShiftLeaderRule）に委ねる。
  const leaderRows: SummaryRow[] = leaderRules.map((rule) => ({
    key: `leader:${rule.key}`,
    ruleKey: rule.key,
    label: rule.label,
    bg: "#eceff1",
    fg: "#455a64",
    count: () => 0,
    leaderPresent: (i: number) =>
      rule.appliesToDay(schedule, days[i])
        ? rule.isSatisfiedOn(schedule, days[i], vocabulary.shiftIdsOf(rule.shiftId))
        : undefined,
  }));

  // 構成ルール行（◯/✕）
  const compositionRows: SummaryRow[] = compositionRules.map((rule) => ({
    key: `composition:${rule.key}`,
    ruleKey: rule.key,
    label: rule.label,
    bg: "#eceff1",
    fg: "#455a64",
    count: () => 0,
    leaderPresent: (i: number) =>
      rule.isSatisfiedOn(schedule, days[i]),
  }));

  // 抽出ビューなど：該当制約の充足行だけ出す
  if (leaderOnly) return [...leaderRows, ...compositionRows];

  // カテゴリ別集計を使うか判定: attendanceKinds があり、CATEGORY_GROUPS のいずれかに該当するものがある
  const useCategoryMode = attendanceKinds && attendanceKinds.length > 0 &&
    attendanceKinds.some((ak) =>
      ak.present && ak.tallyContributions.some((c) =>
        CATEGORY_GROUPS.some((g) => g.category === c.category),
      ),
    );

  const shiftCountRows: SummaryRow[] = useCategoryMode
    ? buildCategoryRows(schedule, days, countsByDay, attendanceKinds!, shiftIdsByName)
    : shiftGroups.map((g) => {
        const colorId = g.shiftIds[0];
        return {
          key: `shift:${g.name}`,
          label: g.name,
          bg: SHIFT_BG[colorId] ?? "#eceff1",
          fg: SHIFT_FG[colorId] ?? "#455a64",
          count: (i: number) =>
            g.shiftIds.reduce((sum, id) => sum + (countsByDay[i].get(id) ?? 0), 0),
          required: (i: number) => schedule.requiredFor(days[i], g.name),
          shiftId: colorId,
        };
      });

  return [
    ...leaderRows,
    ...compositionRows,
    ...shiftCountRows,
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

function buildCategoryRows(
  schedule: SchedulingTable,
  days: WorkingDay[],
  countsByDay: Map<string, number>[],
  attendanceKinds: readonly AttendanceKind[],
  shiftIdsByName: ReadonlyMap<string, ReadonlySet<string>>,
): SummaryRow[] {
  return CATEGORY_GROUPS.map((def) => {
    const ids: string[] = [];
    const shiftNames = new Set<string>();
    for (const ak of attendanceKinds) {
      if (!ak.present) continue;
      if (def.excludeIds?.has(ak.id)) continue;
      if (ak.tallyContributions.some((c) => c.category === def.category)) {
        ids.push(ak.id);
        shiftNames.add(ak.name);
      }
    }
    return {
      key: `category:${def.category}`,
      label: def.label,
      bg: def.bg,
      fg: def.fg,
      count: (i: number) =>
        ids.reduce((sum, id) => sum + (countsByDay[i].get(id) ?? 0), 0),
      required: (i: number) => {
        let sum = 0;
        for (const name of shiftNames) {
          sum += schedule.requiredFor(days[i], name);
        }
        return sum;
      },
      requiredShiftName: def.category,
    };
  }).filter((row) => row.count !== undefined);
}
