/**
 * StaffAffinityConstraint — 相性ルール（斥力）を「違反を出す制約」として扱う（#239）
 *
 * 斥力: 同じ日に同じ勤務帯（出勤）のペアがいたら違反。
 *
 * ルールは AffinityRulesConfig が持ち、ConstraintSet の中で管理する。
 * ShiftLeaderConstraint と同じパターン。
 */
import { StaffSchedule } from "./StaffSchedule.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { AffinityRule } from "./AffinityRule.js";
import type { WorkingStaffGroup } from "../staff/WorkingStaffGroup.js";

export const STAFF_AFFINITY_CONSTRAINT = "staff-affinity";

/** 違反の constraintType からペアのキーを取り出す */
export function parseAffinityConstraintType(
  constraintType: string
): { peerStaffId: string } | undefined {
  const prefix = `${STAFF_AFFINITY_CONSTRAINT}:`;
  if (!constraintType.startsWith(prefix)) return undefined;
  return { peerStaffId: constraintType.slice(prefix.length) };
}

export class StaffAffinityConstraint implements ScheduleConstraint {
  readonly type = STAFF_AFFINITY_CONSTRAINT;
  readonly label = "相性";
  readonly scope = "day" as const;

  constructor(
    private readonly rules: readonly AffinityRule[],
    private readonly shiftNameById: ReadonlyMap<string, string>,
    private readonly staffGroup?: WorkingStaffGroup,
  ) {}

  describe(): string {
    return "相性の合わない人は同じ勤務帯を避ける";
  }

  check(schedule: StaffSchedule): ConstraintViolation[] {
    if (this.rules.length === 0) return [];

    const staffIds = new Set(schedule.assignments.map((a) => a.staffId));
    const staffNameById = this.buildStaffNameMap();
    const violations: ConstraintViolation[] = [];

    for (const day of schedule.workingDays()) {
      for (const rule of this.rules) {
        if (!staffIds.has(rule.staffIdA) || !staffIds.has(rule.staffIdB)) {
          continue;
        }
        const cellA = schedule.statusOf(rule.staffIdA, day);
        const cellB = schedule.statusOf(rule.staffIdB, day);
        if (cellA.kind !== "work" || cellB.kind !== "work") continue;
        if (cellA.shiftId !== cellB.shiftId) continue;

        const nameA = staffNameById.get(rule.staffIdA) ?? rule.staffIdA;
        const nameB = staffNameById.get(rule.staffIdB) ?? rule.staffIdB;
        const shiftName = this.shiftNameById.get(cellA.shiftId) ?? cellA.shiftId;
        const reasonSuffix = rule.reason ? `（${rule.reason}）` : "";
        violations.push(
          new ConstraintViolation({
            constraintType: `${STAFF_AFFINITY_CONSTRAINT}:${rule.staffIdB}`,
            staffId: rule.staffIdA,
            days: [day],
            message: `${shiftName}は${nameB}との相性で入れない勤務帯です${reasonSuffix}`,
            summary: `${nameB}と同帯`,
          }),
          new ConstraintViolation({
            constraintType: `${STAFF_AFFINITY_CONSTRAINT}:${rule.staffIdA}`,
            staffId: rule.staffIdB,
            days: [day],
            message: `${shiftName}は${nameA}との相性で入れない勤務帯です${reasonSuffix}`,
            summary: `${nameA}と同帯`,
          }),
        );
      }
    }
    return violations;
  }

  private buildStaffNameMap(): ReadonlyMap<string, string> {
    if (!this.staffGroup) return new Map();
    const map = new Map<string, string>();
    for (const m of this.staffGroup.members) {
      const name = m.staff?.name ?? m.staffId;
      map.set(m.staffId, name);
    }
    return map;
  }
}
