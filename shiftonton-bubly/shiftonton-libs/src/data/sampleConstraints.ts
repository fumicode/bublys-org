import {
  AffinityRule,
  ConstraintSet,
  ShiftLeaderRule,
  type ShiftLeaderRuleState,
} from "@bublys-org/shiftonton-model";

/**
 * サンプルの制約（勤務表ごとの ConstraintSet）。
 *
 * 以前は「責任者ロールの定義（config）」＋「どのスタッフが責任者か（Staff.leaderRoleKeys）」に
 * 分かれていたが、制約は勤務表側の要件なので ConstraintSet に一本化した。ここはその
 * サンプル（会社ごとに差し替える想定の入口）。
 *   - 早責: 早番に最低1人。会計の女性2人＋高橋。
 *   - 予責: 早番に最低1人（予約責任者）。山本（兼務）＋田中。
 *   - 夜責: 遅番に最低1人。土屋＋中村。
 *
 * 勤務間インターバル（遅番の翌日は早番・中番に入れない）は会社ごとに変わらない法律由来なので、
 * モデル層の既定（DEFAULT_SHIFT_INTERVAL_RULES）をそのまま使う。
 */

/** 責任者ロールの定義（会社ごとの雛形）。 */
const LEADER_ROLE_DEFS: Omit<ShiftLeaderRuleState, "leaderStaffIds">[] = [
  { key: "early", label: "早責", shiftId: "early" },
  { key: "reservation", label: "予責", shiftId: "early" },
  { key: "night", label: "夜責", shiftId: "late" },
];

/** ロール → 候補者（責任者）スタッフID。旧 Staff.leaderRoleKeys 相当。 */
const SAMPLE_LEADERS_BY_ROLE: Record<string, string[]> = {
  early: ["staff-7", "staff-8", "staff-3"], // 山本・小林・高橋
  reservation: ["staff-7", "staff-4"], // 山本（兼務）・田中
  night: ["staff-tsuchiya", "staff-6"], // 土屋・中村
};

/**
 * サンプルの制約セット（責任者ルール＋連勤上限＋希望チェック）を作る。
 * id はグローバルのテンプレートなら "global"、勤務表ごとの独自セットなら scheduleId。
 *
 * 勤務間インターバル（遅番明け）は会社ごとに変わらない法律由来なので、ここでは持たせず
 * ConstraintSet の既定（DEFAULT_SHIFT_INTERVAL_RULES）に任せる。
 *
 * `maxDayOffPerDay` は勤務表ごとに変えられる。終盤シナリオ（9月）は「その日に休める枠が
 * もう残っていない」状況を作りたいので、需要から決まる休み人数ちょうどまで絞る。
 */
export function createSampleConstraintSetFor(
  id: string,
  options: { maxDayOffPerDay?: number } = {}
): ConstraintSet {
  const leaderRules = LEADER_ROLE_DEFS.map(
    (def) =>
      new ShiftLeaderRule({
        ...def,
        leaderStaffIds: [...(SAMPLE_LEADERS_BY_ROLE[def.key] ?? [])],
      })
  );
  let cs = ConstraintSet.empty(id);
  for (const rule of leaderRules) {
    cs = cs.addRule(rule);
  }
  // 相性ルール（斥力のみ）: 田中 ↔ 鈴木
  cs = cs.addAffinityRule(
    new AffinityRule({ staffIdA: "staff-2", staffIdB: "staff-4", reason: "性格の不一致" }),
  );
  if (options.maxDayOffPerDay !== undefined) {
    cs = cs.withMaxDayOffPerDay(options.maxDayOffPerDay);
  }
  // サンプルデータは休みの配置パターンを考慮せずに組んであるので無効にする
  cs = cs.withCheckDayOffPlacement(false);
  return cs;
}

/** 責任者ロール → 候補者。シナリオ生成が責任者を満たすために参照する。 */
export const SAMPLE_LEADER_STAFF_IDS = SAMPLE_LEADERS_BY_ROLE;
