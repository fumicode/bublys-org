/**
 * ShiftPairingConstraint — 準夜→深夜のような必須シーケンスを「違反を出す制約」として扱うアダプタ。
 *
 * ShiftIntervalConstraint と同じ形: ルールの allowsNextDay() に訊くだけで、
 * ここの仕事は勤務帯名の翻訳と違反への詰め替え。
 *
 * scope は 'staff'（同じスタッフの前後の日だけを見る）。
 */
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import { ShiftPairingRule } from "./ShiftPairingRule.js";
import type { WorkingDay } from "./WorkingDay.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";

export const SHIFT_PAIRING_CONSTRAINT = "shift-pairing";

/** その制約種別がペアリング（準夜→深夜のような必須シーケンス）か。表示側が印の形を選ぶのに使う。 */
export const isShiftPairingConstraintType = (type: string): boolean =>
  type === SHIFT_PAIRING_CONSTRAINT ||
  type.startsWith(`${SHIFT_PAIRING_CONSTRAINT}:`);

export class ShiftPairingConstraint implements ScheduleConstraint {
  readonly type: string;
  readonly label: string;
  readonly scope = "staff" as const;

  private readonly shiftNameById: Map<string, string>;

  constructor(
    readonly rule: ShiftPairingRule,
    shiftIdsOf: (shiftName: string) => string[]
  ) {
    this.type = `${SHIFT_PAIRING_CONSTRAINT}:${rule.key}`;
    this.label = rule.label;
    this.shiftNameById = new Map();
    for (const name of rule.allShiftNames) {
      for (const id of shiftIdsOf(name)) this.shiftNameById.set(id, name);
    }
  }

  describe(): string {
    return this.rule.describe();
  }

  check(schedule: MonthlyStaffSchedule): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    if (this.shiftNameById.size === 0) return violations;

    const days = schedule.workingDays();
    const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
    const tail = schedule.precedingTail;
    const lastOfPrev = tail?.lastDay;

    for (const staffId of staffIds) {
      // 前月末→今月1日
      if (tail && lastOfPrev && days.length > 0) {
        const prevShiftName = tail.shiftNameOn(staffId, lastOfPrev);
        const nextShiftName = this.shiftNameOn(schedule, staffId, days[0]);
        if (
          prevShiftName !== undefined &&
          !this.rule.allowsNextDay(prevShiftName, nextShiftName)
        ) {
          const expected = this.rule.pairedTo(prevShiftName);
          violations.push(
            this.toViolation(staffId, lastOfPrev, days[0], prevShiftName, nextShiftName, expected)
          );
        }
      }

      for (let i = 0; i + 1 < days.length; i++) {
        const prevDay = days[i];
        const nextDay = days[i + 1];
        const prevShiftName = this.shiftNameOn(schedule, staffId, prevDay);
        const nextShiftName = this.shiftNameOn(schedule, staffId, nextDay);

        // 順方向: 前日が FROM なら翌日は TO でなければならない
        if (prevShiftName !== undefined) {
          if (!schedule.isUndecided(staffId, nextDay)) {
            if (!this.rule.allowsNextDay(prevShiftName, nextShiftName)) {
              const expected = this.rule.pairedTo(prevShiftName);
              violations.push(
                this.toViolation(staffId, prevDay, nextDay, prevShiftName, nextShiftName, expected)
              );
            }
          }
        }

        // 逆方向: 翌日が TO なら前日は FROM でなければならない
        if (nextShiftName !== undefined) {
          if (!schedule.isUndecided(staffId, prevDay)) {
            if (!this.rule.allowsPrevDay(nextShiftName, prevShiftName)) {
              const expectedFrom = this.rule.pairedFrom(nextShiftName);
              violations.push(
                this.toReverseViolation(staffId, prevDay, nextDay, nextShiftName, prevShiftName, expectedFrom)
              );
            }
          }
        }
      }

      // 逆方向: 月初（期の最初の日）に TO 側が入っている場合、前月末が FROM でなければ違反
      // ただし前月末が不明なら例外（月初は単独配置OK）
      if (tail && lastOfPrev && days.length > 0) {
        const firstNextName = this.shiftNameOn(schedule, staffId, days[0]);
        if (firstNextName !== undefined) {
          const prevName = tail.shiftNameOn(staffId, lastOfPrev);
          if (!this.rule.allowsPrevDay(firstNextName, prevName)) {
            const expectedFrom = this.rule.pairedFrom(firstNextName);
            violations.push(
              this.toReverseViolation(staffId, lastOfPrev, days[0], firstNextName, prevName, expectedFrom)
            );
          }
        }
      }
    }

    return violations;
  }

  private toViolation(
    staffId: string,
    prevDay: WorkingDay,
    nextDay: WorkingDay,
    prevShiftName: string,
    _nextShiftName: string | undefined,
    expectedShiftName: string | undefined
  ): ConstraintViolation {
    return new ConstraintViolation({
      constraintType: this.type,
      staffId,
      days: [prevDay, nextDay],
      message: `${prevShiftName}の翌日は${expectedShiftName}が必要`,
      summary: `${prevShiftName}の翌日は${expectedShiftName}`,
    });
  }

  private toReverseViolation(
    staffId: string,
    prevDay: WorkingDay,
    nextDay: WorkingDay,
    nextShiftName: string,
    _prevShiftName: string | undefined,
    expectedFromName: string | undefined
  ): ConstraintViolation {
    return new ConstraintViolation({
      constraintType: this.type,
      staffId,
      days: [prevDay, nextDay],
      message: `${nextShiftName}の前日は${expectedFromName}が必要`,
      summary: `${nextShiftName}の前日は${expectedFromName}`,
    });
  }

  private shiftNameOn(
    schedule: MonthlyStaffSchedule,
    staffId: string,
    day: WorkingDay
  ): string | undefined {
    const shiftId = schedule.getShiftIdFor(staffId, day);
    return shiftId === undefined ? undefined : this.shiftNameById.get(shiftId);
  }
}
