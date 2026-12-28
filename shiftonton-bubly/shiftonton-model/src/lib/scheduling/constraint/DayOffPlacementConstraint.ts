import { DayOffStyle } from "../../staff/DayOffStyle.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import type { SchedulingTable } from "../schedule/SchedulingTable.js";
import type { PrecedingPeriodTail } from "../schedule/PrecedingPeriodTail.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { WorkingDay } from "../../period/WorkingDay.js";

export const DAY_OFF_PLACEMENT = "day-off-placement";

export class DayOffPlacementConstraint implements ScheduleConstraint {
  readonly type = DAY_OFF_PLACEMENT;
  readonly label = "休みの形";
  readonly scope = "staff" as const;

  constructor(
    private readonly dayOffStyleOf: (staffId: string) => DayOffStyle,
  ) {}

  describe(): string {
    return "休みの配置が各人の形（分散型/連休型）に合っている";
  }

  check(schedule: SchedulingTable): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    const days = schedule.workingDays();
    const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
    const tail = schedule.precedingTail;

    for (const staffId of staffIds) {
      const style = this.dayOffStyleOf(staffId);
      const dayOffDays = days.filter((d) => schedule.isDayOff(staffId, d));
      if (dayOffDays.length === 0) continue;

      if (style.isClustered) {
        this.checkClustered(staffId, days, dayOffDays, tail, violations);
      } else {
        this.checkSpread(staffId, days, dayOffDays, tail, violations);
      }
    }

    return violations;
  }

  private checkClustered(
    staffId: string,
    days: WorkingDay[],
    dayOffDays: WorkingDay[],
    tail: PrecedingPeriodTail | undefined,
    violations: ConstraintViolation[],
  ): void {
    const offSet = new Set(dayOffDays.map((d) => d.key));

    for (const day of dayOffDays) {
      const idx = days.findIndex((d) => d.equals(day));
      const prevOff =
        idx > 0
          ? offSet.has(days[idx - 1].key)
          : tailDayIsOff(tail, staffId);
      const nextOff =
        idx < days.length - 1 ? offSet.has(days[idx + 1].key) : false;

      if (!prevOff && !nextOff) {
        violations.push(
          new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [day],
            message: "孤立した休み（連休型なのに隣に休みがない）",
            summary: "孤立した休み",
          }),
        );
      }
    }
  }

  private checkSpread(
    staffId: string,
    days: WorkingDay[],
    dayOffDays: WorkingDay[],
    tail: PrecedingPeriodTail | undefined,
    violations: ConstraintViolation[],
  ): void {
    const offSet = new Set(dayOffDays.map((d) => d.key));

    for (const day of dayOffDays) {
      const idx = days.findIndex((d) => d.equals(day));
      const prevOff =
        idx > 0
          ? offSet.has(days[idx - 1].key)
          : tailDayIsOff(tail, staffId);
      const nextOff =
        idx < days.length - 1 ? offSet.has(days[idx + 1].key) : false;

      if (prevOff || nextOff) {
        violations.push(
          new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [day],
            message: "連休になっている（分散型なので休みを散らすべき）",
            summary: "連休（分散型）",
          }),
        );
      }
    }
  }
}

function tailDayIsOff(
  tail: PrecedingPeriodTail | undefined,
  staffId: string,
): boolean {
  if (!tail || tail.days.length === 0) return false;
  const lastDay = tail.days[tail.days.length - 1];
  return tail.cellOf(staffId, lastDay)?.value.kind === "day-off";
}
