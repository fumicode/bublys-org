import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { MaxConsecutiveWorkdaysConstraint } from "../MaxConsecutiveWorkdaysConstraint.js";

export type MaxConsecutiveWorkdaysState = { days: number };

export class MaxConsecutiveWorkdaysConfig
  implements ConstraintConfig<MaxConsecutiveWorkdaysState>
{
  static readonly KEY = "maxConsecutiveWorkdays";
  readonly key = MaxConsecutiveWorkdaysConfig.KEY;

  constructor(readonly state: MaxConsecutiveWorkdaysState) {}

  build(_sources: ConstraintSources): ScheduleConstraint[] {
    return [new MaxConsecutiveWorkdaysConstraint(this.state.days)];
  }

  withState(state: MaxConsecutiveWorkdaysState): MaxConsecutiveWorkdaysConfig {
    const days = Math.max(1, Math.floor(state.days));
    if (days === this.state.days) return this;
    return new MaxConsecutiveWorkdaysConfig({ days });
  }

  statePlain(): MaxConsecutiveWorkdaysState {
    return this.state;
  }

  static fromPlain(state: unknown): MaxConsecutiveWorkdaysConfig {
    const s = state as MaxConsecutiveWorkdaysState;
    return new MaxConsecutiveWorkdaysConfig({ days: s.days });
  }
}
