import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import {
  ShiftPairingRule,
  type ShiftPairingRuleState,
} from "../ShiftPairingRule.js";
import { ShiftPairingConstraint } from "../ShiftPairingConstraint.js";

export type ShiftPairingState = { rules: ShiftPairingRule[] };
export type ShiftPairingPlain = { rules: ShiftPairingRuleState[] };

export class ShiftPairingConfig
  implements ConstraintConfig<ShiftPairingState>
{
  static readonly KEY = "shiftPairingRules";
  readonly key = ShiftPairingConfig.KEY;

  constructor(readonly state: ShiftPairingState) {}

  get rules(): ShiftPairingRule[] {
    return this.state.rules;
  }

  build(sources: ConstraintSources): ScheduleConstraint[] {
    return this.state.rules.map(
      (rule) => new ShiftPairingConstraint(rule, sources.shiftIdsOf),
    );
  }

  withState(state: ShiftPairingState): ShiftPairingConfig {
    return new ShiftPairingConfig(state);
  }

  rule(key: string): ShiftPairingRule | undefined {
    return this.state.rules.find((r) => r.key === key);
  }

  statePlain(): ShiftPairingPlain {
    return { rules: this.state.rules.map((r) => r.state) };
  }

  static fromPlain(state: unknown): ShiftPairingConfig {
    const s = state as ShiftPairingPlain;
    return new ShiftPairingConfig({
      rules: s.rules.map((r) => new ShiftPairingRule(r)),
    });
  }
}
