import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { AffinityRule, type AffinityRuleState } from "../AffinityRule.js";
import { StaffAffinityConstraint } from "../StaffAffinityConstraint.js";

export type AffinityRulesState = {
  rules: AffinityRule[];
  /** アンカー（斥力グループの起点となるスタッフID）。パートナー未設定でも残る。 */
  anchors: string[];
};
export type AffinityRulesPlain = {
  rules: AffinityRuleState[];
  anchors?: string[];
};

export type AffinityGroup = {
  anchorStaffId: string;
  partners: AffinityRule[];
};

export class AffinityRulesConfig
  implements ConstraintConfig<AffinityRulesState>
{
  static readonly KEY = "affinityRules";
  readonly key = AffinityRulesConfig.KEY;

  constructor(readonly state: AffinityRulesState) {}

  get rules(): AffinityRule[] {
    return this.state.rules;
  }

  get anchors(): readonly string[] {
    return this.state.anchors;
  }

  /** アンカーごとにルールをまとめた表示用グループ */
  get groups(): AffinityGroup[] {
    return this.state.anchors.map((anchorId) => ({
      anchorStaffId: anchorId,
      partners: this.state.rules.filter(
        (r) => r.staffIdA === anchorId
      ),
    }));
  }

  build(sources: ConstraintSources): ScheduleConstraint[] {
    if (this.state.rules.length === 0) return [];
    return [
      new StaffAffinityConstraint(
        this.state.rules,
        sources.shiftNameById,
        sources.staffNameById,
      ),
    ];
  }

  withState(state: AffinityRulesState): AffinityRulesConfig {
    return new AffinityRulesConfig(state);
  }

  statePlain(): AffinityRulesPlain {
    return {
      rules: this.state.rules.map((r) => r.state),
      anchors: this.state.anchors.length > 0 ? this.state.anchors : undefined,
    };
  }

  // --- アンカー操作 ---

  addAnchor(staffId: string): AffinityRulesConfig {
    if (this.state.anchors.includes(staffId)) return this;
    return new AffinityRulesConfig({
      ...this.state,
      anchors: [...this.state.anchors, staffId],
    });
  }

  removeAnchor(staffId: string): AffinityRulesConfig {
    if (!this.state.anchors.includes(staffId)) return this;
    return new AffinityRulesConfig({
      anchors: this.state.anchors.filter((id) => id !== staffId),
      rules: this.state.rules.filter((r) => r.staffIdA !== staffId),
    });
  }

  // --- パートナー操作（アンカーに対して斥力相手を追加・除去） ---

  addPartner(anchorStaffId: string, partnerStaffId: string): AffinityRulesConfig {
    if (anchorStaffId === partnerStaffId) return this;
    const rule = new AffinityRule({ staffIdA: anchorStaffId, staffIdB: partnerStaffId });
    if (this.state.rules.some((r) => r.samePair(rule))) return this;
    let anchors = this.state.anchors;
    if (!anchors.includes(anchorStaffId)) {
      anchors = [...anchors, anchorStaffId];
    }
    return new AffinityRulesConfig({
      anchors,
      rules: [...this.state.rules, rule],
    });
  }

  removePartner(anchorStaffId: string, partnerStaffId: string): AffinityRulesConfig {
    const target = new AffinityRule({ staffIdA: anchorStaffId, staffIdB: partnerStaffId });
    return new AffinityRulesConfig({
      ...this.state,
      rules: this.state.rules.filter((r) => !r.samePair(target)),
    });
  }

  // --- 既存API（ConstraintSet から呼ばれる） ---

  addRule(rule: AffinityRule | AffinityRuleState): AffinityRulesConfig {
    const added =
      rule instanceof AffinityRule ? rule : new AffinityRule(rule);
    if (this.state.rules.some((r) => r.samePair(added))) return this;
    let anchors = this.state.anchors;
    if (!anchors.includes(added.staffIdA)) {
      anchors = [...anchors, added.staffIdA];
    }
    return new AffinityRulesConfig({
      anchors,
      rules: [...this.state.rules, added],
    });
  }

  removeRule(staffIdA: string, staffIdB: string): AffinityRulesConfig {
    const target = new AffinityRule({ staffIdA, staffIdB });
    return new AffinityRulesConfig({
      ...this.state,
      rules: this.state.rules.filter((r) => !r.samePair(target)),
    });
  }

  removeStaff(staffId: string): AffinityRulesConfig {
    const hasRules = this.state.rules.some((r) => r.involves(staffId));
    const hasAnchor = this.state.anchors.includes(staffId);
    if (!hasRules && !hasAnchor) return this;
    return new AffinityRulesConfig({
      anchors: this.state.anchors.filter((id) => id !== staffId),
      rules: this.state.rules.filter((r) => !r.involves(staffId)),
    });
  }

  static fromPlain(state: unknown): AffinityRulesConfig {
    const s = state as AffinityRulesPlain;
    const rules = s.rules.map((r) => AffinityRule.fromPlain(r));
    let anchors = s.anchors ?? [];
    // 既存データ互換: anchors が無い場合、rules から導出
    if (anchors.length === 0 && rules.length > 0) {
      const seen = new Set<string>();
      for (const r of rules) {
        if (!seen.has(r.staffIdA)) {
          seen.add(r.staffIdA);
          anchors.push(r.staffIdA);
        }
      }
    }
    return new AffinityRulesConfig({ rules, anchors });
  }
}
