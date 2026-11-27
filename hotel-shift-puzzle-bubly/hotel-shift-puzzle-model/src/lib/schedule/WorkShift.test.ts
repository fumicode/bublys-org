import { WorkShift, createDefaultWorkShifts } from './WorkShift.js';
import { createGovernmentWorkShiftSet } from './WorkShiftSet.js';

describe('WorkShift（勤務帯）', () => {
  test('時・分で開始時刻を指定できる（分は省略可）', () => {
    const early = WorkShift.of('early', '早番', { hour: 7 });
    expect(early.startHour).toBe(7);
    expect(early.startMinuteOfHour).toBe(0);
    expect(early.startTimeLabel).toBe('7:00');
  });

  test('分を指定すると 9:30 のような時刻になる', () => {
    const shift = WorkShift.of('mid', '中番', { hour: 9, minute: 30 });
    expect(shift.start).toEqual({ hour: 9, minute: 30 });
    expect(shift.startTimeLabel).toBe('9:30');
  });

  test('startMinute は 0:00 からの通算分（ソート・計算用）', () => {
    expect(WorkShift.of('a', 'A', { hour: 7 }).startMinute).toBe(420);
    expect(WorkShift.of('b', 'B', { hour: 9, minute: 30 }).startMinute).toBe(570);
  });

  test('rename / changeStart は新しいインスタンスを返す（不変）', () => {
    const base = WorkShift.of('early', '早番', { hour: 7 });

    const renamed = base.rename('朝番');
    expect(renamed.name).toBe('朝番');
    expect(base.name).toBe('早番'); // 元は不変

    const moved = base.changeStart({ hour: 8, minute: 30 });
    expect(moved.startTimeLabel).toBe('8:30');
    expect(base.startTimeLabel).toBe('7:00'); // 元は不変
  });

  test('標準の勤務帯は早番(7:00)/中番(9:00)/遅番(13:00)', () => {
    const shifts = createDefaultWorkShifts();
    expect(shifts.map((s) => [s.name, s.startTimeLabel])).toEqual([
      ['早番', '7:00'],
      ['中番', '9:00'],
      ['遅番', '13:00'],
    ]);
  });

  test('終了時刻を設定できる', () => {
    const s = WorkShift.of('shift-A', 'A勤務', { hour: 8, minute: 0 }, {
      end: { hour: 16, minute: 45 },
    });
    expect(s.endMinute).toBe(16 * 60 + 45);
    expect(s.endHour).toBe(16);
    expect(s.endMinuteOfHour).toBe(45);
    expect(s.end).toEqual({ hour: 16, minute: 45 });
    expect(s.endTimeLabel).toBe('16:45');
  });

  test('終了時刻が未設定なら undefined', () => {
    const s = WorkShift.of('early', '早番', { hour: 7 });
    expect(s.endMinute).toBeUndefined();
    expect(s.end).toBeUndefined();
    expect(s.endTimeLabel).toBeUndefined();
  });

  test('restTallyCategory を設定できる', () => {
    const s = WorkShift.of('shift-H', 'H勤務', { hour: 8, minute: 30 }, {
      restTallyCategory: '週休',
    });
    expect(s.restTallyCategory).toBe('週休');
  });

  test('restTallyCategory が未設定なら undefined', () => {
    const s = WorkShift.of('shift-A', 'A勤務', { hour: 8 });
    expect(s.restTallyCategory).toBeUndefined();
  });
});

describe('行政版の勤務帯セット', () => {
  const set = createGovernmentWorkShiftSet('test');

  test('12種の勤務帯を持つ', () => {
    expect(set.shifts.length).toBe(12);
  });

  test('H勤務は「週休」カテゴリに寄与する', () => {
    const h = set.shifts.find((s) => s.id === 'shift-H')!;
    expect(h.restTallyCategory).toBe('週休');
    expect(h.endMinute).toBe(17 * 60 + 15);
  });

  test('h勤務は「祝・代」カテゴリに寄与する', () => {
    const h = set.shifts.find((s) => s.id === 'shift-h')!;
    expect(h.restTallyCategory).toBe('祝・代');
  });

  test('通常勤務（A/B/E）は休日集計に寄与しない', () => {
    for (const id of ['shift-A', 'shift-B', 'shift-E']) {
      const s = set.shifts.find((sh) => sh.id === id)!;
      expect(s.restTallyCategory).toBeUndefined();
    }
  });

  test('A勤務は 8:00〜16:45', () => {
    const a = set.shifts.find((s) => s.id === 'shift-A')!;
    expect(a.startTimeLabel).toBe('8:00');
    expect(a.endTimeLabel).toBe('16:45');
  });

  test('B勤務は 8:30〜17:15', () => {
    const b = set.shifts.find((s) => s.id === 'shift-B')!;
    expect(b.startTimeLabel).toBe('8:30');
    expect(b.endTimeLabel).toBe('17:15');
  });

  test('時短勤務帯①は 8:30〜15:30', () => {
    const s = set.shifts.find((sh) => sh.id === 'shift-①')!;
    expect(s.startTimeLabel).toBe('8:30');
    expect(s.endTimeLabel).toBe('15:30');
  });
});
