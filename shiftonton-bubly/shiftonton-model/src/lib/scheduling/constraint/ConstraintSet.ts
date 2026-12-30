import { ShiftLeaderRule, type ShiftLeaderRuleState, type ShiftLeaderRulePlain } from "./ShiftLeaderRule.js";
import { ShiftIntervalRule, normalizeIntervalRuleState, type ShiftIntervalRuleState } from "./ShiftIntervalRule.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type {
  ConstraintConfig,
  ConstraintConfigDeserializer,
  ConstraintConfigPlain,
} from "./ConstraintConfig.js";
import {
  MaxConsecutiveWorkdaysConfig,
} from "./configs/MaxConsecutiveWorkdaysConfig.js";
import { MinMonthlyDayOffConfig } from "./configs/MinMonthlyDayOffConfig.js";
import { MaxDayOffPerDayConfig } from "./configs/MaxDayOffPerDayConfig.js";
import { ShiftWishConfig } from "./configs/ShiftWishConfig.js";
import { AllowedShiftConfig } from "./configs/AllowedShiftConfig.js";
import { StarPriorityConfig } from "./configs/StarPriorityConfig.js";
import { LeaderRulesConfig } from "./configs/LeaderRulesConfig.js";
import { ShiftIntervalConfig } from "./configs/ShiftIntervalConfig.js";
import { AffinityRule, type AffinityRuleState } from "./AffinityRule.js";
import { AffinityRulesConfig } from "./configs/AffinityRulesConfig.js";
import { DayOffPlacementConfig, type DayOffStyleOverride } from "./configs/DayOffPlacementConfig.js";
import { ShiftCompositionConfig } from "./configs/ShiftCompositionConfig.js";
import { ShiftPairingConfig } from "./configs/ShiftPairingConfig.js";
import { allConfigDeserializer } from "./configs/constraintVocabulary.js";
import { DayOffStyle } from "../../staff/DayOffStyle.js";

// ConstraintSources は ConstraintConfig.ts に移動。後方互換のため re-export する。
export type { ConstraintSources } from "./ConstraintConfig.js";

/**
 * ConstraintSet — 勤務表が満たすべき制約をひとまとめにした集約（制約セット）
 *
 * 内部は ConstraintConfig の Map（レジストリ）。各 Config が自分の state と
 * build（state → ScheduleConstraint[]）を知っているので、ConstraintSet は
 * 「全 Config に build を頼む」だけで済む。
 *
 * 新しい制約を足すとき ConstraintSet.ts は触らない:
 *   1. ScheduleConstraint（check ロジック）を作る
 *   2. ConstraintConfig（レシピ: state + build）を作る
 *   3. Format のテンプレートに足す
 *
 * 勤務帯セット（WorkShiftSet）と同じく**2通りの使われ方**をする:
 *   - グローバルのテンプレート（id = "global"）… ローカル世界線を持たない
 *   - 勤務表ごとの独自セット（id = scheduleId）… 勤務表作成時にグローバルをコピーして作り、
 *     親 Schedule の世界線に束ねて版管理する（担当者を足すと世界線にノードが増える）
 *
 * 不変。更新メソッドは新しいインスタンスを返す。
 */

export type ConstraintSetState = {
  id: string;
  configs: ReadonlyMap<string, ConstraintConfig>;
};

/** 各制約設定の既定値。 */
export const DEFAULT_MAX_CONSECUTIVE_WORKDAYS = 5;
export const DEFAULT_MIN_MONTHLY_DAY_OFF = 8;
export const DEFAULT_MAX_DAY_OFF_PER_DAY = 8;

/**
 * 勤務間インターバルの既定ルール。
 * 遅番のあと家に帰って8時間あけると翌日の早番・中番には間に合わない、という法律の要請を
 * 「禁止する勤務帯の組」として表したもの（詳しくは ShiftIntervalRule のコメント）。
 */
export const DEFAULT_SHIFT_INTERVAL_RULES: ShiftIntervalRuleState[] = [
  {
    key: "late",
    fromShiftNames: ["遅番"],
    forbiddenNextShiftNames: ["早番", "中番"],
    minRestHours: 8,
  },
];

// ========== v1 保存形（後方互換の読み込み用） ==========

/** v1 シリアライズ形式（旧形式）。fromPlain で読み込んで v2 に変換する */
type ConstraintSetPlainV1 = {
  id: string;
  leaderRules: ShiftLeaderRulePlain[];
  maxConsecutiveWorkdays?: number;
  checkShiftWish?: boolean;
  checkAllowedShift?: boolean;
  minMonthlyDayOff?: number;
  maxDayOffPerDay?: number;
  shiftIntervalRules?: ShiftIntervalRuleState[];
  useContributionPriority?: boolean;
  linkedReportId?: string;
  linkedReportIds?: string[];
};

// ========== v2 保存形（レジストリ形式） ==========

export type ConstraintSetPlain = {
  version: 2;
  id: string;
  configs: ConstraintConfigPlain[];
};

/** v1 or v2 の判別 */
function isV2(plain: unknown): plain is ConstraintSetPlain {
  return (
    typeof plain === "object" &&
    plain !== null &&
    "version" in plain &&
    (plain as { version: unknown }).version === 2
  );
}

export class ConstraintSet {
  constructor(readonly state: ConstraintSetState) {}

  /**
   * 既定値だけの制約セット。
   * deserializer を渡すと、その形態が持つ config だけを含む（constraintVocabularyOf）。
   * 省略すると全 config 入り（テスト・フォールバック用）。
   */
  static empty(id: string, deserializer?: ConstraintConfigDeserializer): ConstraintSet {
    const all: [string, ConstraintConfig][] = [
      [MaxConsecutiveWorkdaysConfig.KEY, new MaxConsecutiveWorkdaysConfig({ days: DEFAULT_MAX_CONSECUTIVE_WORKDAYS })],
      [MinMonthlyDayOffConfig.KEY, new MinMonthlyDayOffConfig({ days: DEFAULT_MIN_MONTHLY_DAY_OFF })],
      [MaxDayOffPerDayConfig.KEY, new MaxDayOffPerDayConfig({ count: DEFAULT_MAX_DAY_OFF_PER_DAY })],
      [ShiftWishConfig.KEY, new ShiftWishConfig({ enabled: true })],
      [AllowedShiftConfig.KEY, new AllowedShiftConfig({ enabled: true })],
      [StarPriorityConfig.KEY, new StarPriorityConfig({ enabled: false })],
      [LeaderRulesConfig.KEY, new LeaderRulesConfig({ rules: [] })],
      [ShiftIntervalConfig.KEY, new ShiftIntervalConfig({
        rules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r)),
      })],
      [AffinityRulesConfig.KEY, new AffinityRulesConfig({ rules: [], anchors: [] })],
      [DayOffPlacementConfig.KEY, new DayOffPlacementConfig({ enabled: true })],
      [ShiftCompositionConfig.KEY, new ShiftCompositionConfig({ rules: [] })],
      [ShiftPairingConfig.KEY, new ShiftPairingConfig({ rules: [] })],
    ];
    const entries = deserializer
      ? all.filter(([key, config]) => deserializer(key, config.statePlain()) !== undefined)
      : all;
    return new ConstraintSet({ id, configs: new Map(entries) });
  }

  /** リポジトリのキー。"global" か scheduleId。 */
  get id(): string {
    return this.state.id;
  }

  /**
   * id を差し替えた新しいセットを返す（Config はそのまま）。
   * グローバルのテンプレート → 勤務表ごとの独自セット を作るのに使う。不変。
   */
  withId(newId: string): ConstraintSet {
    return new ConstraintSet({ ...this.state, id: newId });
  }

  // ========== Config アクセス ==========

  /** キーで Config を取得 */
  getConfig<C extends ConstraintConfig>(key: string): C | undefined {
    return this.state.configs.get(key) as C | undefined;
  }

  /** Config を差し替えた新しいセットを返す */
  private withConfig(config: ConstraintConfig): ConstraintSet {
    const configs = new Map(this.state.configs);
    configs.set(config.key, config);
    return new ConstraintSet({ ...this.state, configs });
  }

  /**
   * キーを指定して Config を更新する汎用メソッド。
   * Config が見つからなければ自分自身を返す。
   */
  updateConfig<C extends ConstraintConfig>(
    key: string,
    fn: (config: C) => C,
  ): ConstraintSet {
    const config = this.getConfig<C>(key);
    if (!config) return this;
    const updated = fn(config);
    if (updated === config) return this;
    return this.withConfig(updated);
  }

  // ========== 互換ゲッター（消費者 API） ==========

  /** 連勤上限（日数）。既定 5。 */
  get maxConsecutiveWorkdays(): number {
    return (
      this.getConfig<MaxConsecutiveWorkdaysConfig>(MaxConsecutiveWorkdaysConfig.KEY)
        ?.state.days ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS
    );
  }

  /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うか。既定 false。 */
  get useStarPriority(): boolean {
    return (
      this.getConfig<StarPriorityConfig>(StarPriorityConfig.KEY)?.state
        .enabled ?? false
    );
  }

  /** シフト希望との食い違いを違反として見るか。既定 true。 */
  get checkShiftWish(): boolean {
    return (
      this.getConfig<ShiftWishConfig>(ShiftWishConfig.KEY)?.state.enabled ??
      true
    );
  }

  /** 休みの形（分散型／連休型）を違反として見るか。既定 true。 */
  get checkDayOffPlacement(): boolean {
    return (
      this.getConfig<DayOffPlacementConfig>(DayOffPlacementConfig.KEY)?.state
        .enabled ?? false
    );
  }

  /** 全体の休みの形のデフォルト。既定は分散型。 */
  get defaultDayOffStyle(): DayOffStyle {
    const config = this.getConfig<DayOffPlacementConfig>(DayOffPlacementConfig.KEY);
    return config?.defaultDayOffStyle ?? DayOffStyle.DEFAULT;
  }

  /** staffId の休みの形オーバーライドを取得（無ければ undefined）。 */
  dayOffStyleOverrideOf(staffId: string): DayOffStyle | undefined {
    return this.getConfig<DayOffPlacementConfig>(DayOffPlacementConfig.KEY)
      ?.overrideOf(staffId);
  }

  /** 個人ごとの休みの形オーバーライド一覧。 */
  get dayOffStyleOverrides(): DayOffStyleOverride[] {
    return this.getConfig<DayOffPlacementConfig>(DayOffPlacementConfig.KEY)
      ?.overrides ?? [];
  }

  /**
   * この勤務表でのその人の休みの形を解決する。
   * 優先順: overrides[staffId] → defaultDayOffStyle
   */
  dayOffStyleOf(staffId: string): DayOffStyle {
    const config = this.getConfig<DayOffPlacementConfig>(DayOffPlacementConfig.KEY);
    return config?.dayOffStyleOf(staffId) ?? DayOffStyle.DEFAULT;
  }

  /** 可能勤務帯の外に入れたら違反として見るか。既定 true。 */
  get checkAllowedShift(): boolean {
    return (
      this.getConfig<AllowedShiftConfig>(AllowedShiftConfig.KEY)?.state
        .enabled ?? true
    );
  }

  /** 月の最低休日数。既定 8。 */
  get minMonthlyDayOff(): number {
    return (
      this.getConfig<MinMonthlyDayOffConfig>(MinMonthlyDayOffConfig.KEY)?.state
        .days ?? DEFAULT_MIN_MONTHLY_DAY_OFF
    );
  }

  /** 1日に休んでよい人数の上限。既定 8。 */
  get maxDayOffPerDay(): number {
    return (
      this.getConfig<MaxDayOffPerDayConfig>(MaxDayOffPerDayConfig.KEY)?.state
        .count ?? DEFAULT_MAX_DAY_OFF_PER_DAY
    );
  }

  /** 勤務間インターバルのルール。config が無ければ空（deserializer が除外した形態）。 */
  get shiftIntervalRules(): ShiftIntervalRule[] {
    return this.getConfig<ShiftIntervalConfig>(ShiftIntervalConfig.KEY)?.rules ?? [];
  }

  /** ルールキーで勤務間インターバルのルールを取得。 */
  shiftIntervalRule(key: string): ShiftIntervalRule | undefined {
    return this.getConfig<ShiftIntervalConfig>(ShiftIntervalConfig.KEY)?.rule(
      key,
    );
  }

  /** 責任者ルール（並び順のまま）。 */
  get leaderRules(): ShiftLeaderRule[] {
    return (
      this.getConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY)?.rules ?? []
    );
  }

  /** ロールキーでルールを取得。 */
  leaderRule(key: string): ShiftLeaderRule | undefined {
    return this.getConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY)?.rule(key);
  }

  /** 相性ルール（斥力ペア）。 */
  get affinityRules(): readonly AffinityRule[] {
    return (
      this.getConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY)?.state
        .rules ?? []
    );
  }

  /** 相性ルールを追加。同じペアが既にあれば何もしない。 */
  addAffinityRule(rule: AffinityRule | AffinityRuleState): ConstraintSet {
    return this.updateConfig<AffinityRulesConfig>(
      AffinityRulesConfig.KEY,
      (c) => c.addRule(rule),
    );
  }

  /** 指定ペアの相性ルールを削除。 */
  removeAffinityRule(staffIdA: string, staffIdB: string): ConstraintSet {
    return this.updateConfig<AffinityRulesConfig>(
      AffinityRulesConfig.KEY,
      (c) => c.removeRule(staffIdA, staffIdB),
    );
  }

  // ========== 制約の組み立て ==========

  /**
   * この集約が管理する**全制約**を ScheduleConstraint[] として返す。
   * 各 Config に build を頼み、結果を平坦にするだけ。
   * 消費者（赤線表示・候補計算・自動シフト）はこれだけを呼べばよい。
   */
  allConstraints(sources: import("./ConstraintConfig.js").ConstraintSources): ScheduleConstraint[] {
    return [...this.state.configs.values()].flatMap((c) => c.build(sources));
  }

  // ========== 互換ミューテーション（消費者 API） ==========

  /** 連勤上限を変えた新しいセットを返す。不変。 */
  withMaxConsecutiveWorkdays(days: number): ConstraintSet {
    return this.updateConfig<MaxConsecutiveWorkdaysConfig>(
      MaxConsecutiveWorkdaysConfig.KEY,
      (c) => c.withState({ days }),
    );
  }

  /** 月の最低休日数を変えた新しいセットを返す。不変。 */
  withMinMonthlyDayOff(days: number): ConstraintSet {
    return this.updateConfig<MinMonthlyDayOffConfig>(
      MinMonthlyDayOffConfig.KEY,
      (c) => c.withState({ days }),
    );
  }

  /** 1日に休んでよい人数の上限を変えた新しいセットを返す。不変。 */
  withMaxDayOffPerDay(count: number): ConstraintSet {
    return this.updateConfig<MaxDayOffPerDayConfig>(
      MaxDayOffPerDayConfig.KEY,
      (c) => c.withState({ count }),
    );
  }

  /** シフト希望との食い違いを違反として見るかを変える。不変。 */
  withCheckShiftWish(check: boolean): ConstraintSet {
    return this.updateConfig<ShiftWishConfig>(ShiftWishConfig.KEY, (c) =>
      c.withState({ enabled: check }),
    );
  }

  /** 休みの形（分散型／連休型）を違反として見るかを変える。不変。 */
  withCheckDayOffPlacement(check: boolean): ConstraintSet {
    return this.updateConfig<DayOffPlacementConfig>(
      DayOffPlacementConfig.KEY,
      (c) => c.withEnabled(check),
    );
  }

  /** 全体の休みの形のデフォルトを変えた新しいセットを返す。不変。 */
  withDefaultDayOffStyle(style: DayOffStyle): ConstraintSet {
    return this.updateConfig<DayOffPlacementConfig>(
      DayOffPlacementConfig.KEY,
      (c) => c.withDefaultDayOffStyle(style),
    );
  }

  /** staffId の休みの形を上書きする。undefined で上書きを解除。不変。 */
  withDayOffStyleOverride(staffId: string, style: DayOffStyle | undefined): ConstraintSet {
    return this.updateConfig<DayOffPlacementConfig>(
      DayOffPlacementConfig.KEY,
      (c) => c.withOverride(staffId, style),
    );
  }

  /** 可能勤務帯の外に入れたら違反として見るかを変える。不変。 */
  withCheckAllowedShift(check: boolean): ConstraintSet {
    return this.updateConfig<AllowedShiftConfig>(AllowedShiftConfig.KEY, (c) =>
      c.withState({ enabled: check }),
    );
  }

  /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うかを変える。不変。 */
  withUseStarPriority(use: boolean): ConstraintSet {
    return this.updateConfig<StarPriorityConfig>(StarPriorityConfig.KEY, (c) =>
      c.withState({ enabled: use }),
    );
  }

  // ========== 責任者ルール操作（LeaderRulesConfig に委譲） ==========

  /** そのルールの候補者に staffId を加える。新インスタンスを返す。 */
  addLeader(ruleKey: string, staffId: string): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.addLeader(ruleKey, staffId),
    );
  }

  /** そのルールの候補者から staffId を外す。新インスタンスを返す。 */
  removeLeader(ruleKey: string, staffId: string): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.removeLeader(ruleKey, staffId),
    );
  }

  /**
   * その人をすべての責任者ルール＋相性ルールから外す。変わらなければ自分自身を返す。不変。
   */
  removeStaff(staffId: string): ConstraintSet {
    let result: ConstraintSet = this.updateConfig<LeaderRulesConfig>(
      LeaderRulesConfig.KEY,
      (c) => c.removeStaff(staffId),
    );
    result = result.updateConfig<AffinityRulesConfig>(
      AffinityRulesConfig.KEY,
      (c) => c.removeStaff(staffId),
    );
    return result;
  }

  /** 責任者ルールを新規追加する（同じ key が既にあれば無視）。新インスタンスを返す。 */
  addRule(rule: ShiftLeaderRule | ShiftLeaderRuleState): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.addRule(rule),
    );
  }

  /** 責任者ルールを丸ごと削除する。新インスタンスを返す。 */
  removeRule(ruleKey: string): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.removeRule(ruleKey),
    );
  }

  /** ルールの担当勤務帯を変える。新インスタンスを返す。 */
  setRuleShift(ruleKey: string, shiftId: string): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.mapRule(ruleKey, (r) => r.withShiftId(shiftId)),
    );
  }

  /** ルールの表示ラベルを変える。新インスタンスを返す。 */
  setRuleLabel(ruleKey: string, label: string): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.mapRule(ruleKey, (r) => r.withLabel(label)),
    );
  }

  /** ルールの最低必要人数を変える。新インスタンスを返す。 */
  setRuleMinCount(ruleKey: string, minCount: number): ConstraintSet {
    return this.updateConfig<LeaderRulesConfig>(LeaderRulesConfig.KEY, (c) =>
      c.mapRule(ruleKey, (r) => r.withMinCount(minCount)),
    );
  }

  // ========== シリアライズ ==========

  toPlain(): ConstraintSetPlain {
    const configs: ConstraintConfigPlain[] = [];
    for (const config of this.state.configs.values()) {
      configs.push({ key: config.key, state: config.statePlain() });
    }
    return { version: 2, id: this.state.id, configs };
  }

  static fromPlain(
    plain: ConstraintSetPlain | ConstraintSetPlainV1,
    deserializer: ConstraintConfigDeserializer = allConfigDeserializer,
  ): ConstraintSet {
    if (isV2(plain)) {
      return ConstraintSet.fromPlainV2(plain, deserializer);
    }
    return ConstraintSet.fromPlainV1(plain);
  }

  private static fromPlainV2(
    plain: ConstraintSetPlain,
    deserializer: ConstraintConfigDeserializer,
  ): ConstraintSet {
    const configs = new Map<string, ConstraintConfig>();
    for (const entry of plain.configs) {
      const config = deserializer(entry.key, entry.state);
      if (config) configs.set(entry.key, config);
    }
    return new ConstraintSet({ id: plain.id, configs });
  }

  private static fromPlainV1(plain: ConstraintSetPlainV1): ConstraintSet {
    const configs = new Map<string, ConstraintConfig>();

    configs.set(
      MaxConsecutiveWorkdaysConfig.KEY,
      new MaxConsecutiveWorkdaysConfig({
        days: plain.maxConsecutiveWorkdays ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS,
      }),
    );
    configs.set(
      MinMonthlyDayOffConfig.KEY,
      new MinMonthlyDayOffConfig({
        days: plain.minMonthlyDayOff ?? DEFAULT_MIN_MONTHLY_DAY_OFF,
      }),
    );
    configs.set(
      MaxDayOffPerDayConfig.KEY,
      new MaxDayOffPerDayConfig({
        count: plain.maxDayOffPerDay ?? DEFAULT_MAX_DAY_OFF_PER_DAY,
      }),
    );
    configs.set(
      ShiftWishConfig.KEY,
      new ShiftWishConfig({ enabled: plain.checkShiftWish ?? true }),
    );
    configs.set(
      AllowedShiftConfig.KEY,
      new AllowedShiftConfig({ enabled: plain.checkAllowedShift ?? true }),
    );
    configs.set(
      StarPriorityConfig.KEY,
      new StarPriorityConfig({ enabled: plain.useContributionPriority ?? false }),
    );
    configs.set(
      LeaderRulesConfig.KEY,
      new LeaderRulesConfig({
        rules: plain.leaderRules.map((r) => ShiftLeaderRule.fromPlain(r)),
      }),
    );
    configs.set(
      ShiftIntervalConfig.KEY,
      new ShiftIntervalConfig({
        rules: (plain.shiftIntervalRules ?? DEFAULT_SHIFT_INTERVAL_RULES).map(
          (r) => new ShiftIntervalRule(normalizeIntervalRuleState(r as never)),
        ),
      }),
    );

    return new ConstraintSet({ id: plain.id, configs });
  }
}
