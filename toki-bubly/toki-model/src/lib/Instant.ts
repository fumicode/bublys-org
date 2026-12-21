import { type CivilFields, addMonths, assertInteger, civilToMs, msToCivil, pad } from './civil.js';
import { Duration } from './Duration.js';
import { TemporalValue } from './TemporalValue.js';

export type InstantState = { readonly epochMilliseconds: number };
export type InstantPlain = { readonly kind: 'instant'; readonly epochMilliseconds: number };

/**
 * 実在の瞬間（`Date`）を、どの壁時計として読むか。
 * この lib はタイムゾーンを持たないので、行き来のたびに名指しする（`civil.ts` の前提）。
 */
export type ClockZone = 'local' | 'utc';

/**
 * **時間軸上の一点。** 幅を持たない（`Millisecond` は 1 ミリ秒の幅を持つ区間で、別のもの）。
 *
 * 区間の端（`TimeSpan.start` / `end`）や、「ちょうど 16時30分」のように
 * 幅の無い時点を言いたいときに使う。精度はミリ秒。
 *
 * `epochMilliseconds` は「1970-01-01T00:00 の壁時計からのミリ秒」。
 */
export class Instant extends TemporalValue {
  readonly kind = 'instant' as const;

  constructor(readonly state: InstantState) {
    super();
    assertInteger(state.epochMilliseconds, 'epochMilliseconds');
    msToCivil(state.epochMilliseconds); // 年の範囲を確かめる
  }

  static of(year: number, month = 1, day = 1, hour = 0, minute = 0, second = 0, millisecond = 0): Instant {
    return new Instant({ epochMilliseconds: civilToMs(year, month, day, hour, minute, second, millisecond) });
  }

  static ofEpochMilliseconds(epochMilliseconds: number): Instant {
    return new Instant({ epochMilliseconds });
  }

  /** `Date` から。その瞬間を、どの壁時計で読んだ時刻として取り込むかを名指しする */
  static fromDate(date: Date, zone: ClockZone): Instant {
    return zone === 'utc'
      ? Instant.ofEpochMilliseconds(date.getTime())
      : Instant.of(
          date.getFullYear(), date.getMonth() + 1, date.getDate(),
          date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds(),
        );
  }

  static fromPlain(plain: InstantPlain): Instant {
    return Instant.ofEpochMilliseconds(plain.epochMilliseconds);
  }

  get epochMilliseconds(): number {
    return this.state.epochMilliseconds;
  }

  /** 年月日時分秒ミリ秒 */
  get fields(): CivilFields {
    return msToCivil(this.epochMilliseconds);
  }

  /** `Date` へ。この壁時計の読みを、どのゾーンのものとして実在の瞬間に直すかを名指しする */
  toDate(zone: ClockZone): Date {
    if (zone === 'utc') return new Date(this.epochMilliseconds);
    const f = this.fields;
    const d = new Date(0);
    d.setFullYear(f.year, f.month - 1, f.day);
    d.setHours(f.hour, f.minute, f.second, f.millisecond);
    return d;
  }

  /**
   * 長さを足す。年・月は**暦の上で**足し（日が無ければ月末に寄せる）、
   * そのあと固定長の部分を足す。
   */
  plus(duration: Duration): Instant {
    const months = duration.totalMonths;
    const base = months === 0 ? this.epochMilliseconds : addMonths(this.epochMilliseconds, months);
    return Instant.ofEpochMilliseconds(base + duration.fixedMilliseconds);
  }

  minus(duration: Duration): Instant {
    return this.plus(duration.negated());
  }

  /** この時点から相手までの長さ（固定長。相手が前なら負） */
  until(other: Instant): Duration {
    return Duration.fromMilliseconds(other.epochMilliseconds - this.epochMilliseconds);
  }

  compareTo(other: Instant): number {
    return Math.sign(this.epochMilliseconds - other.epochMilliseconds);
  }
  isBefore(other: Instant): boolean { return this.epochMilliseconds < other.epochMilliseconds; }
  isAfter(other: Instant): boolean { return this.epochMilliseconds > other.epochMilliseconds; }

  /** `@2026-12-18T16:30`。秒・ミリ秒は 0 なら書かない（`@` が「幅の無い一点」の印） */
  get notation(): string {
    const f = this.fields;
    let s = `@${pad(f.year, 4)}-${pad(f.month, 2)}-${pad(f.day, 2)}T${pad(f.hour, 2)}:${pad(f.minute, 2)}`;
    if (f.second !== 0 || f.millisecond !== 0) s += `:${pad(f.second, 2)}`;
    if (f.millisecond !== 0) s += `.${pad(f.millisecond, 3)}`;
    return s;
  }

  /** 「2026年12月18日16時30分ちょうど」。幅のある「16時30分台」（`Minute`）と読み分ける */
  get label(): string {
    const f = this.fields;
    let s = `${f.year}年${f.month}月${f.day}日${f.hour}時${f.minute}分`;
    if (f.millisecond !== 0) s += `${f.second}.${pad(f.millisecond, 3)}秒`;
    else if (f.second !== 0) s += `${f.second}秒`;
    return `${s}ちょうど`;
  }

  toPlain(): InstantPlain {
    return { kind: 'instant', epochMilliseconds: this.epochMilliseconds };
  }
}
