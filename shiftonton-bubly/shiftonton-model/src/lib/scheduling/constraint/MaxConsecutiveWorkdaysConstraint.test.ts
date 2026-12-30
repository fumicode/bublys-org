import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import {
  MaxConsecutiveWorkdaysConstraint,
  MAX_CONSECUTIVE_WORKDAYS,
} from './MaxConsecutiveWorkdaysConstraint.js';
import { PrecedingPeriodTail } from "../schedule/PrecedingPeriodTail.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";

describe('MaxConsecutiveWorkdaysConstraint（連勤上限制約）の使い方', () => {
  const YEAR = 2026;
  const MONTH = 6; // 30日まで
  const SHIFT = 'early';

  /** 全セル未定の空き勤務表 */
  const emptySchedule = () =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(YEAR, MONTH),
    });

  const day = (d: number) => WorkingDay.of(YEAR, MONTH, d);

  /** staff を [from, to] 日の範囲すべて出勤にする */
  const workRange = (
    schedule: SchedulingTable,
    staffId: string,
    from: number,
    to: number
  ): SchedulingTable => {
    let s = schedule;
    for (let d = from; d <= to; d++) {
      s = s.assignShift(staffId, day(d), SHIFT);
    }
    return s;
  };

  const check = (schedule: SchedulingTable, max = 5) =>
    new MaxConsecutiveWorkdaysConstraint(max).check(schedule);

  test('上限ちょうど（5連勤）は違反にならない', () => {
    const s = workRange(emptySchedule(), 'staff-A', 1, 5);
    expect(check(s)).toEqual([]);
  });

  test('6連勤は違反1件。違反範囲は連勤全体（6日）', () => {
    const s = workRange(emptySchedule(), 'staff-A', 1, 6);
    const violations = check(s);

    expect(violations).toHaveLength(1);
    const v = violations[0];
    expect(v.constraintType).toBe(MAX_CONSECUTIVE_WORKDAYS);
    expect(v.staffId).toBe('staff-A');
    expect(v.days.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(v.message).toContain('6連勤');
    expect(v.message).toContain('上限5');
  });

  test('休みが連勤を区切る（5連勤+休み+5連勤 は違反なし）', () => {
    let s = workRange(emptySchedule(), 'staff-A', 1, 5);
    s = s.assignDayOff('staff-A', day(6));
    s = workRange(s, 'staff-A', 7, 11);
    expect(check(s)).toEqual([]);
  });

  test('未定（割当なし）も連勤を区切る', () => {
    // 1-5 出勤、6 は未定（割当なし）、7-11 出勤 → どちらも5連勤で違反なし
    let s = workRange(emptySchedule(), 'staff-A', 1, 5);
    s = workRange(s, 'staff-A', 7, 11);
    expect(check(s)).toEqual([]);
  });

  test('連勤区間が2つあればそれぞれ違反として返る', () => {
    let s = workRange(emptySchedule(), 'staff-A', 1, 6); // 6連勤
    s = s.assignDayOff('staff-A', day(7));
    s = workRange(s, 'staff-A', 8, 14); // 7連勤
    const violations = check(s);

    expect(violations).toHaveLength(2);
    expect(violations.map((v) => v.days.length).sort()).toEqual([6, 7]);
  });

  test('月末で終わる連勤も検出する（26〜30日の…手前から）', () => {
    const s = workRange(emptySchedule(), 'staff-A', 24, 30); // 7連勤
    const violations = check(s);
    expect(violations).toHaveLength(1);
    expect(violations[0].days.map((d) => d.day)).toEqual([24, 25, 26, 27, 28, 29, 30]);
  });

  test('スタッフごとに独立して判定する', () => {
    let s = workRange(emptySchedule(), 'staff-A', 1, 6); // 違反
    s = workRange(s, 'staff-B', 1, 5); // セーフ
    const violations = check(s);
    expect(violations).toHaveLength(1);
    expect(violations[0].staffId).toBe('staff-A');
  });

  test('上限を変えられる（max=3 なら4連勤で違反）', () => {
    const s = workRange(emptySchedule(), 'staff-A', 1, 4);
    expect(check(s, 5)).toEqual([]);
    expect(check(s, 3)).toHaveLength(1);
  });
});

describe('SchedulingTable.checkConstraints（制約の注入）', () => {
  const baseSchedule = () =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(2026, 6),
    });

  const workRange = (
    s: SchedulingTable,
    staffId: string,
    from: number,
    to: number
  ) => {
    let next = s;
    for (let d = from; d <= to; d++) {
      next = next.assignShift(staffId, WorkingDay.of(2026, 6, d), 'early');
    }
    return next;
  };

  test('注入した制約すべてでチェックし、違反をまとめて返す', () => {
    const s = workRange(baseSchedule(), 'staff-A', 1, 6);
    const violations = s.checkConstraints([
      new MaxConsecutiveWorkdaysConstraint(5),
    ]);
    expect(violations).toHaveLength(1);
  });

  test('制約が空なら違反も空', () => {
    const s = workRange(baseSchedule(), 'staff-A', 1, 10);
    expect(s.checkConstraints([])).toEqual([]);
  });

  test('checkConstraints は state を変えない（不変）', () => {
    const s = workRange(baseSchedule(), 'staff-A', 1, 6);
    const before = s.toPlain();
    s.checkConstraints([new MaxConsecutiveWorkdaysConstraint(5)]);
    expect(s.toPlain()).toEqual(before);
  });
});

describe('MaxConsecutiveWorkdaysConstraint：前月とつないだとき（月跨ぎ）', () => {
  const YEAR = 2026;
  const MONTH = 6;
  const SHIFT = 'early';
  const emptySchedule = () =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(YEAR, MONTH),
    });
  const day = (d: number) => WorkingDay.of(YEAR, MONTH, d);
  const workRange = (
    schedule: SchedulingTable,
    staffId: string,
    from: number,
    to: number
  ) => {
    let s = schedule;
    for (let d = from; d <= to; d++) s = s.assignShift(staffId, day(d), SHIFT);
    return s;
  };
  const check = (schedule: SchedulingTable, max = 5) =>
    new MaxConsecutiveWorkdaysConstraint(max).check(schedule);

  /** 前月（5月）の末尾 workDays 日を出勤にした確定版から写し取る */
  const tailWorking = (staffId: string, workDays: number) => {
    let may = SchedulingTable.create({
      id: 'may',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(YEAR, 5),
    });
    for (let d = 31; d > 31 - workDays; d--) {
      may = may.assignShift(staffId, WorkingDay.of(YEAR, 5, d), SHIFT);
    }
    may = may.assignDayOff(staffId, WorkingDay.of(YEAR, 5, 31 - workDays));
    return PrecedingPeriodTail.capture({
      source: { scheduleId: 'may', worldLineNodeId: 'n' },
      stars: [],
      schedule: may,
      shiftNameOf: () => '早番',
      length: 7,
    });
  };

  test('前月末の4連勤＋今月1〜2日の出勤は6連勤として違反。範囲は今月側の日だけ', () => {
    const s = workRange(
      emptySchedule().withPrecedingTail(tailWorking('staff-A', 4)),
      'staff-A',
      1,
      2
    );
    const violations = check(s);

    expect(violations).toHaveLength(1);
    expect(violations[0].days.map((d) => d.day)).toEqual([1, 2]);
    expect(violations[0].message).toBe('前月から続いて6連勤（上限5連勤）');
  });

  test('合わせて上限ちょうどなら違反にならない', () => {
    const s = workRange(
      emptySchedule().withPrecedingTail(tailWorking('staff-A', 4)),
      'staff-A',
      1,
      1
    );
    expect(check(s)).toEqual([]);
  });

  test('今月1日が休みなら、前月の連勤は持ち越さない', () => {
    let s = emptySchedule()
      .withPrecedingTail(tailWorking('staff-A', 5))
      .assignDayOff('staff-A', day(1));
    s = workRange(s, 'staff-A', 2, 6);
    expect(check(s)).toEqual([]);
  });

  test('前月の中だけで上限を超えていた連勤は、今月には出さない', () => {
    const s = emptySchedule()
      .withPrecedingTail(tailWorking('staff-A', 7))
      .assignDayOff('staff-A', day(1));
    expect(check(s)).toEqual([]);
  });

  test('持ち越すのは同じ人の末尾だけ（前月に居ない人は今月1日から数える）', () => {
    const s = workRange(
      emptySchedule().withPrecedingTail(tailWorking('staff-A', 5)),
      'staff-B',
      1,
      5
    );
    expect(check(s)).toEqual([]);
  });
});

describe('MaxConsecutiveWorkdaysConstraint：前月を丸ごと写したとき（#233）', () => {
  const YEAR = 2026;
  const MONTH = 6;
  const SHIFT = 'early';
  const emptySchedule = () =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(YEAR, MONTH),
    });
  const day = (d: number) => WorkingDay.of(YEAR, MONTH, d);
  const workRange = (
    schedule: SchedulingTable,
    staffId: string,
    from: number,
    to: number
  ) => {
    let s = schedule;
    for (let d = from; d <= to; d++) s = s.assignShift(staffId, day(d), SHIFT);
    return s;
  };
  const check = (schedule: SchedulingTable, max = 5) =>
    new MaxConsecutiveWorkdaysConstraint(max).check(schedule);

  /** 前月（5月）を丸ごと出勤にして全日写し取る */
  const fullMonthTail = (staffId: string) => {
    let may = SchedulingTable.create({
      id: 'may',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(YEAR, 5),
    });
    for (let d = 1; d <= 31; d++) {
      may = may.assignShift(staffId, WorkingDay.of(YEAR, 5, d), SHIFT);
    }
    return PrecedingPeriodTail.capture({
      source: { scheduleId: 'may', worldLineNodeId: 'n' },
      stars: [],
      schedule: may,
      shiftNameOf: () => '早番',
      length: 31,
    });
  };

  test('前月を丸ごと出勤＋今月1日出勤で、メッセージに「以上」が付く', () => {
    const tail = fullMonthTail('staff-A');
    expect(tail.trailingWorkdays('staff-A')).toBe(31);
    expect(tail.days.length).toBe(31);

    const s = workRange(
      emptySchedule().withPrecedingTail(tail),
      'staff-A',
      1,
      1
    );
    const violations = check(s);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toContain('32連勤以上');
    expect(violations[0].summary).toContain('32連勤以上');
  });

  test('前月の途中に休みがあれば「以上」は付かない', () => {
    let may = SchedulingTable.create({
      id: 'may',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(YEAR, 5),
    });
    for (let d = 1; d <= 31; d++) {
      may = may.assignShift('staff-A', WorkingDay.of(YEAR, 5, d), SHIFT);
    }
    may = may.assignDayOff('staff-A', WorkingDay.of(YEAR, 5, 1));
    const tail = PrecedingPeriodTail.capture({
      source: { scheduleId: 'may', worldLineNodeId: 'n' },
      stars: [],
      schedule: may,
      shiftNameOf: () => '早番',
      length: 31,
    });

    const s = workRange(
      emptySchedule().withPrecedingTail(tail),
      'staff-A',
      1,
      1
    );
    const violations = check(s);

    expect(violations).toHaveLength(1);
    // 5/2〜5/31 の 30連勤 + 6/1 = 31連勤（前月に休みがあるので正確に数えられる）
    expect(violations[0].message).toContain('31連勤（');
    expect(violations[0].message).not.toContain('以上');
  });

  test('上限を上げても、丸ごと写した前月があれば違反を見逃さない（#233 の本丸）', () => {
    const tail = fullMonthTail('staff-A');

    // 前月31日全出勤 + 今月1〜10日出勤 → 上限9にしても違反を検出
    const s = workRange(
      emptySchedule().withPrecedingTail(tail),
      'staff-A',
      1,
      10
    );
    const violations = check(s, 9);

    expect(violations).toHaveLength(1);
    expect(violations[0].message).toContain('41連勤以上');
  });
});
