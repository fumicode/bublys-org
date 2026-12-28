import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { ShiftWishConstraint } from "../ShiftWishConstraint.js";

export type ShiftWishState = { enabled: boolean };

export class ShiftWishConfig implements ConstraintConfig<ShiftWishState> {
  static readonly KEY = "checkShiftWish";
  readonly key = ShiftWishConfig.KEY;

  constructor(readonly state: ShiftWishState) {}

  build(sources: ConstraintSources): ScheduleConstraint[] {
    if (!this.state.enabled || !sources.wishByStaff) return [];
    return [
      new ShiftWishConstraint({
        wishByStaff: sources.wishByStaff,
        shiftNameById: sources.shiftNameById,
        vocabulary: sources.vocabulary,
      }),
    ];
  }

  withState(state: ShiftWishState): ShiftWishConfig {
    if (state.enabled === this.state.enabled) return this;
    return new ShiftWishConfig(state);
  }

  statePlain(): ShiftWishState {
    return this.state;
  }

  static fromPlain(state: unknown): ShiftWishConfig {
    const s = state as ShiftWishState;
    return new ShiftWishConfig({ enabled: s.enabled });
  }
}
