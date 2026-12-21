import { describe, expect, test } from 'vitest';
import {
  Approximate, Day, Duration, Instant, TimeOfDay, TimeOfDayRange, TimeRange, Uncertain,
} from '@bublys-org/toki-model';
import { type Axis, buildAxis } from './axisModel.js';

/** 値そのものの印が、ます何個ぶんか */
const cellsCovered = (axis: Axis): number => {
  const mark = axis.marks.find((m) => m.tone !== 'envelope');
  if (!mark) throw new Error('印が無い');
  return axis.cells.filter((c) => c.from < mark.to && mark.from < c.to).length;
};
const must = (axis: Axis | undefined): Axis => {
  if (!axis) throw new Error('線に置けなかった');
  return axis;
};

describe('数直線', () => {
  test('目盛りの粗さは値の粒度と別に選べる（値は変わらず、帯の見え方だけ変わる）', () => {
    const day = Day.of(2026, 12, 18);
    const own = must(buildAxis(day));
    expect(own.tick).toBe('day');
    expect(cellsCovered(own)).toBe(1);
    expect(own.groups.map((g) => g.label)).toContain('2026年12月');

    const byHour = must(buildAxis(day, 'hour'));
    expect(cellsCovered(byHour)).toBe(11); // 24 時間のうち、線に入るぶん（左に 1 ます空ける）
    expect(byHour.marks[0].to - byHour.marks[0].from).toBe(86_400_000);

    const byYear = must(buildAxis(day, 'year'));
    expect(cellsCovered(byYear)).toBe(1);
    expect(byYear.marks[0]).toMatchObject(own.marks[0]); // 同じ帯
    expect(byYear.cells.map((c) => c.label)).toContain('2026');
  });

  test('幅のあるものは帯、幅の無いものは点', () => {
    expect(must(buildAxis(Day.of(2026, 12, 18))).marks[0].shape).toBe('band');
    const point = must(buildAxis(Instant.of(2026, 12, 18, 16, 30))).marks[0];
    expect(point.shape).toBe('point');
    expect(point.from).toBe(point.to);
  });

  test('区間は、全体が見渡せる粗さで始まる', () => {
    const axis = must(buildAxis(TimeRange.of(Day.of(2026, 12, 18), Day.of(2026, 12, 20))));
    expect(axis.tick).toBe('day');
    expect(cellsCovered(axis)).toBe(3);
  });

  test('ますは掴める時間の値。送ると線が動く', () => {
    const axis = must(buildAxis(Day.of(2026, 12, 18)));
    expect(axis.cells.map((c) => c.object?.notation)).toContain('2026-12-18');
    const panned = must(buildAxis(Day.of(2026, 12, 18), 'day', 3));
    expect(panned.lo - axis.lo).toBe(3 * 86_400_000);
  });

  test('日付なしの時刻は「基準の日の 0 時から」の線。日をまたぐ', () => {
    const axis = must(buildAxis(TimeOfDayRange.of(TimeOfDay.hours(22), TimeOfDay.hours(5).onNextDay())));
    expect(axis.kind).toBe('time-of-day');
    expect(axis.tick).toBe('hour');
    expect(cellsCovered(axis)).toBe(7);
    expect(axis.groups.map((g) => g.label)).toEqual(['基準の日', '翌日']);
    // 時刻 1 つは、その粒度ぶんの幅を持つ
    expect(cellsCovered(must(buildAxis(TimeOfDay.hours(6))))).toBe(1);
    expect(cellsCovered(must(buildAxis(TimeOfDay.hours(6), 'minute')))).toBeGreaterThan(1);
  });

  test('長さは「0 から」の線。位置を持たない', () => {
    const axis = must(buildAxis(Duration.hours(3)));
    expect(axis.kind).toBe('duration');
    expect(axis.lo).toBe(0);
    expect(axis.tick).toBe('hour');
    expect(cellsCovered(axis)).toBe(3);
    // 年・月だけの長さは月で測る
    expect(must(buildAxis(Duration.months(3))).tick).toBe('month');
    // 年・月と日以下が混ざると、1 本の線に置けない
    expect(buildAxis(Duration.of({ months: 1, days: 3 }))).toBeUndefined();
  });

  test('曖昧さは形で描き分ける', () => {
    expect(must(buildAxis(Approximate.of(Day.of(2026, 12, 18)))).marks.map((m) => m.tone)).toEqual(['fuzzy']);
    const uncertain = must(buildAxis(Uncertain.of(Day.of(2026, 12, 18), Duration.days(1))));
    expect(uncertain.marks.map((m) => m.tone)).toEqual(['envelope', 'solid']);
    const [envelope, base] = uncertain.marks;
    expect(envelope.to - envelope.from).toBe(3 * 86_400_000);
    expect(base.to - base.from).toBe(86_400_000);
    const length = must(buildAxis(Uncertain.of(Duration.hours(1), Duration.minutes(5))));
    expect(length.marks.map((m) => m.tone)).toEqual(['solid', 'envelope']);
  });
});
