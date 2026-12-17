/**
 * DutyType — 勤務区分
 *
 * セルに入力される項目を統一的に表すドメインモデル。
 * 勤務帯（A勤務, B勤務）も休暇（週休, 年休）も不在勤務（研修, 出張）も
 * すべて DutyType の一種として扱う。
 *
 * 各項目は以下の属性を持つ:
 *   - 時間帯（開始・終了時刻）: 勤務帯で使う。休暇系は省略可
 *   - 在席性（present）: 職場にいるか → 実勤務人数への寄与
 *   - 集計寄与（tallyContributions）: どのカテゴリに、どれだけ寄与するか
 *
 * 勤務時間の詳細（workHours）は仮置き（ToBe 案の WorkHours）。持っているときは、
 * 開始・終了・休憩分（startMinute / endMinute / breakMinutes）をそこから決めて揃えておく。
 * 既存の読み手は今までどおり開始・終了・休憩分を読めばよい。
 *
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
import { workHoursFromPlain, type WorkHours, type WorkHoursPlain } from "./workHours/WorkHours.js";

/** 集計への寄与。1つの DutyType が複数のカテゴリに寄与できる */
export type TallyContribution = {
  /** 集計カテゴリ（"週休", "年休", "祝・代" 等） */
  category: string;
  /** 寄与量（1.0 = 全日, 0.5 = 半日） */
  weight: number;
  /** 「計」列に算入するか。省略時は true（月間休暇日数の比較対象になる） */
  countsTowardTotal?: boolean;
};

export type DutyTypeState = {
  id: string;
  name: string;
  /** セルに表示する短縮名（"A", "週", "AM年" 等） */
  shortName: string;
  /** 開始時刻（0:00 からの通算分） */
  startMinute?: number;
  /** 終了時刻（0:00 からの通算分） */
  endMinute?: number;
  /** 休憩時間（分）。省略＝0分 */
  breakMinutes?: number;
  /**
   * 勤務時間の詳細（全体と、休憩または勤務の時間帯）。仮置き。
   * 持っているときは startMinute / endMinute / breakMinutes をここから揃える。
   */
  workHours?: WorkHours;
  /** 職場にいるか。true なら実勤務人数に算入 */
  present: boolean;
  /** 集計への寄与。空配列なら集計対象外（通常勤務など） */
  tallyContributions: TallyContribution[];
  /** 入力用の別名（ローマ字読みなど） */
  aliases?: string[];
  /**
   * 入力キー。勤務表のセルでこれを打つと、この勤務区分が候補に挙がる（"<" で準夜、"<<" で準夜リーダー）。
   * 記号（"←" など）がキーボードで打てないときの打ち方で、別名と違って取り込み・貼り付けの
   * 解釈には使わない（打つときだけ）。
   * undefined＝まだ決めていない（保存済みデータ。既定の入力キーを補う）／ ""＝無しと決めた。
   */
  inputKey?: string;
  /**
   * @deprecated 構成ルールの配置（placements）に移行済み。
   * 旧データとの互換のため型定義は残すが、新規では使わない。
   */
  tags?: string[];
};

/** 保存形。workHours だけ plain にする */
export type DutyTypePlain = Omit<DutyTypeState, "workHours"> & {
  workHours?: WorkHoursPlain;
};

export class DutyType {
  constructor(readonly state: DutyTypeState) {}

  toPlain(): DutyTypePlain {
    const { workHours, ...rest } = this.state;
    return workHours ? { ...rest, workHours: workHours.toPlain() } : rest;
  }

  static fromPlain(plain: DutyTypePlain): DutyType {
    const { workHours, ...rest } = plain;
    return new DutyType(
      workHours ? { ...rest, workHours: workHoursFromPlain(workHours) } : rest,
    );
  }

  static of(
    id: string,
    name: string,
    shortName: string,
    opts: {
      start?: { hour: number; minute?: number };
      end?: { hour: number; minute?: number };
      breakMinutes?: number;
      /** 勤務時間の詳細。渡すと start / end / breakMinutes はここから決まる */
      workHours?: WorkHours;
      present: boolean;
      tallyContributions?: TallyContribution[];
      aliases?: string[];
      inputKey?: string;
      tags?: string[];
    },
  ): DutyType {
    const dt = new DutyType({
      id,
      name,
      shortName,
      startMinute:
        opts.start != null
          ? opts.start.hour * 60 + (opts.start.minute ?? 0)
          : undefined,
      endMinute:
        opts.end != null
          ? opts.end.hour * 60 + (opts.end.minute ?? 0)
          : undefined,
      breakMinutes: opts.breakMinutes,
      present: opts.present,
      tallyContributions: opts.tallyContributions ?? [],
      aliases: opts.aliases,
      inputKey: opts.inputKey,
      tags: opts.tags,
    });
    return opts.workHours ? dt.changeWorkHours(opts.workHours) : dt;
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  get shortName(): string {
    return this.state.shortName;
  }

  // ── 時間帯 ──

  get startMinute(): number | undefined {
    return this.state.startMinute;
  }

  get startHour(): number | undefined {
    return this.state.startMinute != null
      ? Math.floor(this.state.startMinute / 60)
      : undefined;
  }

  get startMinuteOfHour(): number | undefined {
    return this.state.startMinute != null
      ? this.state.startMinute % 60
      : undefined;
  }

  get endMinute(): number | undefined {
    return this.state.endMinute;
  }

  get endHour(): number | undefined {
    return this.state.endMinute != null
      ? Math.floor(this.state.endMinute / 60)
      : undefined;
  }

  get endMinuteOfHour(): number | undefined {
    return this.state.endMinute != null
      ? this.state.endMinute % 60
      : undefined;
  }

  /** 休憩時間（分）。未設定は 0 */
  get breakMinutes(): number {
    return this.state.breakMinutes ?? 0;
  }

  /** 勤務時間の詳細。持っていなければ undefined（開始・終了・休憩分だけの勤務区分） */
  get workHours(): WorkHours | undefined {
    return this.state.workHours;
  }

  /** 実働時間（分）。開始・終了が未設定なら undefined */
  get workingMinutes(): number | undefined {
    if (this.state.workHours) return this.state.workHours.workMinutes;
    if (this.state.startMinute == null || this.state.endMinute == null) return undefined;
    return this.state.endMinute - this.state.startMinute - this.breakMinutes;
  }

  /** "8:30" のような開始時刻表示。未設定なら undefined */
  get startTimeLabel(): string | undefined {
    return this.startHour != null && this.startMinuteOfHour != null
      ? `${this.startHour}:${String(this.startMinuteOfHour).padStart(2, "0")}`
      : undefined;
  }

  /** "16:45" のような終了時刻表示。未設定なら undefined */
  get endTimeLabel(): string | undefined {
    return this.endHour != null && this.endMinuteOfHour != null
      ? `${this.endHour}:${String(this.endMinuteOfHour).padStart(2, "0")}`
      : undefined;
  }

  /** "8:30〜16:45" のような時間帯表示 */
  get timeRangeLabel(): string | undefined {
    if (this.startTimeLabel == null) return undefined;
    return this.endTimeLabel != null
      ? `${this.startTimeLabel}〜${this.endTimeLabel}`
      : `${this.startTimeLabel}〜`;
  }

  // ── 在席性 ──

  get present(): boolean {
    return this.state.present;
  }

  // ── 集計 ──

  get tallyContributions(): readonly TallyContribution[] {
    return this.state.tallyContributions;
  }

  /** 1日分の勤務区分か（半日型＝寄与量が 1 未満のものを含む場合は false） */
  get isFullDay(): boolean {
    return this.state.tallyContributions.every((c) => c.weight >= 1.0);
  }

  /** 入力用の別名 */
  get aliases(): string[] {
    return this.state.aliases ?? [];
  }

  /** 入力キー（勤務表のセルで打つ綴り）。無ければ空文字 */
  get inputKey(): string {
    return this.state.inputKey ?? "";
  }

  /**
   * @deprecated 構成ルールの配置（placements）に移行済み。
   * 旧データとの互換のため残すが、新規では使わない。
   */
  get tags(): string[] {
    return this.state.tags ?? [];
  }

  /** @deprecated placements に移行済み */
  hasTag(tag: string): boolean {
    return this.tags.includes(tag);
  }

  // ── 更新 ──

  rename(name: string): DutyType {
    return new DutyType({ ...this.state, name });
  }

  changeShortName(shortName: string): DutyType {
    return new DutyType({ ...this.state, shortName });
  }

  /** 入力キーを変える。空文字は「無し」（既定の入力キーも補わない） */
  changeInputKey(inputKey: string): DutyType {
    return new DutyType({ ...this.state, inputKey: inputKey.trim() });
  }

  /**
   * 勤務時間の詳細を変える。開始・終了・休憩分もここから揃える。
   * undefined を渡すと詳細を外す（開始・終了・休憩分はそのまま残る）。
   */
  changeWorkHours(workHours: WorkHours | undefined): DutyType {
    if (!workHours) return new DutyType({ ...this.state, workHours: undefined });
    const breakMinutes = workHours.breaks.reduce((sum, b) => sum + b.minutes, 0);
    return new DutyType({
      ...this.state,
      workHours,
      startMinute: workHours.span.start,
      endMinute: workHours.span.end,
      breakMinutes: breakMinutes > 0 ? breakMinutes : undefined,
    });
  }

  // 開始・終了・休憩分を直接変えたら、詳細とは食い違うので詳細を外す（仮置きのあいだの約束）

  changeStart(start: { hour: number; minute?: number } | undefined): DutyType {
    return new DutyType({
      ...this.state,
      workHours: undefined,
      startMinute:
        start != null ? start.hour * 60 + (start.minute ?? 0) : undefined,
    });
  }

  changeEnd(end: { hour: number; minute?: number } | undefined): DutyType {
    return new DutyType({
      ...this.state,
      workHours: undefined,
      endMinute:
        end != null ? end.hour * 60 + (end.minute ?? 0) : undefined,
    });
  }

  changeBreakMinutes(breakMinutes: number | undefined): DutyType {
    return new DutyType({ ...this.state, workHours: undefined, breakMinutes });
  }

  changePresent(present: boolean): DutyType {
    return new DutyType({ ...this.state, present });
  }

  changeTallyContributions(tallyContributions: TallyContribution[]): DutyType {
    return new DutyType({ ...this.state, tallyContributions });
  }

  changeTags(tags: string[]): DutyType {
    return new DutyType({ ...this.state, tags: tags.length > 0 ? tags : undefined });
  }
}
