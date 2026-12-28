/**
 * AttendanceKind — 勤怠区分（勤務帯・休日・休暇を統一的に表す）
 *
 * DutyType の後継。`present: boolean` の代わりに `category` で分類する。
 *
 *   - work   : 勤務（職場にいる）。実勤務人数に算入。自動シフトが配置できる
 *   - dayOff : 休日（制度）。週休・祝日・振替。自動シフトが配置できる。残日数管理不要
 *   - leave  : 休暇（権利）。年休・代休・特休。自動シフトは配置しない（人が申請する）
 *
 * 不変。更新メソッドは新しいインスタンスを返す。
 */

export type AttendanceCategory = "work" | "dayOff" | "leave";

export type TallyContribution = {
  category: string;
  weight: number;
  countsTowardTotal?: boolean;
};

import { WorkShift } from "./WorkShift.js";

export type AttendanceKindState = {
  id: string;
  name: string;
  shortName: string;
  category: AttendanceCategory;
  startMinute?: number;
  endMinute?: number;
  tallyContributions: TallyContribution[];
  aliases?: string[];
};

export class AttendanceKind {
  constructor(readonly state: AttendanceKindState) {}

  static of(
    id: string,
    name: string,
    shortName: string,
    opts: {
      category: AttendanceCategory;
      start?: { hour: number; minute?: number };
      end?: { hour: number; minute?: number };
      tallyContributions?: TallyContribution[];
      aliases?: string[];
    },
  ): AttendanceKind {
    return new AttendanceKind({
      id,
      name,
      shortName,
      category: opts.category,
      startMinute:
        opts.start != null
          ? opts.start.hour * 60 + (opts.start.minute ?? 0)
          : undefined,
      endMinute:
        opts.end != null
          ? opts.end.hour * 60 + (opts.end.minute ?? 0)
          : undefined,
      tallyContributions: opts.tallyContributions ?? [],
      aliases: opts.aliases,
    });
  }

  /**
   * 勤務帯（古い形）を勤務の区分として読む。id・名前・開始時刻・別名はそのまま。
   * 略号を持たない勤務帯は略号を空のままにする（空＝開始時刻の「時」で表示する）。
   */
  static fromWorkShift(shift: WorkShift): AttendanceKind {
    return new AttendanceKind({
      id: shift.id,
      name: shift.name,
      shortName: shift.shortName ?? "",
      category: "work",
      startMinute: shift.startMinute,
      tallyContributions: [],
      aliases: shift.state.aliases,
    });
  }

  /**
   * 勤務の区分を勤務帯として見せる（勤務帯を受け取る側がまだ多いあいだの橋）。
   * 開始時刻の無い区分は 0:00 始まりとして並ぶ。
   */
  toWorkShift(): WorkShift {
    return new WorkShift({
      id: this.state.id,
      name: this.state.name,
      startMinute: this.state.startMinute ?? 0,
      shortName: this.state.shortName || undefined,
      aliases: this.state.aliases,
    });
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

  get category(): AttendanceCategory {
    return this.state.category;
  }

  /** 職場にいるか（category === "work"）。DutyType.present の後継 */
  get present(): boolean {
    return this.state.category === "work";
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

  get startTimeLabel(): string | undefined {
    return this.startHour != null && this.startMinuteOfHour != null
      ? `${this.startHour}:${String(this.startMinuteOfHour).padStart(2, "0")}`
      : undefined;
  }

  get endTimeLabel(): string | undefined {
    return this.endHour != null && this.endMinuteOfHour != null
      ? `${this.endHour}:${String(this.endMinuteOfHour).padStart(2, "0")}`
      : undefined;
  }

  get timeRangeLabel(): string | undefined {
    if (this.startTimeLabel == null) return undefined;
    return this.endTimeLabel != null
      ? `${this.startTimeLabel}〜${this.endTimeLabel}`
      : `${this.startTimeLabel}〜`;
  }

  // ── 集計 ──

  get tallyContributions(): readonly TallyContribution[] {
    return this.state.tallyContributions;
  }

  get isFullDay(): boolean {
    return this.state.tallyContributions.every((c) => c.weight >= 1.0);
  }

  get aliases(): string[] {
    return this.state.aliases ?? [];
  }

  // ── 更新 ──

  rename(name: string): AttendanceKind {
    return new AttendanceKind({ ...this.state, name });
  }

  changeShortName(shortName: string): AttendanceKind {
    return new AttendanceKind({ ...this.state, shortName });
  }

  changeCategory(category: AttendanceCategory): AttendanceKind {
    return new AttendanceKind({ ...this.state, category });
  }

  changeStart(start: { hour: number; minute?: number } | undefined): AttendanceKind {
    return new AttendanceKind({
      ...this.state,
      startMinute:
        start != null ? start.hour * 60 + (start.minute ?? 0) : undefined,
    });
  }

  changeEnd(end: { hour: number; minute?: number } | undefined): AttendanceKind {
    return new AttendanceKind({
      ...this.state,
      endMinute:
        end != null ? end.hour * 60 + (end.minute ?? 0) : undefined,
    });
  }

  changeTallyContributions(tallyContributions: TallyContribution[]): AttendanceKind {
    return new AttendanceKind({ ...this.state, tallyContributions });
  }
}
