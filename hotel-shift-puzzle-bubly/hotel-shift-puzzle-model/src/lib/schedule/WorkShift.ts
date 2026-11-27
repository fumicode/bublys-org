/**
 * WorkShift — 勤務帯
 *
 * 勤務帯の名前と、実際の開始時刻を持つ。
 * 例: 早番（7:00）、中番（9:00）、遅番（13:00）。
 * 「休み」は勤務帯ではなく、割当側で DAY_OFF として表現する。
 * 不変。
 *
 * 内部データは 0:00 からの通算分（startMinute）で保持する。
 * 入力は時・分で指定できるよう WorkShift.of(...) を用意している。
 */

/** 時刻（時・分） */
export type TimeOfDay = {
  hour: number;
  minute: number;
};

export type WorkShiftState = {
  id: string;
  name: string;
  /** 開始時刻（0:00 からの通算分）。例: 7:00 → 420 */
  startMinute: number;
  /** 終了時刻（0:00 からの通算分）。例: 16:45 → 1005 */
  endMinute?: number;
  /** セルに表示する短縮名（"A"、"①" 等）。省略時は開始時刻の「時」を表示 */
  shortName?: string;
  /**
   * 入力用の別名（ローマ字読みなど）。キーボードでこの勤務帯を指すときに打つ語。
   * 例: 早番 → ["hayaban", "haya"]。数字（開始時刻）や name・id は別名を書かなくても
   * 解決できるので、ここには主にローマ字読みを入れる。
   */
  aliases?: string[];
  /**
   * この勤務シフトが休日集計に寄与するカテゴリ。
   * 例: H勤務 → "週休"（週休の日に勤務するが、週休カウントに算入される）
   * 未設定なら休日集計に寄与しない（通常の勤務）。
   */
  restTallyCategory?: string;
};

export class WorkShift {
  constructor(readonly state: WorkShiftState) {}

  /**
   * 勤務帯を作る。開始時刻は時・分で指定する（分は省略可・デフォルト0）。
   * 例: WorkShift.of("early", "早番", { hour: 7 })                          // 7:00
   *     WorkShift.of("mid",   "中番", { hour: 9, minute: 30 })              // 9:30
   *     WorkShift.of("early", "早番", { hour: 7 }, { aliases: ["hayaban"] }) // 別名つき
   */
  static of(
    id: string,
    name: string,
    start: { hour: number; minute?: number },
    opts?: {
      shortName?: string;
      aliases?: string[];
      end?: { hour: number; minute?: number };
      restTallyCategory?: string;
    }
  ): WorkShift {
    return new WorkShift({
      id,
      name,
      startMinute: start.hour * 60 + (start.minute ?? 0),
      endMinute:
        opts?.end != null
          ? opts.end.hour * 60 + (opts.end.minute ?? 0)
          : undefined,
      shortName: opts?.shortName,
      aliases: opts?.aliases,
      restTallyCategory: opts?.restTallyCategory,
    });
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  /** セルに表示する短縮名。未設定なら undefined（開始時刻の「時」で表示する） */
  get shortName(): string | undefined {
    return this.state.shortName;
  }

  /** 入力用の別名（ローマ字読みなど）。未設定なら空配列。 */
  get aliases(): string[] {
    return this.state.aliases ?? [];
  }

  /** 開始時刻（0:00 からの通算分） */
  get startMinute(): number {
    return this.state.startMinute;
  }

  get startHour(): number {
    return Math.floor(this.state.startMinute / 60);
  }

  get startMinuteOfHour(): number {
    return this.state.startMinute % 60;
  }

  /** 開始時刻を時・分で返す */
  get start(): TimeOfDay {
    return { hour: this.startHour, minute: this.startMinuteOfHour };
  }

  /** "7:00" / "9:30" のような開始時刻表示 */
  get startTimeLabel(): string {
    return `${this.startHour}:${String(this.startMinuteOfHour).padStart(2, "0")}`;
  }

  /** 終了時刻（0:00 からの通算分）。未設定なら undefined */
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

  /** 終了時刻を時・分で返す。未設定なら undefined */
  get end(): TimeOfDay | undefined {
    return this.endHour != null && this.endMinuteOfHour != null
      ? { hour: this.endHour, minute: this.endMinuteOfHour }
      : undefined;
  }

  /** "16:45" のような終了時刻表示。未設定なら undefined */
  get endTimeLabel(): string | undefined {
    return this.endHour != null && this.endMinuteOfHour != null
      ? `${this.endHour}:${String(this.endMinuteOfHour).padStart(2, "0")}`
      : undefined;
  }

  /** この勤務が休日集計に寄与するカテゴリ。未設定なら寄与しない */
  get restTallyCategory(): string | undefined {
    return this.state.restTallyCategory;
  }

  /** 名前を変更した新しい WorkShift を返す */
  rename(name: string): WorkShift {
    return new WorkShift({ ...this.state, name });
  }

  /** 開始時刻を変更した新しい WorkShift を返す（時・分指定、分は省略可） */
  changeStart(start: { hour: number; minute?: number }): WorkShift {
    return new WorkShift({
      ...this.state,
      startMinute: start.hour * 60 + (start.minute ?? 0),
    });
  }
}

/** 例として用意する標準の勤務帯（早番・中番・遅番） */
export function createDefaultWorkShifts(): WorkShift[] {
  return [
    WorkShift.of("early", "早番", { hour: 7 }, { aliases: ["hayaban", "haya"] }), // 7:00
    WorkShift.of("middle", "中番", { hour: 9 }, { aliases: ["nakaban", "naka"] }), // 9:00
    WorkShift.of("late", "遅番", { hour: 13 }, { aliases: ["osoban", "oso"] }), // 13:00
  ];
}
