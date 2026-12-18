import {
  Approximate, Century, Day, Decade, Duration, Hour, Instant, Millisecond, Minute, Month, Quarter, Second,
  type TemporalObject, type TemporalPlain, TimeOfDay, TimeOfDayRange, TimeRange, Uncertain, Week, Year,
  parseTemporal, readTemporal, temporalFromPlain, tryParseTemporal,
} from '../index.js';

/** 値・正準表記・呼び名の見本。どれも 3 通り（表記・保存形・日本語）で行って帰れること */
const SAMPLES: [TemporalObject, string, string][] = [
  [Century.of(21), 'C21', '21世紀'],
  [Decade.of(2020), '2020s', '2020年代'],
  [Year.of(2026), '2026', '2026年'],
  [Quarter.of(2026, 4), '2026-Q4', '2026年第4四半期'],
  [Month.of(2026, 12), '2026-12', '2026年12月'],
  [Week.of(2026, 51), '2026-W51', '2026年第51週'],
  [Day.of(2026, 12, 18), '2026-12-18', '2026年12月18日'],
  [Hour.of(2026, 12, 18, 16), '2026-12-18T16', '2026年12月18日16時台'],
  [Minute.of(2026, 12, 18, 16, 30), '2026-12-18T16:30', '2026年12月18日16時30分台'],
  [Second.of(2026, 12, 18, 16, 30, 25), '2026-12-18T16:30:25', '2026年12月18日16時30分25秒台'],
  [Millisecond.of(2026, 12, 18, 16, 30, 25, 123), '2026-12-18T16:30:25.123', '2026年12月18日16時30分25.123秒台'],
  [Instant.of(2026, 12, 18, 16, 30), '@2026-12-18T16:30', '2026年12月18日16時30分ちょうど'],
  [Instant.of(2026, 12, 18, 16, 30, 25, 123), '@2026-12-18T16:30:25.123', '2026年12月18日16時30分25.123秒ちょうど'],
  [TimeRange.of(Day.of(2026, 12, 18), Day.of(2026, 12, 20)), '2026-12-18..2026-12-20', '2026年12月18日〜2026年12月20日'],
  [
    TimeRange.of(Instant.of(2026, 12, 18, 16, 30), Month.of(2027, 1)),
    '@2026-12-18T16:30..2027-01',
    '2026年12月18日16時30分ちょうど〜2027年1月',
  ],
  [Duration.hours(3), 'PT3H', '3時間'],
  [Duration.of({ years: 1, months: 2, weeks: 3, days: 4, hours: 5, minutes: 6, seconds: 7, milliseconds: 8 }),
    'P1Y2M3W4DT5H6M7S8MS', '1年2か月3週間4日5時間6分7秒8ミリ秒'],
  [Duration.months(1), 'P1M', '1か月'],
  [Duration.minutes(1), 'PT1M', '1分'],
  [Duration.zero, 'PT0S', '0秒'],
  [TimeOfDay.hours(6), 'T06', '6時'],
  [TimeOfDay.of(6, 30), 'T06:30', '6時30分'],
  [TimeOfDay.of(6, 30, 15, 250), 'T06:30:15.250', '6時30分15.250秒'],
  [TimeOfDay.hours(5).onNextDay(), 'T05+1d', '翌日5時'],
  [TimeOfDayRange.of(TimeOfDay.hours(22), TimeOfDay.hours(5).onNextDay()), 'T22..T05+1d', '22時〜翌日5時'],
  [Approximate.of(Year.of(2026)), '~2026', '2026年ごろ'],
  [Approximate.of(Duration.hours(3)), '~PT3H', '3時間ぐらい'],
  [Approximate.of(TimeOfDay.hours(6)), '~T06', '6時ごろ'],
  [Uncertain.of(Duration.hours(1), Duration.minutes(5)), 'PT1H+-PT5M', '1時間±5分'],
  [Uncertain.of(TimeOfDay.hours(15), Duration.minutes(10)), 'T15+-PT10M', '15時±10分'],
  [Uncertain.of(Day.of(2026, 12, 18), Duration.days(1)), '2026-12-18+-P1D', '2026年12月18日±1日間'],
];

describe('正準表記・保存形・日本語', () => {
  it.each(SAMPLES)('%s', (value, notation, label) => {
    expect(value.notation).toBe(notation);
    expect(value.label).toBe(label);
    // 表記から戻る
    const parsed = parseTemporal(notation);
    expect(parsed.equals(value)).toBe(true);
    expect(parsed.constructor).toBe(value.constructor);
    // 保存形から戻る（JSON を通しても）
    const plain = JSON.parse(JSON.stringify(value)) as TemporalPlain;
    expect(temporalFromPlain(plain).equals(value)).toBe(true);
    // 呼び名から戻る
    expect(readTemporal(label)?.notation).toBe(notation);
  });

  it('表記に / を使わない（url の 1 区切りに入る）', () => {
    for (const [value] of SAMPLES) expect(value.notation).not.toContain('/');
  });

  it('読めない表記は弾く', () => {
    for (const bad of ['', 'P', 'PT', '2026-13', '2026-02-30', 'T25', '@2026-12-18', '~~2026', '2026..2025']) {
      expect(tryParseTemporal(bad)).toBeUndefined();
    }
    expect(() => parseTemporal('なにか')).toThrow(SyntaxError);
  });
});
