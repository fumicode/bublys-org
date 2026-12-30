import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";

/**
 * ★優先 — 制約ではなく自動シフトの戦略。
 * build() は空配列を返す（違反を出さない）。
 * ConstraintSet 経由で useStarPriority を引くために Config として持つ。
 */
export type StarPriorityState = { enabled: boolean };

export class StarPriorityConfig implements ConstraintConfig<StarPriorityState> {
  static readonly KEY = "useContributionPriority";
  readonly key = StarPriorityConfig.KEY;

  constructor(readonly state: StarPriorityState) {}

  build(_sources: ConstraintSources): ScheduleConstraint[] {
    return [];
  }

  withState(state: StarPriorityState): StarPriorityConfig {
    if (state.enabled === this.state.enabled) return this;
    return new StarPriorityConfig(state);
  }

  statePlain(): StarPriorityState {
    return this.state;
  }

  static fromPlain(state: unknown): StarPriorityConfig {
    const s = state as StarPriorityState;
    return new StarPriorityConfig({ enabled: s.enabled });
  }
}
