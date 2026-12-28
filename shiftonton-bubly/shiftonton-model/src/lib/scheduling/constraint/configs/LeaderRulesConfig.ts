import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import {
  ShiftLeaderRule,
  type ShiftLeaderRuleState,
} from "../ShiftLeaderRule.js";
import { ShiftLeaderConstraint } from "../ShiftLeaderConstraint.js";

export type LeaderRulesState = { rules: ShiftLeaderRule[] };
export type LeaderRulesPlain = { rules: ShiftLeaderRuleState[] };

export class LeaderRulesConfig implements ConstraintConfig<LeaderRulesState> {
  static readonly KEY = "leaderRules";
  readonly key = LeaderRulesConfig.KEY;

  constructor(readonly state: LeaderRulesState) {}

  get rules(): ShiftLeaderRule[] {
    return this.state.rules;
  }

  build(sources: ConstraintSources): ScheduleConstraint[] {
    return this.state.rules.map(
      (rule) =>
        new ShiftLeaderConstraint(rule, sources.shiftIdsOf(rule.shiftName)),
    );
  }

  withState(state: LeaderRulesState): LeaderRulesConfig {
    return new LeaderRulesConfig(state);
  }

  statePlain(): LeaderRulesPlain {
    return { rules: this.state.rules.map((r) => r.state) };
  }

  rule(key: string): ShiftLeaderRule | undefined {
    return this.state.rules.find((r) => r.key === key);
  }

  addRule(rule: ShiftLeaderRule | ShiftLeaderRuleState): LeaderRulesConfig {
    const added =
      rule instanceof ShiftLeaderRule ? rule : new ShiftLeaderRule(rule);
    if (this.state.rules.some((r) => r.key === added.key)) return this;
    return new LeaderRulesConfig({
      rules: [...this.state.rules, added],
    });
  }

  removeRule(ruleKey: string): LeaderRulesConfig {
    return new LeaderRulesConfig({
      rules: this.state.rules.filter((r) => r.key !== ruleKey),
    });
  }

  mapRule(
    ruleKey: string,
    fn: (r: ShiftLeaderRule) => ShiftLeaderRule,
  ): LeaderRulesConfig {
    return new LeaderRulesConfig({
      rules: this.state.rules.map((r) => (r.key === ruleKey ? fn(r) : r)),
    });
  }

  addLeader(ruleKey: string, staffId: string): LeaderRulesConfig {
    return this.mapRule(ruleKey, (r) => r.withLeader(staffId));
  }

  removeLeader(ruleKey: string, staffId: string): LeaderRulesConfig {
    return this.mapRule(ruleKey, (r) => r.withoutLeader(staffId));
  }

  removeStaff(staffId: string): LeaderRulesConfig {
    if (!this.state.rules.some((r) => r.leaderStaffIds.includes(staffId))) {
      return this;
    }
    return new LeaderRulesConfig({
      rules: this.state.rules.map((r) => r.withoutLeader(staffId)),
    });
  }

  static fromPlain(state: unknown): LeaderRulesConfig {
    const s = state as LeaderRulesPlain;
    return new LeaderRulesConfig({
      rules: s.rules.map((r) => new ShiftLeaderRule(r)),
    });
  }
}
