import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import {
  ShiftLeaderRule,
  type ShiftLeaderRuleState,
  type ShiftLeaderRulePlain,
} from "../ShiftLeaderRule.js";
import { ShiftLeaderConstraint } from "../ShiftLeaderConstraint.js";

export type LeaderRulesState = { rules: ShiftLeaderRule[] };
export type LeaderRulesPlain = { rules: ShiftLeaderRulePlain[] };

export class LeaderRulesConfig implements ConstraintConfig<LeaderRulesState> {
  static readonly KEY = "leaderRules";
  readonly key = LeaderRulesConfig.KEY;

  constructor(readonly state: LeaderRulesState) {}

  get rules(): ShiftLeaderRule[] {
    return this.state.rules;
  }

  build(sources: ConstraintSources): ScheduleConstraint[] {
    // 担当の勤務帯は id で指す。名前で書かれた古い記録は語彙が id 群に読み替える
    return this.state.rules.map((rule) => {
      const ref = rule.shiftId;
      const shiftIds =
        sources.vocabulary?.shiftIdsOf(ref) ?? [...new Set([ref, ...sources.shiftIdsOf(ref)])];
      const shiftLabel =
        sources.vocabulary?.shiftLabelOf(ref) ?? sources.shiftNameById.get(ref) ?? ref;
      return new ShiftLeaderConstraint(rule, shiftIds, shiftLabel);
    });
  }

  withState(state: LeaderRulesState): LeaderRulesConfig {
    return new LeaderRulesConfig(state);
  }

  statePlain(): LeaderRulesPlain {
    return { rules: this.state.rules.map((r) => r.toPlain()) };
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
      rules: s.rules.map((r) => ShiftLeaderRule.fromPlain(r)),
    });
  }
}
