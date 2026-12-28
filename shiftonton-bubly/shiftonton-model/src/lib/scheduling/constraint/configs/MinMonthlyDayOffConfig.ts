import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { MinMonthlyDayOffConstraint } from "../MinMonthlyDayOffConstraint.js";

export type MinMonthlyDayOffState = { days: number };

export class MinMonthlyDayOffConfig
  implements ConstraintConfig<MinMonthlyDayOffState>
{
  static readonly KEY = "minMonthlyDayOff";
  readonly key = MinMonthlyDayOffConfig.KEY;

  constructor(readonly state: MinMonthlyDayOffState) {}

  build(sources: ConstraintSources): ScheduleConstraint[] {
    return [new MinMonthlyDayOffConstraint(this.state.days, sources.attendanceKinds)];
  }

  withState(state: MinMonthlyDayOffState): MinMonthlyDayOffConfig {
    const days = Math.max(1, Math.floor(state.days));
    if (days === this.state.days) return this;
    return new MinMonthlyDayOffConfig({ days });
  }

  statePlain(): MinMonthlyDayOffState {
    return this.state;
  }

  static fromPlain(state: unknown): MinMonthlyDayOffConfig {
    const s = state as MinMonthlyDayOffState;
    return new MinMonthlyDayOffConfig({ days: s.days });
  }
}
