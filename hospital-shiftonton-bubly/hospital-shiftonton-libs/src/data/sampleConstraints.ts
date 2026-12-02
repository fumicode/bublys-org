import {
  Staff,
  ConstraintSet,
  ShiftLeaderRule,
  ShiftIntervalRule,
  ShiftPairingRule,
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
  { key: "night-leader-p", label: "準夜L", shiftName: "準夜リーダー", minCount: 1 },
  { key: "night-leader-d", label: "深夜L", shiftName: "深夜リーダー", minCount: 1 },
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
    shiftIntervalRules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r)),
    shiftPairingRules: DEFAULT_SHIFT_PAIRING_RULES.map((r) => new ShiftPairingRule(r)),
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
  const allNightCandidates = [...teamACandidates, ...teamBCandidates];

  const candidatesByKey: Record<string, string[]> = {
    "day-leader-a": teamACandidates,
    "day-leader-b": teamBCandidates,
    "night-leader-p": allNightCandidates,
    "night-leader-d": allNightCandidates,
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
    shiftIntervalRules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r)),
    shiftPairingRules: DEFAULT_SHIFT_PAIRING_RULES.map((r) => new ShiftPairingRule(r)),
  });
}
