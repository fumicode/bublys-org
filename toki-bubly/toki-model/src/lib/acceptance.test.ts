/**
 * 仕様（時間・日付オブジェクトライブラリ 設計仕様案）の**初期の受け入れ条件**を、そのままの順で確かめる。
 */
import {
  Approximate, Century, Day, Decade, Duration, GRANULARITIES, Hour, Instant, Millisecond, Minute, Month,
  Quarter, Second, type TemporalExpression, TimeOfDay, TimeOfDayRange, TimeRange, TimeSpan, Uncertain, Week,
  Year, exactOf, isExact,
} from '../index.js';

describe('受け入れ条件', () => {
  it('世紀からミリ秒までの 11 種類の粒度を表現できる', () => {
    const units = [
      Century.of(21),
      Decade.of(2020),
      Year.of(2026),
      Quarter.of(2026, 4),
      Month.of(2026, 12),
      Week.of(2026, 51),
      Day.of(2026, 12, 18),
      Hour.of(2026, 12, 18, 16),
      Minute.of(2026, 12, 18, 16, 30),
      Second.of(2026, 12, 18, 16, 30, 25),
      Millisecond.of(2026, 12, 18, 16, 30, 25, 123),
    ];
    expect(units.map((u) => u.granularity)).toEqual([...GRANULARITIES]);
    expect(units.map((u) => u.label)).toEqual([
      '21世紀',
      '2020年代',
      '2026年',
      '2026年第4四半期',
      '2026年12月',
      '2026年第51週',
      '2026年12月18日',
      '2026年12月18日16時台',
      '2026年12月18日16時30分台',
      '2026年12月18日16時30分25秒台',
      '2026年12月18日16時30分25.123秒台',
    ]);
    // どれも 2026年12月18日16時30分25.123秒 を含む
    const at = Instant.of(2026, 12, 18, 16, 30, 25, 123);
    for (const u of units) expect(u.contains(at)).toBe(true);
  });

  it('年・月・日は時間上の一点ではなく、対応する暦の区間として取り扱える', () => {
    const day = Day.of(2026, 12, 18);
    expect(day).toBeInstanceOf(TimeSpan);
    expect(day.start.equals(Instant.of(2026, 12, 18))).toBe(true);
    expect(day.end.equals(Instant.of(2026, 12, 19))).toBe(true);
    expect(day.contains(Instant.of(2026, 12, 18, 23, 59, 59, 999))).toBe(true);
    expect(day.contains(day.end)).toBe(false); // 半開区間

    expect(Month.of(2026, 2).duration().days).toBe(28);
    expect(Year.of(2024).duration().days).toBe(366);
    expect(Month.of(2026, 12).contains(day)).toBe(true);
    expect(Year.of(2026).contains(Month.of(2026, 12))).toBe(true);
  });

  it('時間の長さと、時間軸上の区間を区別できる', () => {
    const hour = Hour.of(2026, 12, 18, 16); // ある 1 時間の区間
    const oneHour = Duration.hours(1); // 1 時間という長さ
    expect(hour).toBeInstanceOf(TimeSpan);
    expect(oneHour).not.toBeInstanceOf(TimeSpan);
    expect(hour.equals(oneHour)).toBe(false);
    expect(hour.duration().isSameLength(oneHour)).toBe(true);
    expect('start' in oneHour).toBe(false);
  });

  it('日付なしの時刻を表現できる', () => {
    const six = TimeOfDay.hours(6);
    expect(six.label).toBe('6時');
    expect(six.granularity).toBe('hour');
    expect(six.minute).toBeUndefined(); // 分を勝手に補わない
    expect(six.equals(TimeOfDay.of(6, 0))).toBe(false);
    // 日が決まったら、粒度に応じた区間になる
    expect(six.on(Day.of(2026, 12, 18)).equals(Hour.of(2026, 12, 18, 6))).toBe(true);
    expect(TimeOfDay.of(6, 30).on(Day.of(2026, 12, 18)).equals(Minute.of(2026, 12, 18, 6, 30))).toBe(true);
  });

  it('日付をまたぐ区間を表現できる', () => {
    // 22時から翌日の5時まで。日付が決まっていなくても「翌日」を保てる
    const night = TimeOfDayRange.of(TimeOfDay.hours(22), TimeOfDay.hours(5).onNextDay());
    expect(night.label).toBe('22時〜翌日5時');
    expect(night.crossesMidnight).toBe(true);
    expect(night.duration().isSameLength(Duration.hours(7))).toBe(true);
    // 翌日だと言わなければ、決めつけずに弾く
    expect(() => TimeOfDayRange.of(TimeOfDay.hours(22), TimeOfDay.hours(5))).toThrow(RangeError);

    const placed = night.on(Day.of(2026, 12, 31));
    expect(placed.start.equals(Instant.of(2026, 12, 31, 22))).toBe(true);
    expect(placed.end.equals(Instant.of(2027, 1, 1, 5))).toBe(true);

    // 暦の上の区間も日・月・年をまたげる
    const span = TimeRange.of(Day.of(2026, 12, 30), Day.of(2027, 1, 2));
    expect(span.units('day')).toHaveLength(4);
  });

  it('任意の適切な時間型に概算・明示的な誤差を付与できる', () => {
    expect(Approximate.of(Year.of(2026)).label).toBe('2026年ごろ');
    expect(Approximate.of(Duration.hours(3)).label).toBe('3時間ぐらい');
    expect(Approximate.of(TimeOfDay.hours(6)).label).toBe('6時ごろ');
    expect(Approximate.of(Instant.of(2026, 12, 18, 16, 30)).label).toBe('2026年12月18日16時30分ちょうどごろ');

    const length = Uncertain.of(Duration.hours(1), Duration.minutes(5));
    expect(length.label).toBe('1時間±5分');
    expect(length.lower.label).toBe('55分');
    expect(length.upper.isSameLength(Duration.minutes(65))).toBe(true);

    const time = Uncertain.of(TimeOfDay.hours(15), Duration.minutes(10));
    expect(time.label).toBe('15時±10分');
    expect(time.lower.label).toBe('14時50分');
    expect(time.upper.label).toBe('15時10分');

    const day = Uncertain.of(Day.of(2026, 12, 18), Duration.days(1));
    expect(day.envelope()?.equals(TimeRange.of(Instant.of(2026, 12, 17), Instant.of(2026, 12, 20)))).toBe(true);

    // 元の値は変えない
    const year = Year.of(2026);
    const wrapped = Approximate.of(year);
    expect(wrapped.value).toBe(year);
    expect(year.label).toBe('2026年');
    // 包みは包まない
    expect(() => Approximate.of(wrapped as never)).toThrow(TypeError);
  });

  it('誤差幅の未指定を保持でき、勝手に補完しない', () => {
    const about = Approximate.of(Duration.hours(3));
    expect('margin' in about).toBe(false);
    expect(about.toPlain()).toEqual({ kind: 'approximate', value: { kind: 'duration', hours: 3 } });
    // 幅を言ったものとは別の値
    expect(about.equals(Uncertain.of(Duration.hours(3), Duration.zero))).toBe(false);
    // 粒度と曖昧さは別：「2026年12月」は月の粒度で正確、「ごろ」はそれに足すもの
    expect(Month.of(2026, 12).equals(Approximate.of(Month.of(2026, 12)))).toBe(false);
  });

  it('イベントの開始時刻と継続時間を独立して表現できる', () => {
    // 6時ぐらいから始まって、3時間ぐらい続くイベント
    type ApproximateEventTime = { start: Approximate<TimeOfDay>; duration: Approximate<Duration> };
    const event: ApproximateEventTime = {
      start: Approximate.of(TimeOfDay.hours(6)),
      duration: Approximate.of(Duration.hours(3)),
    };
    expect(event.start.label).toBe('6時ごろ');
    expect(event.duration.label).toBe('3時間ぐらい');
    // 日付も終了時刻も要らない

    // 6時±15分に始まり、3時間±30分続くイベント
    const measured = {
      start: Uncertain.of(TimeOfDay.hours(6), Duration.minutes(15)),
      duration: Uncertain.of(Duration.hours(3), Duration.minutes(30)),
    };
    expect(measured.start.margin.equals(Duration.minutes(15))).toBe(true);
    expect(measured.duration.margin.equals(Duration.minutes(30))).toBe(true);
  });

  it('正確な値と曖昧な値を組み合わせて使用できる', () => {
    type EventTime = { start: TemporalExpression<TimeOfDay>; duration: TemporalExpression<Duration> };
    const event: EventTime = {
      start: TimeOfDay.hours(6),
      duration: Approximate.of(Duration.hours(3)),
    };
    expect(isExact(event.start)).toBe(true);
    expect(isExact(event.duration)).toBe(false);
    expect(exactOf(event.start).label).toBe('6時');
    expect(exactOf(event.duration).label).toBe('3時間');
  });
});
