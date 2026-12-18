import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, MS_PER_SECOND, assertInteger, assertRange, pad } from './civil.js';
import { Duration, type DurationUnit } from './Duration.js';
import { type TimeGranularity, TIME_GRANULARITIES, finerOf } from './granularity.js';
import { CalendarUnit, Day, TimeRange } from './TimeSpan.js';
import { TemporalValue } from './TemporalValue.js';

export type TimeOfDayState = {
  readonly hour: number;
  /** 言われていなければ持たない（6時 と 6時0分 は別の値） */
  readonly minute?: number;
  readonly second?: number;
  readonly millisecond?: number;
  /** 基準の日から何日後か。0 = その日、1 = 翌日（「翌日の5時」） */
  readonly dayOffset: number;
};
export type TimeOfDayPlain = { readonly kind: 'time-of-day' } & TimeOfDayState;

const SIZE: Record<TimeGranularity, number> = {
  hour: MS_PER_HOUR, minute: MS_PER_MINUTE, second: MS_PER_SECOND, millisecond: 1,
};

const GRANULARITY_OF_UNIT: Partial<Record<DurationUnit, TimeGranularity>> = {
  minutes: 'minute', seconds: 'second', milliseconds: 'millisecond',
};

const dayOffsetLabel = (n: number): string => {
  if (n === 0) return '';
  if (n === 1) return '翌日';
  if (n === 2) return '翌々日';
  if (n === -1) return '前日';
  return n > 0 ? `${n}日後` : `${-n}日前`;
};

/**
 * **日付を持たない時刻** ── 「6時」「6時30分」。どの日のことかは決まっていない。
 *
 * ## 決めていること
 *
 * - **言われた粒度のまま持つ。** `TimeOfDay.hours(6)` は時の粒度で、分は持たない。
 *   6時0分にしたいなら、そう言う（`TimeOfDay.of(6, 0)` / `refine('minute')`）。
 * - **「翌日」を持てる**（`dayOffset`）。日付が決まっていなくても、「22時から翌日の5時まで」の
 *   5時が翌日であることは保てる。基準の日が決まったら `on(day)` で暦の上に置く。
 * - 日に置くと、粒度に応じた**区間**になる（`TimeOfDay.hours(6).on(day)` は `Hour`）。
 *   幅の無い一点が欲しければ、その `start`。
 */
export class TimeOfDay extends TemporalValue {
  readonly kind = 'time-of-day' as const;

  constructor(readonly state: TimeOfDayState) {
    super();
    const { hour, minute, second, millisecond, dayOffset } = state;
    assertRange(hour, 0, 23, '時');
    if (minute !== undefined) assertRange(minute, 0, 59, '分');
    if (second !== undefined) assertRange(second, 0, 59, '秒');
    if (millisecond !== undefined) assertRange(millisecond, 0, 999, 'ミリ秒');
    if (second !== undefined && minute === undefined) throw new RangeError('秒を言うなら分も言う');
    if (millisecond !== undefined && second === undefined) throw new RangeError('ミリ秒を言うなら秒も言う');
    assertInteger(dayOffset, 'dayOffset');
  }

  /** 言った所までの粒度で作る：`of(6)` は 6時、`of(6, 30)` は 6時30分 */
  static of(hour: number, minute?: number, second?: number, millisecond?: number): TimeOfDay {
    return new TimeOfDay({
      hour,
      ...(minute !== undefined ? { minute } : {}),
      ...(second !== undefined ? { second } : {}),
      ...(millisecond !== undefined ? { millisecond } : {}),
      dayOffset: 0,
    });
  }

  /** 時の粒度の時刻（「6時」） */
  static hours(hour: number): TimeOfDay {
    return TimeOfDay.of(hour);
  }

  /**
   * 0 時からのミリ秒と粒度から。**24 時間を超えたぶんは翌日以降に送る**
   * （29 時間 = 翌日の 5 時）。粒度より細かい端数は切り捨てる。
   */
  static fromOffset(offsetMs: number, granularity: TimeGranularity): TimeOfDay {
    assertInteger(offsetMs, 'offsetMs');
    const dayOffset = Math.floor(offsetMs / MS_PER_DAY);
    const inDay = offsetMs - dayOffset * MS_PER_DAY;
    const rank = TIME_GRANULARITIES.indexOf(granularity);
    return new TimeOfDay({
      hour: Math.floor(inDay / MS_PER_HOUR),
      ...(rank >= 1 ? { minute: Math.floor(inDay / MS_PER_MINUTE) % 60 } : {}),
      ...(rank >= 2 ? { second: Math.floor(inDay / MS_PER_SECOND) % 60 } : {}),
      ...(rank >= 3 ? { millisecond: inDay % 1000 } : {}),
      dayOffset,
    });
  }

  static fromPlain(plain: TimeOfDayPlain): TimeOfDay {
    const time = TimeOfDay.of(plain.hour, plain.minute, plain.second, plain.millisecond);
    return plain.dayOffset === 0 ? time : time.withDayOffset(plain.dayOffset);
  }

  get hour(): number { return this.state.hour; }
  get minute(): number | undefined { return this.state.minute; }
  get second(): number | undefined { return this.state.second; }
  get millisecond(): number | undefined { return this.state.millisecond; }
  get dayOffset(): number { return this.state.dayOffset; }

  /** 「翌日」「前日」などの印の呼び名。基準の日なら空文字 */
  get dayOffsetLabel(): string {
    return dayOffsetLabel(this.state.dayOffset);
  }

  /** どこまで言われているか */
  get granularity(): TimeGranularity {
    if (this.state.millisecond !== undefined) return 'millisecond';
    if (this.state.second !== undefined) return 'second';
    if (this.state.minute !== undefined) return 'minute';
    return 'hour';
  }

  /** 基準の日の 0 時から、この時刻（の始まり）までのミリ秒。翌日ぶんも含む */
  get offsetMilliseconds(): number {
    const s = this.state;
    return (
      s.dayOffset * MS_PER_DAY + s.hour * MS_PER_HOUR + (s.minute ?? 0) * MS_PER_MINUTE +
      (s.second ?? 0) * MS_PER_SECOND + (s.millisecond ?? 0)
    );
  }

  /** 同じ時刻を翌日に送る */
  onNextDay(): TimeOfDay {
    return this.withDayOffset(this.dayOffset + 1);
  }

  withDayOffset(dayOffset: number): TimeOfDay {
    return new TimeOfDay({ ...this.state, dayOffset });
  }

  /** 翌日などの印を外した、1 日の中の時刻 */
  withinDay(): TimeOfDay {
    return this.withDayOffset(0);
  }

  /**
   * より細かい粒度で言い直す（6時 → 6時0分）。
   * 下の単位を 0 と**明示する**操作で、勝手には起きない。
   */
  refine(granularity: TimeGranularity): TimeOfDay {
    return TimeOfDay.fromOffset(this.offsetMilliseconds, finerOf(this.granularity, granularity));
  }

  /** より粗い粒度へ切り捨てる（6時30分 → 6時） */
  truncate(granularity: TimeGranularity): TimeOfDay {
    return TimeOfDay.fromOffset(this.offsetMilliseconds, granularity);
  }

  /** その粒度の歩幅で n 個ずらす（省略すると自分の粒度）。0 時を越えたら翌日・前日へ */
  shift(n: number, stride: TimeGranularity = this.granularity): TimeOfDay {
    return TimeOfDay.fromOffset(
      this.offsetMilliseconds + n * SIZE[stride],
      finerOf(this.granularity, stride),
    );
  }

  /**
   * 長さを足す（固定長だけ）。足した長さが自分より細かければ、粒度はそちらに合わせる
   * （6時 + 15分 = 6時15分）。0 時を越えたら翌日へ。
   */
  plus(duration: Duration): TimeOfDay {
    const unit = duration.finestUnit;
    const needed = (unit && GRANULARITY_OF_UNIT[unit]) ?? 'hour';
    return TimeOfDay.fromOffset(
      this.offsetMilliseconds + duration.toMilliseconds(),
      finerOf(this.granularity, needed),
    );
  }

  minus(duration: Duration): TimeOfDay {
    return this.plus(duration.negated());
  }

  /**
   * 基準の日に置く。粒度に応じた暦の単位になる（時の粒度なら `Hour`）。
   * 翌日の印が付いていれば、そのぶん先の日に置く。
   */
  on(day: Day): CalendarUnit {
    const at = day.start.plus(Duration.milliseconds(this.offsetMilliseconds));
    return CalendarUnit.containing(this.granularity, at);
  }

  compareTo(other: TimeOfDay): number {
    return Math.sign(this.offsetMilliseconds - other.offsetMilliseconds);
  }
  isBefore(other: TimeOfDay): boolean { return this.compareTo(other) < 0; }
  isAfter(other: TimeOfDay): boolean { return this.compareTo(other) > 0; }

  /** `T06` / `T06:30` / `T06:30:15.250`。翌日は `T05+1d` */
  get notation(): string {
    const s = this.state;
    let out = `T${pad(s.hour, 2)}`;
    if (s.minute !== undefined) out += `:${pad(s.minute, 2)}`;
    if (s.second !== undefined) out += `:${pad(s.second, 2)}`;
    if (s.millisecond !== undefined) out += `.${pad(s.millisecond, 3)}`;
    if (s.dayOffset !== 0) out += `${s.dayOffset > 0 ? '+' : '-'}${Math.abs(s.dayOffset)}d`;
    return out;
  }

  get label(): string {
    const s = this.state;
    let out = `${dayOffsetLabel(s.dayOffset)}${s.hour}時`;
    if (s.minute !== undefined) out += `${s.minute}分`;
    if (s.millisecond !== undefined) out += `${s.second}.${pad(s.millisecond, 3)}秒`;
    else if (s.second !== undefined) out += `${s.second}秒`;
    return out;
  }

  toPlain(): TimeOfDayPlain {
    return { kind: 'time-of-day', ...this.state };
  }
}

export type TimeOfDayRangePlain = {
  readonly kind: 'time-of-day-range';
  readonly start: TimeOfDayPlain;
  readonly end: TimeOfDayPlain;
};

/**
 * **日付を持たない時刻の区間** ── 「9時から17時まで」「22時から翌日の5時まで」。
 *
 * 始まりの時刻から、終わりの時刻の**始まり**まで（終わりは含まない）。
 *
 * **日をまたぐかどうかは、終わりの時刻が言う。** 「22時〜5時」と書かれても
 * 翌日だとは決めつけない ── 終わりが始まりより後でなければ弾く。
 * 翌日なら `TimeOfDay.hours(5).onNextDay()` と言う。
 */
export class TimeOfDayRange extends TemporalValue {
  readonly kind = 'time-of-day-range' as const;

  constructor(readonly state: { readonly start: TimeOfDay; readonly end: TimeOfDay }) {
    super();
    if (!state.start.isBefore(state.end)) {
      throw new RangeError(
        `終わり（${state.end.label}）は始まり（${state.start.label}）より後にする。` +
          '日をまたぐなら、終わりを翌日の時刻にする（onNextDay）',
      );
    }
  }

  static of(start: TimeOfDay, end: TimeOfDay): TimeOfDayRange {
    return new TimeOfDayRange({ start, end });
  }

  static fromPlain(plain: TimeOfDayRangePlain): TimeOfDayRange {
    return TimeOfDayRange.of(TimeOfDay.fromPlain(plain.start), TimeOfDay.fromPlain(plain.end));
  }

  get start(): TimeOfDay { return this.state.start; }
  get end(): TimeOfDay { return this.state.end; }

  /** 日をまたぐか（終わりが、始まりの日より後の日にあるか） */
  get crossesMidnight(): boolean {
    return this.end.dayOffset > this.start.dayOffset;
  }

  duration(): Duration {
    return Duration.fromMilliseconds(this.end.offsetMilliseconds - this.start.offsetMilliseconds);
  }

  /** その時刻がこの区間に入るか（翌日の印まで見る） */
  contains(time: TimeOfDay): boolean {
    return !time.isBefore(this.start) && time.isBefore(this.end);
  }

  /** 基準の日に置く。時間軸上の区間になる */
  on(day: Day): TimeRange {
    return TimeRange.of(this.start.on(day).start, this.end.on(day).start);
  }

  get notation(): string { return `${this.start.notation}..${this.end.notation}`; }
  get label(): string { return `${this.start.label}〜${this.end.label}`; }

  toPlain(): TimeOfDayRangePlain {
    return { kind: 'time-of-day-range', start: this.start.toPlain(), end: this.end.toPlain() };
  }
}
