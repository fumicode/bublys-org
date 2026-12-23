import { CalendarMonthPeriod, StaffPeriodShiftWish, WorkingDay } from '@bublys-org/hotel-shift-puzzle-model';
import { wishMismatchFor } from './ShiftWishConstraint.js';

describe('wishMismatchFor（希望と割当の食い違い判定）', () => {
  const d1 = WorkingDay.of(2026, 6, 1);
  const wish = () =>
    StaffPeriodShiftWish.create({ staffId: 'staff-A', period: CalendarMonthPeriod.of(2026, 6) });

  /** キーの中身は id。人が読む言葉はここで引く */
  const labelOf = (key: string) => ({ 'work:early': '早番', 'day-off': '休み' } as Record<string, string>)[key] ?? key;

  test('希望が無い日は食い違いなし（null）', () => {
    expect(wishMismatchFor(d1, wish(), ['work:early'], labelOf)).toBeNull();
  });

  test('避けたい(×)に一致する割当は食い違い', () => {
    const w = wish().setPreference(d1, 'work:early', 'avoid');
    const result = wishMismatchFor(d1, w, ['work:early'], labelOf);
    expect(result).not.toBeNull();
    expect(result?.assignedText).toBe('早番');
  });

  test('したい(○)があるのに割当がそのどれでもない場合は食い違い', () => {
    const w = wish().setPreference(d1, 'work:early', 'want');
    const result = wishMismatchFor(d1, w, ['day-off'], labelOf);
    expect(result).not.toBeNull();
    expect(result?.wishText).toContain('早番○');
  });

  test('したい(○)に一致する割当は食い違いなし', () => {
    const w = wish().setPreference(d1, 'work:early', 'want');
    expect(wishMismatchFor(d1, w, ['work:early'], labelOf)).toBeNull();
  });
});
