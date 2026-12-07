import { ShiftLeaderRule, type ShiftLeaderRuleState } from "./ShiftLeaderRule.js";
import { ShiftLeaderConstraint } from "./ShiftLeaderConstraint.js";
import { ShiftIntervalRule, type ShiftIntervalRuleState } from "./ShiftIntervalRule.js";
import { ShiftIntervalConstraint } from "./ShiftIntervalConstraint.js";
import { ShiftPairingRule, type ShiftPairingRuleState } from "./ShiftPairingRule.js";
import { ShiftPairingConstraint } from "./ShiftPairingConstraint.js";
import { ShiftCompositionRule, type ShiftCompositionRuleState } from "./ShiftCompositionRule.js";
import { ShiftCompositionConstraint } from "./ShiftCompositionConstraint.js";
import { MaxConsecutiveWorkdaysConstraint } from "./MaxConsecutiveWorkdaysConstraint.js";
import { MinMonthlyDayOffConstraint } from "./MinMonthlyDayOffConstraint.js";
import { MaxDayOffPerDayConstraint } from "./MaxDayOffPerDayConstraint.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";

/**
 * ConstraintSet — 勤務表が満たすべき制約をひとまとめにした集約（制約セット）
 *
 * 責任者ルール（早責/予責/夜責…定義＋候補者）と、連勤上限・月の最低休日数・1日の休み上限・
 * 希望チェック・可能勤務帯チェックの有無を1つで持つ。制約はスタッフの属性ではなく勤務表側の要件なので、
 * 専用の集約として切り出してある。
 *
 * 勤務帯セット（WorkShiftSet）と同じく**2通りの使われ方**をする:
 *   - グローバルのテンプレート（id = "global"）… ローカル世界線を持たない
 *   - 勤務表ごとの独自セット（id = scheduleId）… 勤務表作成時にグローバルをコピーして作り、
 *     親 Schedule の世界線に束ねて版管理する（担当者を足すと世界線にノードが増える）
 *
 * state は責任者ルールをインスタンスで保持する。シリアライズ用に入れ子まで plain な
 * {@link ConstraintSetPlain} を別途定義し、toPlain() / fromPlain() で橋渡しする。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
/** state：ルール（責任者・勤務間インターバル）はインスタンスで保持する */
export type ConstraintSetState = {
  /** "global"（テンプレート）か scheduleId（勤務表ごとの独自セット） */
  id: string;
  /** 責任者ルール。定義（key/label/shiftName/minCount）＋候補者(leaderStaffIds)を丸ごと持つ。 */
  leaderRules: ShiftLeaderRule[];
  /** 連勤上限（日数）。省略時 5。 */
  maxConsecutiveWorkdays?: number;
  /** シフト希望との食い違いを違反として見るか。省略時 true。 */
  checkShiftWish?: boolean;
  /** 可能勤務帯（その人が入れる勤務帯）の外に入れたら違反として見るか。省略時 true。 */
  checkAllowedShift?: boolean;
  /** 月の最低休日数。省略時 8。 */
  minMonthlyDayOff?: number;
  /** 1日に休んでよい人数の上限。省略時 8。 */
  maxDayOffPerDay?: number;
  /** 1日の休み上限を制約として見るか。省略時 true。 */
  checkMaxDayOffPerDay?: boolean;
  /**
   * 勤務間インターバルのルール（「遅番の翌日は早番・中番に入れない」など）。
   * 省略時は DEFAULT_SHIFT_INTERVAL_RULES（遅番明けの早番・中番を禁止）。
   */
  shiftIntervalRules?: ShiftIntervalRule[];
  /**
   * 必須シーケンスのルール（「準夜の翌日は深夜」など。休みも不可）。
   * 省略時は DEFAULT_SHIFT_PAIRING_RULES。
   */
  shiftPairingRules?: ShiftPairingRule[];
  /**
   * 勤務帯構成ルール（「準夜帯にリーダーが1人以上」等、カテゴリ×タグの内訳制約）。
   * 省略時は空（構成ルールなし）。
   */
  compositionRules?: ShiftCompositionRule[];
  /**
   * 前月の確定版から引き継いだ★を、自動シフトで休みを割り当てる順（優先度）に使うか。
   * 省略時 false。引き継ぎは勤務表を作るときに自動で起きるので、★まで黙って効かないよう
   * 既定はオフ。これが切り替えるのは優先度だけで、前月とのつなぎ（連勤・遅番明け）は
   * 引き継いでいる限り常に効く。
   *
   * ドメインでは useStarPriority と呼ぶが、キーは旧名のまま変えない（勤務表の世界線に載る
   * 保存形なので、名前を変えると同じ中身でもハッシュが変わり、元の世界へ戻れなくなる）。
   */
  useReportPriority?: boolean;
};

/** シリアライズ用：入れ子まで全部 plain */
export type ConstraintSetPlain = Omit<
  ConstraintSetState,
  "leaderRules" | "shiftIntervalRules" | "shiftPairingRules" | "compositionRules"
> & {
  leaderRules: ShiftLeaderRuleState[];
  shiftIntervalRules?: ShiftIntervalRuleState[];
  shiftPairingRules?: ShiftPairingRuleState[];
  compositionRules?: (ShiftCompositionRuleState | Record<string, unknown>)[];
  /**
   * 旧形式：参照レポート（紐づけた振り返りの ID）。読むときだけ受け付けて捨てる。
   * 前月の確定版は勤務表の店舗と年月から決まるので、紐づけを持たなくなった（#231）。
   */
  linkedReportId?: string;
  /** 旧形式：参照レポートを複数紐づけられた頃の配列。読むときだけ受け付けて捨てる */
  linkedReportIds?: string[];
};

/**
 * 旧形式のマイグレーション。
 *
 * 形式1: tallyCategory + requirements（最初期）
 * 形式2: roles + placements（現行モデル。totalMin は後から追加）
 * 形式3: groups + totalMin（開発中に一時的に使われた。コミット前に廃止）
 */
function migrateCompositionRule(
  r: ShiftCompositionRuleState | Record<string, unknown>
): ShiftCompositionRuleState {
  if ("roles" in r && "placements" in r) return r as ShiftCompositionRuleState;

  // 形式3: groups モデル → roles+placements に戻せないので空にする
  if ("groups" in r) {
    const g = r as { key: string; label?: string; totalMin?: number };
    return {
      key: g.key,
      label: g.label ?? g.key,
      totalMin: g.totalMin,
      roles: [],
      placements: [],
    };
  }

  // 形式1: tallyCategory + requirements
  const legacy = r as {
    key: string;
    label?: string;
    tallyCategory?: string;
    requirements?: { tag: string; minCount?: number }[];
  };
  return {
    key: legacy.key,
    label: legacy.label ?? legacy.tallyCategory ?? legacy.key,
    roles: (legacy.requirements ?? []).map((req) => ({
      role: req.tag,
      minCount: req.minCount,
    })),
    placements: [],
  };
}

/** 各制約設定の既定値。 */
export const DEFAULT_MAX_CONSECUTIVE_WORKDAYS = 5;
export const DEFAULT_MIN_MONTHLY_DAY_OFF = 8;
export const DEFAULT_MAX_DAY_OFF_PER_DAY = 8;

/**
 * 勤務間インターバルの既定ルール（病院版）。
 *
 * 深夜明けだけがインターバルルール:
 *   深夜系の翌日は準夜系か休みのみ（インターバルを空けるため）。
 *
 * 準夜→深夜はインターバルではなく「間を空けずにつなぐ必須シーケンス」なので
 * ここには含めない（ShiftIntervalRule は休みを常に許可するため表現できない）。
 */
export const DEFAULT_SHIFT_INTERVAL_RULES: ShiftIntervalRuleState[] = [
  {
    key: "d-night",
    fromShiftNames: ["深夜", "深夜リーダー", "深夜変則3", "深夜変則3リーダー"],
    allowedNextShiftNames: ["準夜", "準夜リーダー", "準夜変則3", "準夜変則3リーダー"],
    label: "深夜明け",
    minRestHours: 8,
  },
];

/**
 * 準夜→深夜の必須シーケンス（病院版）。
 * 準夜の翌日は対応する深夜でなければならない（休みも不可）。
 */
export const DEFAULT_SHIFT_PAIRING_RULES: ShiftPairingRuleState[] = [
  {
    key: "p-to-d",
    label: "準夜→深夜",
    pairs: [
      { from: "準夜", to: "深夜" },
      { from: "準夜リーダー", to: "深夜リーダー" },
      { from: "準夜変則3", to: "深夜変則3" },
      { from: "準夜変則3リーダー", to: "深夜変則3リーダー" },
    ],
  },
];

export class ConstraintSet {
  constructor(readonly state: ConstraintSetState) {}

  /** 既定値だけの制約セット（責任者ルールは無し）。
   *  インターバル・ペアリングは既定ルールをインスタンスで持つ（保存時に明示的に記録される）。 */
  static empty(id: string): ConstraintSet {
    return new ConstraintSet({
      id,
      leaderRules: [],
      shiftIntervalRules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r)),
      shiftPairingRules: DEFAULT_SHIFT_PAIRING_RULES.map((r) => new ShiftPairingRule(r)),
    });
  }

  /** リポジトリのキー。"global" か scheduleId。 */
  get id(): string {
    return this.state.id;
  }

  /**
   * id を差し替えた新しいセットを返す（ルールはそのまま）。
   * グローバルのテンプレート → 勤務表ごとの独自セット を作るのに使う。不変。
   */
  withId(newId: string): ConstraintSet {
    return new ConstraintSet({ ...this.state, id: newId });
  }

  /** 連勤上限（日数）。既定 5。 */
  get maxConsecutiveWorkdays(): number {
    return this.state.maxConsecutiveWorkdays ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS;
  }

  /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うか。既定 false。 */
  get useStarPriority(): boolean {
    return this.state.useReportPriority ?? false;
  }

  /** シフト希望との食い違いを違反として見るか。既定 true。 */
  get checkShiftWish(): boolean {
    return this.state.checkShiftWish ?? true;
  }

  /** 可能勤務帯の外に入れたら違反として見るか。既定 true。 */
  get checkAllowedShift(): boolean {
    return this.state.checkAllowedShift ?? true;
  }

  /** 月の最低休日数。既定 8。 */
  get minMonthlyDayOff(): number {
    return this.state.minMonthlyDayOff ?? DEFAULT_MIN_MONTHLY_DAY_OFF;
  }

  /** 1日に休んでよい人数の上限。既定 8。 */
  get maxDayOffPerDay(): number {
    return this.state.maxDayOffPerDay ?? DEFAULT_MAX_DAY_OFF_PER_DAY;
  }

  /** 1日の休み上限を制約として見るか。既定 true。 */
  get checkMaxDayOffPerDay(): boolean {
    return this.state.checkMaxDayOffPerDay ?? true;
  }

  /** 勤務間インターバルのルール。既定は DEFAULT_SHIFT_INTERVAL_RULES。 */
  get shiftIntervalRules(): ShiftIntervalRule[] {
    return (
      this.state.shiftIntervalRules ??
      DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r))
    );
  }

  /** ルールキーで勤務間インターバルのルールを取得（ルールバブルが URL のキーから引く）。 */
  shiftIntervalRule(key: string): ShiftIntervalRule | undefined {
    return this.shiftIntervalRules.find((r) => r.key === key);
  }

  /**
   * 勤務間インターバルのルールを「違反を出す制約」に変換して返す。
   * 勤務帯名 → 勤務帯ID集合の解決は勤務表側の事情なので shiftIdsOf で受ける。
   */
  intervalConstraints(
    shiftIdsOf: (shiftName: string) => string[],
    allShiftNameById?: Map<string, string>,
  ): ShiftIntervalConstraint[] {
    return this.shiftIntervalRules.map(
      (rule) => new ShiftIntervalConstraint(rule, shiftIdsOf, allShiftNameById)
    );
  }

  /** 必須シーケンスのルール。既定は DEFAULT_SHIFT_PAIRING_RULES。 */
  get shiftPairingRules(): ShiftPairingRule[] {
    return (
      this.state.shiftPairingRules ??
      DEFAULT_SHIFT_PAIRING_RULES.map((r) => new ShiftPairingRule(r))
    );
  }

  /** ルールキーで必須シーケンスのルールを取得。 */
  shiftPairingRule(key: string): ShiftPairingRule | undefined {
    return this.shiftPairingRules.find((r) => r.key === key);
  }

  /**
   * 必須シーケンスのルールを「違反を出す制約」に変換して返す。
   */
  pairingConstraints(
    shiftIdsOf: (shiftName: string) => string[]
  ): ShiftPairingConstraint[] {
    return this.shiftPairingRules.map(
      (rule) => new ShiftPairingConstraint(rule, shiftIdsOf)
    );
  }

  /** 勤務帯構成ルール。省略時は空。 */
  get compositionRules(): ShiftCompositionRule[] {
    return this.state.compositionRules ?? [];
  }

  /** キーで構成ルールを取得。 */
  compositionRule(key: string): ShiftCompositionRule | undefined {
    return this.compositionRules.find((r) => r.key === key);
  }

  /**
   * 構成ルールを「違反を出す制約」に変換して返す。
   * 配置（placements）はルール自身が持つので、dutyTypes の解決は不要。
   */
  compositionConstraints(): ShiftCompositionConstraint[] {
    return this.compositionRules.map(
      (rule) => new ShiftCompositionConstraint(rule)
    );
  }

  /** 構成ルールを更新して新しいセットを返す。key が一致するルールを差し替える。不変。 */
  updateCompositionRule(rule: ShiftCompositionRule): ConstraintSet {
    const rules = this.compositionRules.map((r) =>
      r.key === rule.key ? rule : r,
    );
    return new ConstraintSet({
      ...this.state,
      compositionRules: rules,
    });
  }

  // ========== 上限・スイッチの変更 ==========

  /** 連勤上限を変えた新しいセットを返す（1 以上に丸める）。変わらなければ自分自身。不変。 */
  withMaxConsecutiveWorkdays(days: number): ConstraintSet {
    return this.withNumber("maxConsecutiveWorkdays", days, this.maxConsecutiveWorkdays);
  }

  /** 月の最低休日数を変えた新しいセットを返す（1 以上に丸める）。不変。 */
  withMinMonthlyDayOff(days: number): ConstraintSet {
    return this.withNumber("minMonthlyDayOff", days, this.minMonthlyDayOff);
  }

  /** 1日に休んでよい人数の上限を変えた新しいセットを返す（1 以上に丸める）。不変。 */
  withMaxDayOffPerDay(count: number): ConstraintSet {
    return this.withNumber("maxDayOffPerDay", count, this.maxDayOffPerDay);
  }

  /** シフト希望との食い違いを違反として見るかを変えた新しいセットを返す。不変。 */
  withCheckShiftWish(check: boolean): ConstraintSet {
    if (check === this.checkShiftWish) return this;
    return new ConstraintSet({ ...this.state, checkShiftWish: check });
  }

  /** 可能勤務帯の外に入れたら違反として見るかを変えた新しいセットを返す。不変。 */
  withCheckAllowedShift(check: boolean): ConstraintSet {
    if (check === this.checkAllowedShift) return this;
    return new ConstraintSet({ ...this.state, checkAllowedShift: check });
  }

  /** 1日の休み上限を制約として見るかを変えた新しいセットを返す。不変。 */
  withCheckMaxDayOffPerDay(check: boolean): ConstraintSet {
    if (check === this.checkMaxDayOffPerDay) return this;
    return new ConstraintSet({ ...this.state, checkMaxDayOffPerDay: check });
  }

  /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うかを変えた新しいセットを返す。不変。 */
  withUseStarPriority(use: boolean): ConstraintSet {
    if (use === this.useStarPriority) return this;
    return new ConstraintSet({ ...this.state, useReportPriority: use });
  }

  private withNumber(
    field: "maxConsecutiveWorkdays" | "minMonthlyDayOff" | "maxDayOffPerDay",
    value: number,
    current: number
  ): ConstraintSet {
    const next = Math.max(1, Math.floor(value));
    if (next === current) return this;
    return new ConstraintSet({ ...this.state, [field]: next });
  }

  /**
   * この集約が持つ「モデル層で完結する制約」をすべて ScheduleConstraint として返す。
   * （責任者・連勤上限・勤務間インターバル・月最低休日・1日の休み上限。希望違反と
   *  可能勤務帯は、勤務表の外のデータ（希望・勤務スタッフ群）が要るので含まない——feature 側で足す。）
   * 必要人数は制約ではない（制約バーに出ない＝制約として明記していないので、違反にも数えない）。
   * 集計行の目標として見せ、自動シフトの「必要人数を埋める」が勤務表の必要人数を直接読む。
   * 担当勤務帯名 → 勤務帯ID群の解決は勤務表側の事情なので shiftIdsOf で受ける。
   */
  modelConstraints(
    shiftIdsOf: (shiftName: string) => string[],
    dutyTypes?: readonly import("./DutyType.js").DutyType[],
  ): ScheduleConstraint[] {
    const allShiftNameById = dutyTypes
      ? new Map(dutyTypes.filter((dt) => dt.present).map((dt) => [dt.id, dt.name]))
      : undefined;
    return [
      new MaxConsecutiveWorkdaysConstraint(this.maxConsecutiveWorkdays),
      ...this.leaderConstraints(shiftIdsOf),
      ...this.compositionConstraints(),
      ...this.intervalConstraints(shiftIdsOf, allShiftNameById),
      ...this.pairingConstraints(shiftIdsOf),
      new MinMonthlyDayOffConstraint(this.minMonthlyDayOff, dutyTypes),
      ...(this.checkMaxDayOffPerDay
        ? [new MaxDayOffPerDayConstraint(this.maxDayOffPerDay)]
        : []),
    ];
  }

  /** 責任者ルール（並び順のまま）。 */
  get leaderRules(): ShiftLeaderRule[] {
    return this.state.leaderRules;
  }

  /** ロールキーでルールを取得。 */
  leaderRule(key: string): ShiftLeaderRule | undefined {
    return this.state.leaderRules.find((r) => r.key === key);
  }

  /**
   * 責任者ルールを「違反を出す制約（ShiftLeaderConstraint）」に変換して返す。
   * 担当勤務帯名 → 勤務帯ID集合の解決は勤務表側の事情なので shiftIdsOf で受ける。
   * grid はこれを他の制約と一緒に checkConstraints に渡し、未充足日を違反として表に出す。
   */
  leaderConstraints(shiftIdsOf: (shiftName: string) => string[]): ShiftLeaderConstraint[] {
    return this.leaderRules.map(
      (rule) => new ShiftLeaderConstraint(rule, shiftIdsOf(rule.shiftName))
    );
  }

  /** そのルールの候補者に staffId を加える（重複は無視）。新インスタンスを返す。 */
  addLeader(ruleKey: string, staffId: string): ConstraintSet {
    return this.mapRule(ruleKey, (r) => r.withLeader(staffId));
  }

  /** そのルールの候補者から staffId を外す。新インスタンスを返す。 */
  removeLeader(ruleKey: string, staffId: string): ConstraintSet {
    return this.mapRule(ruleKey, (r) => r.withoutLeader(staffId));
  }

  /**
   * その人を**すべての**責任者ルールの候補者から外す。変わらなければ自分自身を返す。不変。
   *
   * その人がこの勤務表で働かなくなったときに使う。候補者に残したままだと、
   * 表に居ない人を数えるルールができあがり、どう埋めても満たせない日が出る
   * （画面には ✕ だけが出て、理由がどこにも書かれていない状態になる）。
   */
  removeStaff(staffId: string): ConstraintSet {
    if (!this.state.leaderRules.some((r) => r.leaderStaffIds.includes(staffId))) {
      return this;
    }
    return new ConstraintSet({
      ...this.state,
      leaderRules: this.state.leaderRules.map((r) => r.withoutLeader(staffId)),
    });
  }

  /** 責任者ルールを新規追加する（同じ key が既にあれば無視）。新インスタンスを返す。 */
  addRule(rule: ShiftLeaderRule | ShiftLeaderRuleState): ConstraintSet {
    const added = rule instanceof ShiftLeaderRule ? rule : new ShiftLeaderRule(rule);
    if (this.state.leaderRules.some((r) => r.key === added.key)) return this;
    return new ConstraintSet({
      ...this.state,
      leaderRules: [...this.state.leaderRules, added],
    });
  }

  /** 責任者ルールを丸ごと削除する。新インスタンスを返す。 */
  removeRule(ruleKey: string): ConstraintSet {
    return new ConstraintSet({
      ...this.state,
      leaderRules: this.state.leaderRules.filter((r) => r.key !== ruleKey),
    });
  }

  /** ルールの担当勤務帯（名前＝入るべき時間帯）を変える。新インスタンスを返す。 */
  setRuleShift(ruleKey: string, shiftName: string): ConstraintSet {
    return this.mapRule(ruleKey, (r) => r.withShiftName(shiftName));
  }

  /** ルールの表示ラベルを変える。新インスタンスを返す。 */
  setRuleLabel(ruleKey: string, label: string): ConstraintSet {
    return this.mapRule(ruleKey, (r) => r.withLabel(label));
  }

  /** ルールの最低必要人数を変える（1 以上に丸める）。新インスタンスを返す。 */
  setRuleMinCount(ruleKey: string, minCount: number): ConstraintSet {
    return this.mapRule(ruleKey, (r) => r.withMinCount(minCount));
  }

  // ========== 勤務間インターバルルールの変更 ==========

  /** 勤務間インターバルルールを追加する（同じ key が既にあれば無視）。不変。 */
  addIntervalRule(rule: ShiftIntervalRule | ShiftIntervalRuleState): ConstraintSet {
    const added = rule instanceof ShiftIntervalRule ? rule : new ShiftIntervalRule(rule);
    if (this.shiftIntervalRules.some((r) => r.key === added.key)) return this;
    return new ConstraintSet({
      ...this.state,
      shiftIntervalRules: [...this.shiftIntervalRules, added],
    });
  }

  /** 勤務間インターバルルールを削除する。不変。 */
  removeIntervalRule(ruleKey: string): ConstraintSet {
    return new ConstraintSet({
      ...this.state,
      shiftIntervalRules: this.shiftIntervalRules.filter((r) => r.key !== ruleKey),
    });
  }

  /** 勤務間インターバルルールを丸ごと差し替える。不変。 */
  updateIntervalRule(ruleKey: string, updated: ShiftIntervalRule): ConstraintSet {
    const rules = this.shiftIntervalRules;
    if (!rules.some((r) => r.key === ruleKey)) return this;
    return new ConstraintSet({
      ...this.state,
      shiftIntervalRules: rules.map((r) => (r.key === ruleKey ? updated : r)),
    });
  }

  // ========== 必須シーケンスルールの変更 ==========

  /** 必須シーケンスルールを追加する（同じ key が既にあれば無視）。不変。 */
  addPairingRule(rule: ShiftPairingRule | ShiftPairingRuleState): ConstraintSet {
    const added = rule instanceof ShiftPairingRule ? rule : new ShiftPairingRule(rule);
    if (this.shiftPairingRules.some((r) => r.key === added.key)) return this;
    return new ConstraintSet({
      ...this.state,
      shiftPairingRules: [...this.shiftPairingRules, added],
    });
  }

  /** 必須シーケンスルールを削除する。不変。 */
  removePairingRule(ruleKey: string): ConstraintSet {
    return new ConstraintSet({
      ...this.state,
      shiftPairingRules: this.shiftPairingRules.filter((r) => r.key !== ruleKey),
    });
  }

  /** 必須シーケンスルールを丸ごと差し替える。不変。 */
  updatePairingRule(ruleKey: string, updated: ShiftPairingRule): ConstraintSet {
    const rules = this.shiftPairingRules;
    if (!rules.some((r) => r.key === ruleKey)) return this;
    return new ConstraintSet({
      ...this.state,
      shiftPairingRules: rules.map((r) => (r.key === ruleKey ? updated : r)),
    });
  }

  private mapRule(
    ruleKey: string,
    fn: (r: ShiftLeaderRule) => ShiftLeaderRule
  ): ConstraintSet {
    return new ConstraintSet({
      ...this.state,
      leaderRules: this.state.leaderRules.map((r) => (r.key === ruleKey ? fn(r) : r)),
    });
  }

  // ========== シリアライズ ==========

  toPlain(): ConstraintSetPlain {
    return {
      ...this.state,
      leaderRules: this.state.leaderRules.map((r) => r.state),
      shiftIntervalRules: this.state.shiftIntervalRules?.map((r) => r.state),
      shiftPairingRules: this.state.shiftPairingRules?.map((r) => r.state),
      compositionRules: this.state.compositionRules?.map((r) => r.state),
    };
  }

  static fromPlain(plain: ConstraintSetPlain): ConstraintSet {
    // 旧形式の紐づけは捨てる（世界線の過去のノードには残っている）
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { linkedReportId, linkedReportIds, ...rest } = plain;
    return new ConstraintSet({
      ...rest,
      leaderRules: plain.leaderRules.map((r) => new ShiftLeaderRule(r)),
      shiftIntervalRules: plain.shiftIntervalRules?.map(
        (r) => new ShiftIntervalRule(r)
      ),
      shiftPairingRules: plain.shiftPairingRules?.map(
        (r) => new ShiftPairingRule(r)
      ),
      compositionRules: plain.compositionRules?.map(
        (r) => new ShiftCompositionRule(migrateCompositionRule(r))
      ),
    });
  }
}
