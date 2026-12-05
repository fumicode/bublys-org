/**
 * ShiftCompositionConstraint — 勤務帯構成ルールを「違反を出す制約」として扱うアダプタ
 *
 * 宣言的な ShiftCompositionRule（「カテゴリ X にタグ A が最低 n1 人、タグ B が最低 n2 人…」）を、
 * ScheduleConstraint インターフェースに載せる。check は「不充足の稼働日」を
 * 日単位の違反として返す。1日に複数の不充足タグがあれば1つの違反にまとめる。
 */
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import { ShiftCompositionRule } from "./ShiftCompositionRule.js";
import type { DutyType } from "./DutyType.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";

export const SHIFT_COMPOSITION_CONSTRAINT = "shift-composition";

export class ShiftCompositionConstraint implements ScheduleConstraint {
  readonly type: string;
  readonly label: string;

  constructor(
    readonly rule: ShiftCompositionRule,
    readonly dutyTypes: ReadonlyMap<string, DutyType>
  ) {
    this.type = `${SHIFT_COMPOSITION_CONSTRAINT}:${rule.key}`;
    this.label = rule.label;
  }

  readonly scope = "day" as const;

  describe(): string {
    const parts = this.rule.requirements.map((req) => {
      const min = req.minCount ?? 1;
      return min <= 1
        ? `${req.tag}が1人以上`
        : `${req.tag}が最低${min}人`;
    });
    return `${this.rule.tallyCategory}帯に${parts.join("・")}`;
  }

  check(schedule: MonthlyStaffSchedule): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    for (const day of schedule.workingDays()) {
      const unsatisfied = this.rule.unsatisfiedOn(schedule, day, this.dutyTypes);
      if (unsatisfied.length === 0) continue;

      const parts = unsatisfied.map((r) =>
        r.minCount <= 1
          ? `${r.tag}が不在`
          : `${r.tag}が不足（${r.actual}/${r.minCount}人）`
      );
      const summaryParts = unsatisfied.map((r) =>
        r.minCount <= 1
          ? `${r.tag}が不在`
          : `${r.tag}が${r.actual}/${r.minCount}人`
      );
      violations.push(
        new ConstraintViolation({
          constraintType: this.type,
          staffId: undefined,
          days: [day],
          message: `${this.rule.tallyCategory}帯：${parts.join("、")}`,
          summary: summaryParts.join("、"),
        })
      );
    }
    return violations;
  }
}
