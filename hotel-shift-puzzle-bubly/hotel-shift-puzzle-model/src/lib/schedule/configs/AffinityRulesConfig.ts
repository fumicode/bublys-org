import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { AffinityRule, type AffinityRuleState } from "../AffinityRule.js";
import { StaffAffinityConstraint } from "../StaffAffinityConstraint.js";

export type AffinityRulesState = { rules: AffinityRule[] };
export type AffinityRulesPlain = { rules: AffinityRuleState[] };

export class AffinityRulesConfig
  implements ConstraintConfig<AffinityRulesState>
{
  static readonly KEY = "affinityRules";
  readonly key = AffinityRulesConfig.KEY;

  constructor(readonly state: AffinityRulesState) {}

  get rules(): AffinityRule[] {
    return this.state.rules;
  }

  build(sources: ConstraintSources): ScheduleConstraint[] {
    if (this.state.rules.length === 0) return [];
    return [
      new StaffAffinityConstraint(
        this.state.rules,
        sources.shiftNameById,
        sources.staffGroup,
      ),
    ];
  }

  withState(state: AffinityRulesState): AffinityRulesConfig {
    return new AffinityRulesConfig(state);
  }

  statePlain(): AffinityRulesPlain {
    return { rules: this.state.rules.map((r) => r.state) };
  }

  addRule(rule: AffinityRule | AffinityRuleState): AffinityRulesConfig {
    const added =
      rule instanceof AffinityRule ? rule : new AffinityRule(rule);
    if (this.state.rules.some((r) => r.samePair(added))) return this;
    return new AffinityRulesConfig({
      rules: [...this.state.rules, added],
    });
  }

  removeRule(staffIdA: string, staffIdB: string): AffinityRulesConfig {
    const target = new AffinityRule({ staffIdA, staffIdB });
    return new AffinityRulesConfig({
      rules: this.state.rules.filter((r) => !r.samePair(target)),
    });
  }

  /** 指定のスタッフが関わるルールをすべて除去する */
  removeStaff(staffId: string): AffinityRulesConfig {
    if (!this.state.rules.some((r) => r.involves(staffId))) return this;
    return new AffinityRulesConfig({
      rules: this.state.rules.filter((r) => !r.involves(staffId)),
    });
  }

  static fromPlain(state: unknown): AffinityRulesConfig {
    const s = state as AffinityRulesPlain;
    return new AffinityRulesConfig({
      rules: s.rules.map((r) => AffinityRule.fromPlain(r)),
    });
  }
}
