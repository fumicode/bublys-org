import { SchedulingTable, type ShiftCell } from "../schedule/SchedulingTable.js";
import { RequiredStaffing } from "../schedule/RequiredStaffing.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { createDefaultAttendanceKindSet } from "../../attendance/AttendanceKindSet.js";
import { ConstraintSet } from './ConstraintSet.js';
import { ShiftLeaderRule } from './ShiftLeaderRule.js';
import { computeConstraintDelta } from './ConstraintDelta.js';
import { introducesViolation } from './placementCheck.js';
import type { ScheduleConstraint } from './ScheduleConstraint.js';
import { PrecedingPeriodTail } from "../schedule/PrecedingPeriodTail.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";

describe('introducesViolation（そのセルにその値を置くと、新しい違反が出るか）', () => {
  const workShifts = createDefaultAttendanceKindSet("test").workKinds(); // 早番 early / 中番 middle / 遅番 late
  const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
  const shiftIdsOf = (name: string) =>
    workShifts.filter((w) => w.name === name).map((w) => w.id);
  const sources = { shiftIdsOf, shiftNameById };
  const day = (d: number) => WorkingDay.of(2026, 6, d);
  const early: ShiftCell = { kind: 'work', shiftId: 'early' };
  const middle: ShiftCell = { kind: 'work', shiftId: 'middle' };
  const late: ShiftCell = { kind: 'work', shiftId: 'late' };
  const off: ShiftCell = { kind: 'day-off' };

  const emptySchedule = (required?: RequiredStaffing) =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(2026, 6),
      requiredStaffing: required,
    });

  /** 既定の勤務間インターバル：遅番の翌日は早番・中番に入れない */
  const lateAfter = ConstraintSet.empty('sched-1').allConstraints(sources);

  describe('遅番明け', () => {
    const base = emptySchedule().assignShift('s1', day(1), 'late');

    test('遅番の翌日に早番・中番は置けない', () => {
      expect(introducesViolation(base, lateAfter, 's1', day(2), early)).toBe(true);
      expect(introducesViolation(base, lateAfter, 's1', day(2), middle)).toBe(true);
    });

    test('遅番の翌日でも、遅番と休みは置ける', () => {
      expect(introducesViolation(base, lateAfter, 's1', day(2), late)).toBe(false);
      expect(introducesViolation(base, lateAfter, 's1', day(2), off)).toBe(false);
    });

    test('翌日の早番につながる前日にも、遅番は置けない（前後どちら向きでも見る）', () => {
      const s = emptySchedule().assignShift('s1', day(5), 'early');
      expect(introducesViolation(s, lateAfter, 's1', day(4), late)).toBe(true);
    });

    test('他のスタッフには関係ない', () => {
      expect(introducesViolation(base, lateAfter, 's2', day(2), early)).toBe(false);
    });
  });

  test('「まだ足りない」を表す制約（必要人数・責任者）は、空きを埋めるのを妨げない', () => {
    const required = RequiredStaffing.uniform([day(1)], { 早番: 3 });
    const set = ConstraintSet.empty('sched-1').addRule(
      new ShiftLeaderRule({
        key: 'early',
        label: '早責',
        shiftId: 'early',
        leaderStaffIds: ['L1'],
        minCount: 1,
      })
    );
    const schedule = emptySchedule(required);
    const constraints = set.allConstraints(sources);

    // 必要人数も責任者も不足したままだが、それは置く前からある違反なので新しい違反ではない
    expect(introducesViolation(schedule, constraints, 's1', day(1), early)).toBe(false);
  });

  /**
   * ★ 制約の scope で勤務表を絞っても、盤面全体で判定したのと同じ答えになる。
   *
   * 絞り込みは重さ対策で、答えを変えてはいけない。制約が宣言した scope を信じて絞るので、
   * ここが崩れると「候補集合では置けるのに自動シフトは避ける」（またはその逆）が静かに起きる。
   */
  test('★ scope で絞った判定は、盤面全体で判定したのと同じ答えになる', () => {
    const staffIds = ['s1', 's2', 's3'];
    const required = RequiredStaffing.uniform(emptySchedule().workingDays(), {
      早番: 1,
      遅番: 1,
    });
    const set = ConstraintSet.empty('sched-1')
      .withMaxConsecutiveWorkdays(3)
      .withMinMonthlyDayOff(12)
      .withMaxDayOffPerDay(1)
      .addRule(
        new ShiftLeaderRule({
          key: 'early',
          label: '早責',
          shiftId: 'early',
          leaderStaffIds: ['s1', 's2'],
          minCount: 1,
        })
      );
    const constraints: ScheduleConstraint[] = set.allConstraints(sources);

    // 決定的に、出勤・休み・未定が混ざった盤面を作る
    const pattern: (ShiftCell | undefined)[] = [early, late, middle, off, undefined, early, undefined];
    let schedule = emptySchedule(required);
    staffIds.forEach((staffId, i) => {
      for (const d of schedule.workingDays()) {
        const cell = pattern[(d.day + i * 2) % pattern.length];
        if (cell) schedule = schedule.setCell(staffId, d, cell);
      }
    });

    const boardAnswer = (staffId: string, d: WorkingDay, cell: ShiftCell) =>
      computeConstraintDelta(
        schedule.checkConstraints(constraints),
        schedule.setCell(staffId, d, cell).checkConstraints(constraints)
      ).newlyViolated.length > 0;

    let blocked = 0;
    let allowed = 0;
    for (const staffId of staffIds) {
      for (const d of schedule.workingDays()) {
        if (!schedule.isUndecided(staffId, d)) continue;
        for (const cell of [early, middle, late, off]) {
          const expected = boardAnswer(staffId, d, cell);
          expect([staffId, d.key, cell, introducesViolation(schedule, constraints, staffId, d, cell)])
            .toEqual([staffId, d.key, cell, expected]);
          if (expected) blocked++;
          else allowed++;
        }
      }
    }
    // どちらの答えも十分に出る盤面で比べている（恒真にならないように）
    expect(blocked).toBeGreaterThan(10);
    expect(allowed).toBeGreaterThan(10);
  });
});

describe('introducesViolation：前月とつないだとき（月跨ぎ）', () => {
  const workShifts = createDefaultAttendanceKindSet("test").workKinds();
  const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
  const shiftIdsOf = (name: string) =>
    workShifts.filter((w) => w.name === name).map((w) => w.id);
  const lateAfter = ConstraintSet.empty('sched-1').allConstraints({ shiftIdsOf, shiftNameById });
  const june1 = WorkingDay.of(2026, 6, 1);
  const early: ShiftCell = { kind: 'work', shiftId: 'early' };

  const june = () =>
    SchedulingTable.create({ id: 'sched-1', storeId: 'store-1', period: CalendarMonthPeriod.of(2026, 6) });
  const tailEndingWithLate = PrecedingPeriodTail.capture({
    source: { scheduleId: 'may', worldLineNodeId: 'n' },
    stars: [],
    schedule: SchedulingTable.create({ id: 'may', storeId: 'store-1', period: CalendarMonthPeriod.of(2026, 5) })
      .assignShift('s1', WorkingDay.of(2026, 5, 31), 'late'),
    shiftNameOf: () => '遅番',
    length: 7,
  });

  test('前月末日が遅番なら、今月1日に早番は置けない', () => {
    expect(introducesViolation(june().withPrecedingTail(tailEndingWithLate), lateAfter, 's1', june1, early)).toBe(true);
  });

  test('同じ割当でも、末尾の有無で答えが変わる（判定のキャッシュを末尾ごとに分ける）', () => {
    // 先に「つないでいない」答えを覚えさせてから、つないだ勤務表で訊く
    expect(introducesViolation(june(), lateAfter, 's1', june1, early)).toBe(false);
    expect(introducesViolation(june().withPrecedingTail(tailEndingWithLate), lateAfter, 's1', june1, early)).toBe(true);
  });
});
