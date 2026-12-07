import {
  Staff,
  ConstraintSet,
  ShiftLeaderRule,
  ShiftIntervalRule,
  ShiftPairingRule,
  ShiftCompositionRule,
  DEFAULT_SHIFT_INTERVAL_RULES,
  DEFAULT_SHIFT_PAIRING_RULES,
} from "@bublys-org/hospital-shiftonton-model";

/**
 * 病院版リーダールールの定義（グローバルテンプレート用）。
 * 候補者（leaderStaffIds）は勤務表ごとに決まるので、ここでは空。
 */
const HOSPITAL_LEADER_RULE_DEFS: {
  key: string;
  label: string;
  shiftName: string;
  minCount: number;
  dayTypeFilter?: "weekday" | "weekend";
}[] = [
  { key: "day-leader-a", label: "日勤L(A)", shiftName: "リーダー", minCount: 1, dayTypeFilter: "weekday" },
  { key: "day-leader-b", label: "日勤L(B)", shiftName: "リーダー", minCount: 1, dayTypeFilter: "weekday" },
];

/** 勤務帯構成ルール（役割ごとの要件 + 勤務帯の配置） */
import type { ShiftCompositionRuleState } from "@bublys-org/hospital-shiftonton-model";

const HOSPITAL_COMPOSITION_RULE_DEFS: ShiftCompositionRuleState[] = [
  {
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
  },
  {
    key: "d-night-composition",
    label: "深夜帯構成",
    totalMin: 3,
    roles: [
      { role: "三交代", minCount: 1 },
      { role: "変則二交代", minCount: 1 },
      { role: "リーダー", minCount: 1, exact: true },
    ],
    placements: [
      { dutyTypeId: "d-night", roles: ["三交代"] },
      { dutyTypeId: "d-night-leader", roles: ["三交代", "リーダー"] },
      { dutyTypeId: "d-night-irregular", roles: ["変則二交代"] },
      { dutyTypeId: "d-night-irregular-leader", roles: ["変則二交代", "リーダー"] },
    ],
  },
];

/**
 * グローバルの制約セットテンプレートを作る。
 * リーダールールの定義（役割名・担当勤務帯・最低人数）だけを持ち、
 * 候補者は勤務表ごとに設定する。
 */
export function createGlobalConstraintSet(id: string): ConstraintSet {
  return new ConstraintSet({
    id,
    leaderRules: HOSPITAL_LEADER_RULE_DEFS.map(
      (def) => new ShiftLeaderRule({ ...def, leaderStaffIds: [] })
    ),
    compositionRules: HOSPITAL_COMPOSITION_RULE_DEFS.map(
      (def) => new ShiftCompositionRule(def)
    ),
    shiftIntervalRules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r)),
    shiftPairingRules: DEFAULT_SHIFT_PAIRING_RULES.map((r) => new ShiftPairingRule(r)),
    checkMaxDayOffPerDay: false,
  });
}

/**
 * スタッフ一覧からリーダールールの候補者を解決し、勤務表ごとの制約セットを作る。
 *
 * 候補者の決め方:
 *   - 日勤L(A): Aチームのリーダー・中堅
 *   - 日勤L(B): Bチームのリーダー・中堅
 *   - 準夜L / 深夜L: 両チームのリーダー・中堅（夜勤に入れる人）
 */
export function createScheduleConstraintSet(
  id: string,
  staffList: Staff[]
): ConstraintSet {
  const leaderCandidateRoles = new Set(["リーダー", "中堅"]);

  const teamACandidates = staffList
    .filter((s) => s.team === "A" && leaderCandidateRoles.has(s.role ?? ""))
    .map((s) => s.id);
  const teamBCandidates = staffList
    .filter((s) => s.team === "B" && leaderCandidateRoles.has(s.role ?? ""))
    .map((s) => s.id);

  const candidatesByKey: Record<string, string[]> = {
    "day-leader-a": teamACandidates,
    "day-leader-b": teamBCandidates,
  };

  return new ConstraintSet({
    id,
    leaderRules: HOSPITAL_LEADER_RULE_DEFS.map(
      (def) =>
        new ShiftLeaderRule({
          ...def,
          leaderStaffIds: candidatesByKey[def.key] ?? [],
        })
    ),
    compositionRules: HOSPITAL_COMPOSITION_RULE_DEFS.map(
      (def) => new ShiftCompositionRule(def)
    ),
    shiftIntervalRules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r)),
    shiftPairingRules: DEFAULT_SHIFT_PAIRING_RULES.map((r) => new ShiftPairingRule(r)),
    checkMaxDayOffPerDay: false,
  });
}
