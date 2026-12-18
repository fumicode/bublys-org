import {
  CalendarUnit, Century, Day, Decade, Duration, GRANULARITIES, Hour, Instant, Month, Quarter, TimeOfDay,
  TimeRange, Week, Year,
} from '../index.js';

describe('暦の単位', () => {
  it('世紀は (n-1)×100+1 年から、年代は下 1 桁 0 の年から', () => {
    expect(Century.of(21).start.equals(Instant.of(2001))).toBe(true);
    expect(Century.of(21).end.equals(Instant.of(2101))).toBe(true);
    expect(Century.containing(Instant.of(2000, 12, 31)).century).toBe(20);
    expect(Decade.of(2026).startYear).toBe(2020);
    expect(Decade.of(2020).end.equals(Instant.of(2030))).toBe(true);
    // 年代は世紀に収まるとは限らない
    expect(Decade.of(2000).enclosing('century')).toBeUndefined();
    expect(Decade.of(2020).enclosing('century')?.label).toBe('21世紀');
  });

  it('週は ISO 8601（月曜始まり、1月4日を含む週が第 1 週）', () => {
    const week = Week.containing(Instant.of(2026, 12, 18));
    expect(week.label).toBe('2026年第51週');
    expect(week.days().map((d) => d.label)).toEqual([
      '2026年12月14日', '2026年12月15日', '2026年12月16日', '2026年12月17日',
      '2026年12月18日', '2026年12月19日', '2026年12月20日',
    ]);
    expect(Day.of(2026, 12, 18).dayOfWeekLabel).toBe('金');
    // 週年は暦の年とずれる
    expect(Week.containing(Instant.of(2027, 1, 1)).label).toBe('2026年第53週');
    expect(Week.containing(Instant.of(2024, 12, 30)).label).toBe('2025年第1週');
    expect(() => Week.of(2025, 53)).toThrow(RangeError);
    // 週は月に収まらないことがある
    expect(Week.of(2026, 49).enclosing('month')).toBeUndefined(); // 11/30〜12/6
    expect(Week.of(2026, 51).enclosing('month')?.label).toBe('2026年12月');
  });

  it('前後へずらす（自分の粒度で）', () => {
    expect(Month.of(2026, 12).next().label).toBe('2027年1月');
    expect(Day.of(2026, 3, 1).previous().label).toBe('2026年2月28日');
    expect(Quarter.of(2026, 4).shift(2).label).toBe('2027年第2四半期');
    expect(Century.of(21).previous().label).toBe('20世紀');
    expect(Week.of(2026, 53).next().label).toBe('2027年第1週');
    for (const g of GRANULARITIES) {
      const unit = CalendarUnit.containing(g, Instant.of(2026, 12, 18, 16, 30, 25, 123));
      expect(unit.next().start.equals(unit.end)).toBe(true); // 隙間も重なりも無い
      expect(unit.next().previous().equals(unit)).toBe(true);
    }
  });

  it('別の粒度の歩幅でずらす（粒度は変わらない）', () => {
    const day = Day.of(2026, 12, 18);
    expect(day.shiftBy(1, 'month').label).toBe('2027年1月18日');
    expect(day.shiftBy(-1, 'year').label).toBe('2025年12月18日');
    expect(day.shiftBy(1, 'week').label).toBe('2026年12月25日');
    expect(day.shiftBy(1, 'century').label).toBe('2126年12月18日');
    // 日が無ければ月末に寄せる
    expect(Day.of(2026, 1, 31).shiftBy(1, 'month').label).toBe('2026年2月28日');
    expect(Hour.of(2026, 12, 18, 16).shiftBy(1, 'day').label).toBe('2026年12月19日16時台');
  });

  it('粒度を変える', () => {
    const day = Day.of(2026, 12, 18);
    expect(day.to('month').label).toBe('2026年12月');
    expect(day.to('quarter').label).toBe('2026年第4四半期');
    expect(day.to('century').label).toBe('21世紀');
    expect(Month.of(2026, 12).to('day').label).toBe('2026年12月1日');
    expect(Month.of(2026, 12).last('day').label).toBe('2026年12月31日');
    expect(Year.of(2026).months()).toHaveLength(12);
    expect(Month.of(2024, 2).days()).toHaveLength(29);
    expect(Day.of(2026, 12, 18).hours()).toHaveLength(24);
    // 月を週に割ると、端の週ははみ出す
    const weeks = Month.of(2026, 12).units('week');
    expect(weeks).toHaveLength(5);
    expect(Month.of(2026, 12).contains(weeks[0])).toBe(false);
    // 際限なく割らない
    expect(() => Century.of(21).units('minute')).toThrow(RangeError);
  });

  it('実在しない日付は作れない（丸めない）', () => {
    expect(() => Day.of(2026, 2, 30)).toThrow(RangeError);
    expect(() => Month.of(2026, 13)).toThrow(RangeError);
    expect(() => Hour.of(2026, 12, 18, 24)).toThrow(RangeError);
    expect(() => Year.of(0)).toThrow(RangeError);
    expect(Year.of(99).start.fields.year).toBe(99); // 1999 年にならない
  });
});

describe('任意の区間', () => {
  it('端は言われた粒度のまま持ち、暦の単位なら全体が入る', () => {
    const span = TimeRange.of(Day.of(2026, 12, 18), Day.of(2026, 12, 20));
    expect(span.label).toBe('2026年12月18日〜2026年12月20日');
    expect(span.from).toBeInstanceOf(Day);
    expect(span.end.equals(Instant.of(2026, 12, 21))).toBe(true);
    expect(span.duration().isSameLength(Duration.days(3))).toBe(true);
    expect(span.contains(Day.of(2026, 12, 19))).toBe(true);
    expect(span.overlaps(Month.of(2027, 1))).toBe(false);
    expect(span.intersection(TimeRange.of(Day.of(2026, 12, 20), Day.of(2026, 12, 25)))?.duration().days).toBe(1);
    expect(() => TimeRange.of(Day.of(2026, 12, 20), Day.of(2026, 12, 18))).toThrow(RangeError);
  });
});

describe('長さ', () => {
  it('言われた単位のまま持つ', () => {
    expect(Duration.minutes(90).label).toBe('90分');
    expect(Duration.minutes(90).equals(Duration.of({ hours: 1, minutes: 30 }))).toBe(false);
    expect(Duration.minutes(90).isSameLength(Duration.of({ hours: 1, minutes: 30 }))).toBe(true);
    expect(Duration.minutes(90).balanced().label).toBe('1時間30分');
    expect(Duration.days(2).label).toBe('2日間');
    expect(Duration.of({ years: 1, months: 2 }).label).toBe('1年2か月');
  });

  it('暦しだいの長さと固定の長さを区別する', () => {
    expect(Duration.months(1).isCalendarDependent).toBe(true);
    expect(Duration.weeks(1).isFixed).toBe(true);
    expect(() => Duration.months(1).toMilliseconds()).toThrow(TypeError);
    expect(Duration.ofGranularity(1, 'quarter').equals(Duration.months(3))).toBe(true);
    // 時点には暦の上で足せる
    expect(Instant.of(2026, 1, 31).plus(Duration.months(1)).equals(Instant.of(2026, 2, 28))).toBe(true);
    expect(Instant.of(2026, 12, 18).until(Instant.of(2026, 12, 20, 6)).label).toBe('2日6時間');
  });
});

describe('日付なしの時刻', () => {
  it('ずらす・粒度を変える', () => {
    const t = TimeOfDay.hours(23);
    expect(t.shift(2).label).toBe('翌日1時');
    expect(t.shift(30, 'minute').label).toBe('23時30分');
    expect(t.plus(Duration.minutes(90)).label).toBe('翌日0時30分');
    expect(TimeOfDay.of(6, 30).truncate('hour').label).toBe('6時');
    expect(TimeOfDay.hours(6).refine('second').label).toBe('6時0分0秒');
    expect(TimeOfDay.hours(5).onNextDay().on(Day.of(2026, 12, 31)).label).toBe('2027年1月1日5時台');
  });
});

describe('Date との行き来', () => {
  it('どの壁時計として読むかを名指しする', () => {
    const date = new Date(2026, 11, 18, 16, 30, 25, 123);
    const local = Instant.fromDate(date, 'local');
    expect(local.fields).toMatchObject({ year: 2026, month: 12, day: 18, hour: 16, minute: 30 });
    expect(local.toDate('local').getTime()).toBe(date.getTime());
    const utc = Instant.fromDate(new Date(Date.UTC(2026, 11, 18, 7, 30)), 'utc');
    expect(utc.equals(Instant.of(2026, 12, 18, 7, 30))).toBe(true);
    expect(Day.containing(local).label).toBe('2026年12月18日');
  });
});
