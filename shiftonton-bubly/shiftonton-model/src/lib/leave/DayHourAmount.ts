import { Duration, type DurationPlain } from '@bublys-org/toki-model';

/** 保存形 */
export type DayHourAmountPlain = { amount: DurationPlain; dayLength: DurationPlain };

/** 量の言い方（日・時間・分。言わなかったものは 0） */
export type DayHourParts = { days?: number; hours?: number; minutes?: number };

const MINUTE_MS = 60_000;
const DEFAULT_DAY_LENGTH = Duration.hours(8);

/**
 * 日時間量 ── 休みの量を「何日と何時間」で言う値（年休・代休の付与と残高）。
 *
 * Toki の `Duration` をそのまま使わないのは、**ここでの 1 日が 24 時間ではない**から。
 * 1 日は「1 日ぶんの勤務」で、何時間とみなすか（`dayLength`。既定 8 時間）を一緒に持つ。
 * 「3日 − 2時間 = 2日6時間」の繰り下がりは、この換算で決まる。
 *
 * - いつも繰り上げた形で持つ（12時間 → 1日4時間）。同じ量なら同じ姿になる
 * - 負の量は無い。足りないぶんを引こうとすると投げる
 * - 換算（`dayLength`）の違う量どうしは足し引きできない
 */
export class DayHourAmount {
  readonly state: { readonly amount: Duration; readonly dayLength: Duration };

  constructor(state: { amount: Duration; dayLength: Duration }) {
    const dayMinutes = dayLengthMinutes(state.dayLength);
    const a = state.amount;
    if (a.years || a.months || a.weeks || a.seconds || a.milliseconds) {
      throw new Error(`日時間量は日・時間・分で言う: ${a.label}`);
    }
    const total = a.days * dayMinutes + a.hours * 60 + a.minutes;
    if (total < 0) {
      throw new Error(`日時間量は負にならない: ${a.label}`);
    }
    const rest = total % dayMinutes;
    this.state = {
      amount: Duration.of({
        days: Math.floor(total / dayMinutes),
        hours: Math.floor(rest / 60),
        minutes: rest % 60,
      }),
      dayLength: state.dayLength,
    };
  }

  static of(parts: DayHourParts, dayLength: Duration = DEFAULT_DAY_LENGTH): DayHourAmount {
    return new DayHourAmount({ amount: Duration.of(parts), dayLength });
  }

  /** 日数で言った量（半日 = 0.5）。1 分に満たない端数は四捨五入する（7時間45分の半日など） */
  static ofDays(days: number, dayLength: Duration = DEFAULT_DAY_LENGTH): DayHourAmount {
    return DayHourAmount.of({ minutes: Math.round(days * dayLengthMinutes(dayLength)) }, dayLength);
  }

  static zero(dayLength: Duration = DEFAULT_DAY_LENGTH): DayHourAmount {
    return DayHourAmount.of({}, dayLength);
  }

  get days(): number {
    return this.state.amount.days;
  }

  /** 1 日に満たない端数の時間 */
  get hours(): number {
    return this.state.amount.hours;
  }

  /** 1 時間に満たない端数の分 */
  get minutes(): number {
    return this.state.amount.minutes;
  }

  /** 何時間（何分）を 1 日とみなすか */
  get dayLength(): Duration {
    return this.state.dayLength;
  }

  get isZero(): boolean {
    return this.totalMinutes === 0;
  }

  /** 全部を分に直した量（換算済み） */
  get totalMinutes(): number {
    return this.days * dayLengthMinutes(this.dayLength) + this.hours * 60 + this.minutes;
  }

  plus(other: DayHourAmount): DayHourAmount {
    this.assertSameDayLength(other);
    return DayHourAmount.of({ minutes: this.totalMinutes + other.totalMinutes }, this.dayLength);
  }

  /** 引く。足りなければ投げる */
  minus(other: DayHourAmount): DayHourAmount {
    this.assertSameDayLength(other);
    if (this.totalMinutes < other.totalMinutes) {
      throw new Error(`${this.label} から ${other.label} は引けない`);
    }
    return DayHourAmount.of({ minutes: this.totalMinutes - other.totalMinutes }, this.dayLength);
  }

  compareTo(other: DayHourAmount): number {
    this.assertSameDayLength(other);
    return Math.sign(this.totalMinutes - other.totalMinutes);
  }

  /** 少ないほう */
  min(other: DayHourAmount): DayHourAmount {
    return this.compareTo(other) <= 0 ? this : other;
  }

  equals(other: DayHourAmount): boolean {
    return this.dayLength.isSameLength(other.dayLength) && this.totalMinutes === other.totalMinutes;
  }

  /** 「2日6時間」「1日」「0日」 */
  get label(): string {
    const parts = [
      this.days ? `${this.days}日` : '',
      this.hours ? `${this.hours}時間` : '',
      this.minutes ? `${this.minutes}分` : '',
    ].join('');
    return parts || '0日';
  }

  toString(): string {
    return this.label;
  }

  toPlain(): DayHourAmountPlain {
    return { amount: this.state.amount.toPlain(), dayLength: this.state.dayLength.toPlain() };
  }

  static fromPlain(plain: DayHourAmountPlain): DayHourAmount {
    return new DayHourAmount({
      amount: Duration.fromPlain(plain.amount),
      dayLength: Duration.fromPlain(plain.dayLength),
    });
  }

  private assertSameDayLength(other: DayHourAmount): void {
    if (!this.dayLength.isSameLength(other.dayLength)) {
      throw new Error(
        `1日の長さが違う量は足し引きできない: ${this.dayLength.label} と ${other.dayLength.label}`,
      );
    }
  }
}

/** 1 日とみなす長さを分で。時間・分で言った、1 分以上 24 時間以下の長さだけを受ける */
function dayLengthMinutes(dayLength: Duration): number {
  if (dayLength.years || dayLength.months || dayLength.weeks || dayLength.days) {
    throw new Error(`1日の長さは時間・分で言う: ${dayLength.label}`);
  }
  const ms = dayLength.toMilliseconds();
  if (ms <= 0 || ms > 24 * 60 * MINUTE_MS || ms % MINUTE_MS !== 0) {
    throw new Error(`1日の長さにできない: ${dayLength.label}`);
  }
  return ms / MINUTE_MS;
}
