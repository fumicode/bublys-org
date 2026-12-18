import { Duration, type DurationPlain } from './Duration.js';
import { Instant, type InstantPlain } from './Instant.js';
import {
  TimeOfDay, type TimeOfDayPlain, TimeOfDayRange, type TimeOfDayRangePlain,
} from './TimeOfDay.js';
import {
  type CalendarUnit, type CalendarUnitPlain, TimeRange, type TimeRangePlain, calendarUnitFromPlain,
  isCalendarUnitKind,
} from './TimeSpan.js';
import type { TemporalObject, TemporalValue } from './TemporalValue.js';
import { Approximate, type ApproximatePlain, Uncertain, type UncertainPlain } from './uncertainty.js';

/** 正確な値の保存形 */
export type TemporalValuePlain =
  | CalendarUnitPlain
  | InstantPlain
  | TimeRangePlain
  | DurationPlain
  | TimeOfDayPlain
  | TimeOfDayRangePlain;

/** この lib の値すべての保存形。`kind` で見分ける */
export type TemporalPlain = TemporalValuePlain | ApproximatePlain | UncertainPlain;

/** 保存形から正確な値を戻す */
export const temporalValueFromPlain = (plain: TemporalValuePlain): TemporalValue => {
  switch (plain.kind) {
    case 'instant': return Instant.fromPlain(plain);
    case 'time-range': return TimeRange.fromPlain(plain);
    case 'duration': return Duration.fromPlain(plain);
    case 'time-of-day': return TimeOfDay.fromPlain(plain);
    case 'time-of-day-range': return TimeOfDayRange.fromPlain(plain);
    default:
      if (isCalendarUnitKind(plain.kind)) return calendarUnitFromPlain(plain) as CalendarUnit;
      throw new TypeError(`知らない種類の保存形: ${(plain as { kind: string }).kind}`);
  }
};

/**
 * 保存形から値を戻す（`toPlain()` の逆）。粒度・日付の有無・曖昧さはそのまま戻る。
 */
export const temporalFromPlain = (plain: TemporalPlain): TemporalObject => {
  if (plain.kind === 'approximate') {
    return Approximate.of(temporalValueFromPlain(plain.value as TemporalValuePlain));
  }
  if (plain.kind === 'uncertain') {
    return Uncertain.of(
      temporalValueFromPlain(plain.value as TemporalValuePlain),
      Duration.fromPlain(plain.margin),
    );
  }
  return temporalValueFromPlain(plain);
};
