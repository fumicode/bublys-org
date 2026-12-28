import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { ShiftLeaderRule } from './ShiftLeaderRule.js';
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";

describe('ShiftLeaderRule（責任者の宣言的ルール ＝ ORルール）', () => {
  const june1 = WorkingDay.of(2026, 6, 1);

  const emptySchedule = () =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(2026, 6),
    });

  // 早責: A・B のうち1人が早番に入っていればよい
  const rule = new ShiftLeaderRule({
    key: 'early',
    label: '早責',
    shiftId: 'early',
    leaderStaffIds: ['A', 'B'],
  });

  test('minCount は既定 1', () => {
    expect(rule.minCount).toBe(1);
  });

  test('countOnShift: 担当勤務帯に入っている責任者の数を数える', () => {
    const schedule = emptySchedule()
      .assignShift('A', june1, 'early')
      .assignShift('B', june1, 'middle'); // B は別帯
    expect(rule.countOnShift(schedule, june1, ['early'])).toBe(1);
  });

  test('isSatisfiedOn: 1人でも早番に入っていれば充足', () => {
    const schedule = emptySchedule().assignShift('A', june1, 'early');
    expect(rule.isSatisfiedOn(schedule, june1, ['early'])).toBe(true);
  });

  test('isSatisfiedOn: 誰も早番に入っていなければ非充足（別帯・休み・未定）', () => {
    const schedule = emptySchedule()
      .assignShift('A', june1, 'middle')
      .assignDayOff('B', june1);
    expect(rule.isSatisfiedOn(schedule, june1, ['early'])).toBe(false);
  });

  test('leaderStaffIds が空なら 0 / 非充足', () => {
    const empty = new ShiftLeaderRule({ key: 'x', label: 'x', shiftId: 'early', leaderStaffIds: [] });
    const schedule = emptySchedule().assignShift('A', june1, 'early');
    expect(empty.countOnShift(schedule, june1, ['early'])).toBe(0);
    expect(empty.isSatisfiedOn(schedule, june1, ['early'])).toBe(false);
  });

  test('minCount=2: 2人入って初めて充足', () => {
    const rule2 = new ShiftLeaderRule({
      key: 'early',
      label: '早責',
      shiftId: 'early',
      leaderStaffIds: ['A', 'B'],
      minCount: 2,
    });
    const one = emptySchedule().assignShift('A', june1, 'early');
    expect(rule2.isSatisfiedOn(one, june1, ['early'])).toBe(false);
    const two = one.assignShift('B', june1, 'early');
    expect(rule2.isSatisfiedOn(two, june1, ['early'])).toBe(true);
  });

  test('shiftIds は複数IDの集合でも数えられる（同名勤務帯が複数ID等）', () => {
    const schedule = emptySchedule()
      .assignShift('A', june1, 'early')
      .assignShift('B', june1, 'middle');
    // early と middle の両方を「担当帯」とみなせば A・B とも該当 → 2人
    expect(rule.countOnShift(schedule, june1, ['early', 'middle'])).toBe(2);
  });

  describe('dayTypeFilter（適用日種別）', () => {
    const weekdayRule = rule.withDayTypeFilter('weekday');
    const weekendRule = rule.withDayTypeFilter('weekend');
    const mon = WorkingDay.of(2026, 6, 1);  // 月曜
    const sat = WorkingDay.of(2026, 6, 6);  // 土曜
    const sun = WorkingDay.of(2026, 6, 7);  // 日曜
    const holiday = mon.withHoliday(true);   // 祝日の月曜

    test('withDayTypeFilter で適用日種別を変えた新しいルールを返す', () => {
      expect(weekdayRule.dayTypeFilter).toBe('weekday');
      expect(weekdayRule).not.toBe(rule);
      expect(weekdayRule.withDayTypeFilter('weekday')).toBe(weekdayRule);
    });

    test('weekday ルールは平日にだけ適用される', () => {
      expect(weekdayRule.appliesToDay(emptySchedule(), mon)).toBe(true);
      expect(weekdayRule.appliesToDay(emptySchedule(), sat)).toBe(false);
      expect(weekdayRule.appliesToDay(emptySchedule(), sun)).toBe(false);
      expect(weekdayRule.appliesToDay(emptySchedule(), holiday)).toBe(false);
    });

    test('weekend ルールは土日・祝日にだけ適用される', () => {
      expect(weekendRule.appliesToDay(emptySchedule(), mon)).toBe(false);
      expect(weekendRule.appliesToDay(emptySchedule(), sat)).toBe(true);
      expect(weekendRule.appliesToDay(emptySchedule(), sun)).toBe(true);
      expect(weekendRule.appliesToDay(emptySchedule(), holiday)).toBe(true);
    });

    test('dayTypeFilter 未設定はすべての日に適用される', () => {
      expect(rule.appliesToDay(emptySchedule(), mon)).toBe(true);
      expect(rule.appliesToDay(emptySchedule(), sat)).toBe(true);
      expect(rule.appliesToDay(emptySchedule(), holiday)).toBe(true);
    });

    test('staffed ルールは、必要人数を置いた日にだけ適用される', () => {
      const staffedRule = rule.withDayTypeFilter('staffed');
      const schedule = emptySchedule().setRequired(mon, '早番', 3);
      expect(staffedRule.appliesToDay(schedule, mon)).toBe(true);
      expect(staffedRule.appliesToDay(schedule, sat)).toBe(false);
    });

    test('適用されない日は 0 人でよく、誰もいなくても満たしている', () => {
      expect(weekdayRule.requiredOn(emptySchedule(), sat)).toBe(0);
      expect(weekdayRule.isSatisfiedOn(emptySchedule(), sat, ['early'])).toBe(true);
      expect(weekdayRule.isSatisfiedOn(emptySchedule(), mon, ['early'])).toBe(false);
    });

    test('withDayTypeFilter(undefined) でフィルタを外せる', () => {
      const cleared = weekdayRule.withDayTypeFilter(undefined);
      expect(cleared.dayTypeFilter).toBeUndefined();
      expect(cleared.appliesToDay(emptySchedule(), sat)).toBe(true);
    });
  });
});

describe('ShiftLeaderRule の保存形（担当の勤務帯は id で指す）', () => {
  test('書くのは shiftId', () => {
    const rule = new ShiftLeaderRule({ key: 'early', label: '早責', shiftId: 'early', leaderStaffIds: ['a'] });
    expect(rule.toPlain()).toEqual({ key: 'early', label: '早責', shiftId: 'early', leaderStaffIds: ['a'] });
    expect(ShiftLeaderRule.fromPlain(rule.toPlain()).shiftId).toBe('early');
  });

  test('名前で書かれた古い保存形（shiftName）も読める。書き直すと shiftId になる', () => {
    const old = ShiftLeaderRule.fromPlain({ key: 'early', label: '早責', shiftName: '早番', leaderStaffIds: [] });
    expect(old.shiftId).toBe('早番');
    expect(old.toPlain()).toEqual({ key: 'early', label: '早責', shiftId: '早番', leaderStaffIds: [] });
  });
});
