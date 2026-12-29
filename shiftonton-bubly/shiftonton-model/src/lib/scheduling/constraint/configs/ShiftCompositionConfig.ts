import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import {
  ShiftCompositionRule,
  type ShiftCompositionRuleState,
} from "../ShiftCompositionRule.js";
import { ShiftCompositionConstraint } from "../ShiftCompositionConstraint.js";

export type ShiftCompositionState = { rules: ShiftCompositionRule[] };
export type ShiftCompositionPlain = { rules: ShiftCompositionRuleState[] };

export class ShiftCompositionConfig
  implements ConstraintConfig<ShiftCompositionState>
{
  static readonly KEY = "shiftCompositionRules";
  readonly key = ShiftCompositionConfig.KEY;

  constructor(readonly state: ShiftCompositionState) {}

  get rules(): ShiftCompositionRule[] {
    return this.state.rules;
  }

  build(_sources: ConstraintSources): ScheduleConstraint[] {
    return this.state.rules.map(
      (rule) => new ShiftCompositionConstraint(rule),
    );
  }

  withState(state: ShiftCompositionState): ShiftCompositionConfig {
    return new ShiftCompositionConfig(state);
  }

  rule(key: string): ShiftCompositionRule | undefined {
    return this.state.rules.find((r) => r.key === key);
  }

  statePlain(): ShiftCompositionPlain {
    return { rules: this.state.rules.map((r) => r.state) };
  }

  static fromPlain(state: unknown): ShiftCompositionConfig {
    const s = state as ShiftCompositionPlain;
    return new ShiftCompositionConfig({
      rules: s.rules.map((r) => new ShiftCompositionRule(r)),
    });
  }
}
