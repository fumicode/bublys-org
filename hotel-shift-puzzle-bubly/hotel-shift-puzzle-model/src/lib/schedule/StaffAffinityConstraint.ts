/**
 * StaffAffinityConstraint — 相性ルールを「違反を出す制約」として扱う（#239）
 *
 * 斥力: 同じ日に同じ勤務帯（出勤）のペアがいたら違反。
 * 引力: 同じ日に両方出勤なのに違う勤務帯のペアがいたら違反。
 *
 * 相性は Staff に持ち、片方だけが持てば十分。制約は双方向にチェックする。
 * 違反は各ペアの各人に1件ずつ出す（SVG線で結ぶとき両端が必要なため）。
 */
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { Staff } from "../staff/Staff.js";
import type { AffinityKind } from "../staff/StaffAffinity.js";

export const STAFF_AFFINITY_CONSTRAINT = "staff-affinity";

/** 違反の constraintType から相手の staffId と kind を取り出す */
export function parseAffinityConstraintType(
  constraintType: string
): { peerStaffId: string; kind: AffinityKind } | undefined {
  const m = constraintType.match(
    /^staff-affinity:(repulsion|attraction):(.+)$/
  );
  if (!m) return undefined;
  return { kind: m[1] as AffinityKind, peerStaffId: m[2] };
}

type AffinityPair = {
  staffIdA: string;
  staffIdB: string;
  kind: AffinityKind;
  reason: string | undefined;
};

export class StaffAffinityConstraint implements ScheduleConstraint {
  readonly type = STAFF_AFFINITY_CONSTRAINT;
  readonly label = "相性";
  readonly scope = "day" as const;

  /**
   * @param globalStaffById グローバル名簿（最新のタグ・相性を持つ）
   * @param staffNameById スタッフID → 名前（違反の文に使う）
   * @param shiftNameById 勤務帯ID → 名前（違反の文に使う）
   */
  constructor(
    private readonly globalStaffById: ReadonlyMap<string, Staff>,
    private readonly staffNameById: ReadonlyMap<string, string>,
    private readonly shiftNameById: ReadonlyMap<string, string> = new Map()
  ) {}

  describe(): string {
    return "相性の合わない人は同じ勤務帯を避ける";
  }

  check(schedule: MonthlyStaffSchedule): ConstraintViolation[] {
    const pairs = this.collectPairs(schedule);
    if (pairs.length === 0) return [];

    const violations: ConstraintViolation[] = [];
    for (const day of schedule.workingDays()) {
      for (const pair of pairs) {
        const cellA = schedule.statusOf(pair.staffIdA, day);
        const cellB = schedule.statusOf(pair.staffIdB, day);
        if (cellA.kind !== "work" || cellB.kind !== "work") continue;

        if (pair.kind === "repulsion" && cellA.shiftId === cellB.shiftId) {
          const nameA = this.staffNameById.get(pair.staffIdA) ?? pair.staffIdA;
          const nameB = this.staffNameById.get(pair.staffIdB) ?? pair.staffIdB;
          const shiftName = this.shiftNameById.get(cellA.shiftId) ?? cellA.shiftId;
          const reasonSuffix = pair.reason ? `（${pair.reason}）` : "";
          const typeA = `${STAFF_AFFINITY_CONSTRAINT}:repulsion:${pair.staffIdB}`;
          const typeB = `${STAFF_AFFINITY_CONSTRAINT}:repulsion:${pair.staffIdA}`;
          violations.push(
            new ConstraintViolation({
              constraintType: typeA,
              staffId: pair.staffIdA,
              days: [day],
              message: `${shiftName}は${nameB}との相性（斥力）で入れない勤務帯です${reasonSuffix}`,
              summary: `${nameB}と同帯`,
            }),
            new ConstraintViolation({
              constraintType: typeB,
              staffId: pair.staffIdB,
              days: [day],
              message: `${shiftName}は${nameA}との相性（斥力）で入れない勤務帯です${reasonSuffix}`,
              summary: `${nameA}と同帯`,
            })
          );
        }

        if (pair.kind === "attraction" && cellA.shiftId !== cellB.shiftId) {
          const nameA = this.staffNameById.get(pair.staffIdA) ?? pair.staffIdA;
          const nameB = this.staffNameById.get(pair.staffIdB) ?? pair.staffIdB;
          const shiftNameA = this.shiftNameById.get(cellA.shiftId) ?? cellA.shiftId;
          const shiftNameB = this.shiftNameById.get(cellB.shiftId) ?? cellB.shiftId;
          const reasonSuffix = pair.reason ? `（${pair.reason}）` : "";
          const typeA = `${STAFF_AFFINITY_CONSTRAINT}:attraction:${pair.staffIdB}`;
          const typeB = `${STAFF_AFFINITY_CONSTRAINT}:attraction:${pair.staffIdA}`;
          violations.push(
            new ConstraintViolation({
              constraintType: typeA,
              staffId: pair.staffIdA,
              days: [day],
              message: `${shiftNameA}は${nameB}（${shiftNameB}）との相性（引力）で揃わない勤務帯です${reasonSuffix}`,
              summary: `${nameB}と別帯`,
            }),
            new ConstraintViolation({
              constraintType: typeB,
              staffId: pair.staffIdB,
              days: [day],
              message: `${shiftNameB}は${nameA}（${shiftNameA}）との相性（引力）で揃わない勤務帯です${reasonSuffix}`,
              summary: `${nameA}と別帯`,
            })
          );
        }
      }
    }
    return violations;
  }

  /** 勤務表に登場するスタッフから、重複のないペアを収集する */
  private collectPairs(schedule: MonthlyStaffSchedule): AffinityPair[] {
    const staffIds = new Set(
      schedule.assignments.map((a) => a.staffId)
    );
    const seen = new Set<string>();
    const pairs: AffinityPair[] = [];

    for (const staffId of staffIds) {
      const staff = this.globalStaffById.get(staffId);
      if (!staff) continue;
      for (const affinity of staff.affinities) {
        if (!staffIds.has(affinity.targetStaffId)) continue;
        const key = [staffId, affinity.targetStaffId].sort().join(":");
        const pairKey = `${key}:${affinity.kind}`;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        pairs.push({
          staffIdA: staffId,
          staffIdB: affinity.targetStaffId,
          kind: affinity.kind,
          reason: affinity.reason,
        });
      }
    }
    return pairs;
  }
}
