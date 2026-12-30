import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import {
  ShiftIntervalRule,
  normalizeIntervalRuleState,
  type ShiftIntervalRuleState,
} from "../ShiftIntervalRule.js";
import { ShiftIntervalConstraint } from "../ShiftIntervalConstraint.js";

export type ShiftIntervalState = { rules: ShiftIntervalRule[] };
export type ShiftIntervalPlain = { rules: ShiftIntervalRuleState[] };

export class ShiftIntervalConfig
  implements ConstraintConfig<ShiftIntervalState>
{
  static readonly KEY = "shiftIntervalRules";
  readonly key = ShiftIntervalConfig.KEY;

  constructor(readonly state: ShiftIntervalState) {}

  get rules(): ShiftIntervalRule[] {
    return this.state.rules;
  }

  build(sources: ConstraintSources): ScheduleConstraint[] {
    return this.state.rules.map(
      (rule) => new ShiftIntervalConstraint(rule, sources.shiftIdsOf),
    );
  }

  withState(state: ShiftIntervalState): ShiftIntervalConfig {
    return new ShiftIntervalConfig(state);
  }

  rule(key: string): ShiftIntervalRule | undefined {
    return this.state.rules.find((r) => r.key === key);
  }

  statePlain(): ShiftIntervalPlain {
    return { rules: this.state.rules.map((r) => r.state) };
  }

  static fromPlain(state: unknown): ShiftIntervalConfig {
    const s = state as { rules: Record<string, unknown>[] };
    return new ShiftIntervalConfig({
      rules: s.rules.map((r) => new ShiftIntervalRule(normalizeIntervalRuleState(r as never))),
    });
  }
}
