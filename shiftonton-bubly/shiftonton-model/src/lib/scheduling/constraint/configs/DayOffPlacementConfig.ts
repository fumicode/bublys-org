import type { ConstraintConfig, ConstraintSources } from "../ConstraintConfig.js";
import type { ScheduleConstraint } from "../ScheduleConstraint.js";
import { DayOffPlacementConstraint } from "../DayOffPlacementConstraint.js";
import { DayOffStyle, type DayOffStylePlain } from "../../../staff/DayOffStyle.js";

/** staffId ごとの休みの形オーバーライド */
export type DayOffStyleOverride = {
  staffId: string;
  style: DayOffStylePlain;
};

export type DayOffPlacementState = {
  enabled: boolean;
  /** 全体の休みの形のデフォルト。省略時は分散型。 */
  defaultStyle?: DayOffStyle;
  /** 個人ごとの休みの形オーバーライド。 */
  overrides?: DayOffStyleOverride[];
};

type DayOffPlacementStatePlain = {
  enabled: boolean;
  defaultStyle?: DayOffStylePlain;
  overrides?: DayOffStyleOverride[];
};

export class DayOffPlacementConfig
  implements ConstraintConfig<DayOffPlacementState>
{
  static readonly KEY = "dayOffPlacement";
  readonly key = DayOffPlacementConfig.KEY;

  constructor(readonly state: DayOffPlacementState) {}

  build(sources: ConstraintSources): ScheduleConstraint[] {
    if (!this.state.enabled) return [];
    const baseDayOffStyleOf = sources.dayOffStyleOf;
    const dayOffStyleOf = (staffId: string): DayOffStyle => {
      const override = this.overrideOf(staffId);
      if (override) return override;
      if (baseDayOffStyleOf) return baseDayOffStyleOf(staffId);
      return this.defaultDayOffStyle;
    };
    return [new DayOffPlacementConstraint(dayOffStyleOf)];
  }

  // ========== ゲッター ==========

  /** 全体の休みの形のデフォルト。既定は分散型。 */
  get defaultDayOffStyle(): DayOffStyle {
    return this.state.defaultStyle ?? DayOffStyle.DEFAULT;
  }

  /** 個人ごとのオーバーライド一覧。 */
  get overrides(): DayOffStyleOverride[] {
    return this.state.overrides ?? [];
  }

  /** staffId の休みの形オーバーライドを取得（無ければ undefined）。 */
  overrideOf(staffId: string): DayOffStyle | undefined {
    const entry = this.overrides.find((o) => o.staffId === staffId);
    return entry ? DayOffStyle.fromPlain(entry.style) : undefined;
  }

  /**
   * この勤務表でのその人の休みの形を解決する。
   * 優先順: overrides[staffId] → defaultDayOffStyle
   */
  dayOffStyleOf(staffId: string): DayOffStyle {
    return this.overrideOf(staffId) ?? this.defaultDayOffStyle;
  }

  // ========== ミューテーション ==========

  withEnabled(enabled: boolean): DayOffPlacementConfig {
    if (enabled === this.state.enabled) return this;
    return new DayOffPlacementConfig({ ...this.state, enabled });
  }

  withState(state: DayOffPlacementState): DayOffPlacementConfig {
    return new DayOffPlacementConfig(state);
  }

  withDefaultDayOffStyle(style: DayOffStyle): DayOffPlacementConfig {
    if (style.equals(this.defaultDayOffStyle)) return this;
    return new DayOffPlacementConfig({ ...this.state, defaultStyle: style });
  }

  /** staffId の休みの形を上書きする。undefined で上書きを解除。不変。 */
  withOverride(staffId: string, style: DayOffStyle | undefined): DayOffPlacementConfig {
    const existing = this.overrides;
    if (style === undefined) {
      if (!existing.some((o) => o.staffId === staffId)) return this;
      return new DayOffPlacementConfig({
        ...this.state,
        overrides: existing.filter((o) => o.staffId !== staffId),
      });
    }
    const entry: DayOffStyleOverride = { staffId, style: style.toPlain() };
    const found = existing.some((o) => o.staffId === staffId);
    const overrides = found
      ? existing.map((o) => (o.staffId === staffId ? entry : o))
      : [...existing, entry];
    return new DayOffPlacementConfig({ ...this.state, overrides });
  }

  // ========== シリアライズ ==========

  statePlain(): DayOffPlacementStatePlain {
    return {
      enabled: this.state.enabled,
      defaultStyle: this.state.defaultStyle?.toPlain(),
      overrides:
        this.state.overrides && this.state.overrides.length > 0
          ? this.state.overrides
          : undefined,
    };
  }

  static fromPlain(state: unknown): DayOffPlacementConfig {
    const s = state as DayOffPlacementStatePlain;
    return new DayOffPlacementConfig({
      enabled: s.enabled ?? true,
      defaultStyle: s.defaultStyle
        ? DayOffStyle.fromPlain(s.defaultStyle)
        : undefined,
      overrides: s.overrides,
    });
  }
}
