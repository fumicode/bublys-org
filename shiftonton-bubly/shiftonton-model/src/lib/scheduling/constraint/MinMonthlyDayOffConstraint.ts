/**
 * MinMonthlyDayOffConstraint — 月の最低休日数制約
 *
 * 「各スタッフは月に最低 N 日は休む」という制約。
 * 特定の稼働日ではなく「その月ぜんたい」の話なので、違反はスタッフ単位（days は空）で表す。
 *
 * 判定は「今すでに N 日に届いているか」ではなく「残りの未定日を全部休みにしても
 * もう届かない（＝達成不可能）か」で行う。月の途中はまだ休みを入れる余地があるので、
 * 単に「今はまだ N 日未満」というだけでは違反にしない（伝播・候補絞り込みが、月初のように
 * ほぼ未定な状態を毎回「矛盾」と誤検知しないようにするため）。
 *
 * 行政版（AttendanceKind あり）では、生の休み日数ではなく集計の「計」（countsTowardTotal
 * カテゴリの合算）で判定する。未定セルは「計」に最も寄与する AttendanceKind を選んだ場合の
 * 最大寄与量で楽観的に見積もる（達成不可能判定なので、最大限休んでも届かなければ違反）。
 */
import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { AttendanceKind } from "../../attendance/AttendanceKind.js";
import { computeAttendanceTally, tallyCategories, hasTotalColumn } from "../../attendance/attendanceTally.js";

export const MIN_MONTHLY_DAY_OFF_CONSTRAINT = "min-monthly-day-off";

/**
 * 1セルが「計」に寄与できる最大量を AttendanceKind[] から求める。
 * 各 AttendanceKind について countsTowardTotal な寄与量を合算し、その最大値を返す。
 */
function maxTotalContributionPerCell(attendanceKinds: readonly AttendanceKind[]): number {
  let max = 0;
  for (const dt of attendanceKinds) {
    let sum = 0;
    for (const c of dt.tallyContributions) {
      if (c.countsTowardTotal !== false) sum += c.weight;
    }
    if (sum > max) max = sum;
  }
  return max;
}

export class MinMonthlyDayOffConstraint implements ScheduleConstraint {
  readonly type = MIN_MONTHLY_DAY_OFF_CONSTRAINT;
  readonly label = "休日";
  /** 対象スタッフの月間休み日数だけを見る（他スタッフには影響しない） */
  readonly scope = "staff" as const;

  /**
   * @param minDays 月の最低休日数（既定 8）
   * @param attendanceKinds 行政版: AttendanceKind 配列を渡すと「計」で判定する
   */
  constructor(
    readonly minDays = 8,
    readonly attendanceKinds?: readonly AttendanceKind[],
  ) {}

  describe(): string {
    return `月に${this.minDays}日以上休む`;
  }

  check(schedule: SchedulingTable): ConstraintViolation[] {
    const useTally = this.attendanceKinds && this.attendanceKinds.length > 0
      && hasTotalColumn(tallyCategories(this.attendanceKinds));
    return useTally
      ? this.checkByTally(schedule, this.attendanceKinds!)
      : this.checkByDayOff(schedule);
  }

  /** ホテル版: 生の休み日数で判定 */
  private checkByDayOff(schedule: SchedulingTable): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    const days = schedule.workingDays();
    const unit = schedule.period.words.unit;
    const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
    for (const staffId of staffIds) {
      const off = days.filter(
        (d) => schedule.statusOf(staffId, d).kind === "day-off"
      ).length;
      const undecided = days.filter(
        (d) => schedule.statusOf(staffId, d).kind === "undecided"
      ).length;
      if (off + undecided < this.minDays) {
        violations.push(
          new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [],
            message: `休みが${unit}${off}日（最低${this.minDays}日必要、残り${undecided}日では届きません）`,
            summary: `${unit}の休みが最低${this.minDays}日に届かない`,
          })
        );
      }
    }
    return violations;
  }

  /** 行政版: AttendanceKind の集計「計」で判定 */
  private checkByTally(
    schedule: SchedulingTable,
    attendanceKinds: readonly AttendanceKind[],
  ): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    const days = schedule.workingDays();
    const unit = schedule.period.words.unit;
    const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
    const tallies = computeAttendanceTally(schedule, staffIds, attendanceKinds);
    const maxPerCell = maxTotalContributionPerCell(attendanceKinds);
    const tallyByStaff = new Map(tallies.map((t) => [t.staffId, t]));

    for (const staffId of staffIds) {
      const tally = tallyByStaff.get(staffId);
      const total = tally?.total ?? 0;
      const undecided = days.filter(
        (d) => schedule.statusOf(staffId, d).kind === "undecided"
      ).length;
      if (total + undecided * maxPerCell < this.minDays) {
        violations.push(
          new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [],
            message: `休みの計が${unit}${total}日（最低${this.minDays}日必要、残り${undecided}日では届きません）`,
            summary: `${unit}の休みが最低${this.minDays}日に届かない`,
          })
        );
      }
    }
    return violations;
  }
}
