import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { MaxDayOffPerDayConstraint } from "../MaxDayOffPerDayConstraint.js";

export type MaxDayOffPerDayState = { count: number };

export class MaxDayOffPerDayConfig
  implements ConstraintConfig<MaxDayOffPerDayState>
{
  static readonly KEY = "maxDayOffPerDay";
  readonly key = MaxDayOffPerDayConfig.KEY;

  constructor(readonly state: MaxDayOffPerDayState) {}

  build(_sources: ConstraintSources): ScheduleConstraint[] {
    return [new MaxDayOffPerDayConstraint(this.state.count)];
  }

  withState(state: MaxDayOffPerDayState): MaxDayOffPerDayConfig {
    const count = Math.max(1, Math.floor(state.count));
    if (count === this.state.count) return this;
    return new MaxDayOffPerDayConfig({ count });
  }

  statePlain(): MaxDayOffPerDayState {
    return this.state;
  }

  static fromPlain(state: unknown): MaxDayOffPerDayConfig {
    const s = state as MaxDayOffPerDayState;
    return new MaxDayOffPerDayConfig({ count: s.count });
  }
}
