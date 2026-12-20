import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { AllowedShiftConstraint } from "../AllowedShiftConstraint.js";

export type AllowedShiftState = { enabled: boolean };

export class AllowedShiftConfig implements ConstraintConfig<AllowedShiftState> {
  static readonly KEY = "checkAllowedShift";
  readonly key = AllowedShiftConfig.KEY;

  constructor(readonly state: AllowedShiftState) {}

  build(sources: ConstraintSources): ScheduleConstraint[] {
    if (!this.state.enabled || !sources.staffGroup) return [];
    return [
      new AllowedShiftConstraint(sources.staffGroup, sources.shiftNameById),
    ];
  }

  withState(state: AllowedShiftState): AllowedShiftConfig {
    if (state.enabled === this.state.enabled) return this;
    return new AllowedShiftConfig(state);
  }

  statePlain(): AllowedShiftState {
    return this.state;
  }

  static fromPlain(state: unknown): AllowedShiftConfig {
    const s = state as AllowedShiftState;
    return new AllowedShiftConfig({ enabled: s.enabled });
  }
}
