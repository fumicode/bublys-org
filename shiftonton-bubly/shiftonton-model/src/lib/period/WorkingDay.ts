/**
 * WorkingDay — 稼働日
 *
 * 「6/1」のような日を、単なる Date ではなく独自の値オブジェクトとして表現する。
 * 年・月・日を保持し、カレンダー演算が必要なときだけ内部で Date を使う。
 * 不変。
 */

export type WorkingDayState = {
  year: number;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
  /** 祝日かどうか。未設定＝祝日でない */
  holiday?: boolean;
};

export class WorkingDay {
  constructor(readonly state: WorkingDayState) {}

  static of(year: number, month: number, day: number): WorkingDay {
    return new WorkingDay({ year, month, day });
  }

  /** key（"2026-06-01"）から復元する */
  static fromKey(key: string): WorkingDay {
    const [year, month, day] = key.split("-").map((s) => Number(s));
    return new WorkingDay({ year, month, day });
  }

  get year(): number {
    return this.state.year;
  }

  get month(): number {
    return this.state.month;
  }

  get day(): number {
    return this.state.day;
  }

  /**
   * 一意キー・ISO日付 "2026-06-01"（辞書順でソート可能）
   * 索引や比較で多用されるので、不変であることを利用して初回だけ組み立てる。
   *
   * 覚え書きは `#`（本当の非公開フィールド）に置く。普通のフィールドだと、`.key` を読んだ日と
   * 読んでいない日が、同じ日なのに深い比較（テストの toMatchObject / toEqual）で別物になる。
   */
  #cachedKey?: string;

  get key(): string {
    if (this.#cachedKey === undefined) {
      const yyyy = String(this.state.year).padStart(4, "0");
      const mm = String(this.state.month).padStart(2, "0");
      const dd = String(this.state.day).padStart(2, "0");
      this.#cachedKey = `${yyyy}-${mm}-${dd}`;
    }
    return this.#cachedKey;
  }

  /** "6/1" のような短い表示 */
  get label(): string {
    return `${this.state.month}/${this.state.day}`;
  }

  /** 曜日 0=日 ... 6=土 */
  get weekday(): number {
    return this.toDate().getDay();
  }

  /** 祝日か */
  get isHoliday(): boolean {
    return this.state.holiday === true;
  }

  /** 土曜または日曜か */
  get isWeekend(): boolean {
    const wd = this.weekday;
    return wd === 0 || wd === 6;
  }

  /** 平日か（土日でも祝日でもない） */
  get isWeekday(): boolean {
    return !this.isWeekend && !this.isHoliday;
  }

  /** 祝日フラグを設定した新しいインスタンスを返す。不変。 */
  withHoliday(holiday: boolean): WorkingDay {
    if (this.isHoliday === holiday) return this;
    return new WorkingDay({ ...this.state, holiday: holiday || undefined });
  }

  /** カレンダー演算用のローカル Date を返す */
  toDate(): Date {
    return new Date(this.state.year, this.state.month - 1, this.state.day);
  }

  /** n 日後（負なら前）の日。月・年をまたいでも暦どおりに進む */
  addDays(n: number): WorkingDay {
    const d = new Date(this.state.year, this.state.month - 1, this.state.day + n);
    return WorkingDay.of(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  /** other から何日後か（other より前なら負） */
  daysSince(other: WorkingDay): number {
    // 時刻を UTC の正午に揃えて割る（現地時刻の夏時間で1時間ずれても日数が狂わない）
    const utc = (w: WorkingDay) => Date.UTC(w.year, w.month - 1, w.day, 12);
    return Math.round((utc(this) - utc(other)) / 86_400_000);
  }

  equals(other: WorkingDay): boolean {
    return this.key === other.key;
  }

  /** -1 / 0 / 1 */
  compareTo(other: WorkingDay): number {
    if (this.key < other.key) return -1;
    if (this.key > other.key) return 1;
    return 0;
  }
}
