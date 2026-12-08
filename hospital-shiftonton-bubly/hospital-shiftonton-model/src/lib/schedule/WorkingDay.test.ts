import { WorkingDay } from './WorkingDay.js';

describe('WorkingDay（稼働日）', () => {
  test('年・月・日を保持する独自の値オブジェクト', () => {
    const day = WorkingDay.of(2026, 6, 1);
    expect(day.year).toBe(2026);
    expect(day.month).toBe(6);
    expect(day.day).toBe(1);
  });

  test('key は ISO 日付（ゼロ埋め・辞書順ソート可能）', () => {
    expect(WorkingDay.of(2026, 6, 1).key).toBe('2026-06-01');
    expect(WorkingDay.of(2026, 12, 25).key).toBe('2026-12-25');
  });

  test('label は "6/1" 形式', () => {
    expect(WorkingDay.of(2026, 6, 1).label).toBe('6/1');
  });

  test('equals は年月日が一致すれば true', () => {
    expect(WorkingDay.of(2026, 6, 1).equals(WorkingDay.of(2026, 6, 1))).toBe(true);
    expect(WorkingDay.of(2026, 6, 1).equals(WorkingDay.of(2026, 6, 2))).toBe(false);
  });

  test('compareTo で前後を比較できる', () => {
    const d1 = WorkingDay.of(2026, 6, 1);
    const d2 = WorkingDay.of(2026, 6, 2);
    expect(d1.compareTo(d2)).toBe(-1);
    expect(d2.compareTo(d1)).toBe(1);
    expect(d1.compareTo(d1)).toBe(0);
  });

  test('weekday で曜日を取得できる（2026/6/1 は月曜=1）', () => {
    expect(WorkingDay.of(2026, 6, 1).weekday).toBe(1);
  });

  describe('isWeekday / isWeekend / isHoliday', () => {
    test('平日は isWeekday=true, isWeekend=false', () => {
      const mon = WorkingDay.of(2026, 6, 1); // 月曜
      expect(mon.isWeekday).toBe(true);
      expect(mon.isWeekend).toBe(false);
      expect(mon.isHoliday).toBe(false);
    });

    test('土曜は isWeekend=true, isWeekday=false', () => {
      const sat = WorkingDay.of(2026, 6, 6); // 土曜
      expect(sat.isWeekend).toBe(true);
      expect(sat.isWeekday).toBe(false);
    });

    test('日曜は isWeekend=true, isWeekday=false', () => {
      const sun = WorkingDay.of(2026, 6, 7); // 日曜
      expect(sun.isWeekend).toBe(true);
      expect(sun.isWeekday).toBe(false);
    });

    test('祝日フラグ付きの平日は isWeekday=false, isHoliday=true', () => {
      const holiday = WorkingDay.of(2026, 6, 1).withHoliday(true);
      expect(holiday.isHoliday).toBe(true);
      expect(holiday.isWeekday).toBe(false);
      expect(holiday.isWeekend).toBe(false);
    });

    test('withHoliday は不変で、同じ値なら自分自身を返す', () => {
      const day = WorkingDay.of(2026, 6, 1);
      const holiday = day.withHoliday(true);
      expect(holiday).not.toBe(day);
      expect(holiday.withHoliday(true)).toBe(holiday);
      expect(day.withHoliday(false)).toBe(day);
    });
  });
});
