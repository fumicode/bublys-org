/**
 * ShiftCompositionConstraint — 勤務帯構成ルールを「違反を出す制約」として扱うアダプタ
 *
 * 宣言的な ShiftCompositionRule（役割ごとの最低人数 + 実人数の下限 + 勤務帯の配置）を、
 * ScheduleConstraint インターフェースに載せる。check は「不充足の稼働日」を
 * 日単位の違反として返す。1日に複数の不充足があれば1つの違反にまとめる。
 *
 * 病院版固有。FormatId = "hospital" で有効になる。
 */
import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import { ShiftCompositionRule } from "./ShiftCompositionRule.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";

export const SHIFT_COMPOSITION_CONSTRAINT = "shift-composition";

export class ShiftCompositionConstraint implements ScheduleConstraint {
  readonly type: string;
  readonly label: string;

  constructor(readonly rule: ShiftCompositionRule) {
    this.type = `${SHIFT_COMPOSITION_CONSTRAINT}:${rule.key}`;
    this.label = rule.label;
  }

  readonly scope = "day" as const;

  describe(): string {
    const parts: string[] = [];
    parts.push(`実人数${this.rule.totalMin}人以上`);
    for (const req of this.rule.roles) {
      const min = req.minCount ?? 1;
      if (req.exact) {
        parts.push(`${req.role}がちょうど${min}人`);
      } else {
        parts.push(min <= 1 ? `${req.role}が1人以上` : `${req.role}が最低${min}人`);
      }
    }
    return `${this.rule.label}に${parts.join("・")}`;
  }

  check(schedule: SchedulingTable): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    for (const day of schedule.workingDays()) {
      const result = this.rule.checkOnDay(schedule, day);
      if (result.satisfied) continue;

      const msgParts: string[] = [];
      const summaryParts: string[] = [];

      if (!result.totalSatisfied) {
        msgParts.push(`実人数が不足（${result.actualTotal}/${result.totalMin}人）`);
        summaryParts.push(`実人数${result.actualTotal}/${result.totalMin}人`);
      }

      for (const r of result.roles) {
        if (r.satisfied) continue;
        if (r.exact && r.actual > r.minCount) {
          msgParts.push(`${r.role}が超過（${r.actual}/${r.minCount}人）`);
          summaryParts.push(`${r.role}が${r.actual}/${r.minCount}人`);
        } else {
          msgParts.push(
            r.minCount <= 1
              ? `${r.role}が不在`
              : `${r.role}が不足（${r.actual}/${r.minCount}人）`
          );
          summaryParts.push(
            r.minCount <= 1
              ? `${r.role}が不在`
              : `${r.role}が${r.actual}/${r.minCount}人`
          );
        }
      }

      violations.push(
        new ConstraintViolation({
          constraintType: this.type,
          staffId: undefined,
          days: [day],
          message: `${this.rule.label}：${msgParts.join("、")}`,
          summary: summaryParts.join("、"),
        })
      );
    }
    return violations;
  }
}
