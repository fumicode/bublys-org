import { RequiredStaffing } from './RequiredStaffing.js';
import { WorkingDay } from "../../period/WorkingDay.js";

describe('RequiredStaffing（必要スタッフ数）の使い方', () => {
  const d1 = WorkingDay.of(2026, 6, 1);
  const d2 = WorkingDay.of(2026, 6, 2);

  test('uniform は指定の全稼働日に同じ必要人数を設定する', () => {
    const req = RequiredStaffing.uniform([d1, d2], { 早番: 2, 遅番: 1 });
    expect(req.requiredFor(d1, '早番')).toBe(2);
    expect(req.requiredFor(d2, '遅番')).toBe(1);
    expect(req.requiredFor(d1, '中番')).toBe(0); // 未設定は0
  });

  test('requiredOn はその日の必要人数マップを返す', () => {
    const req = RequiredStaffing.uniform([d1], { 早番: 2, 中番: 1 });
    expect(req.requiredOn(d1)).toEqual({ 早番: 2, 中番: 1 });
    expect(req.requiredOn(d2)).toEqual({}); // 未設定は空
  });

  test('setRequired は不変。count<=0 は設定を取り除く', () => {
    const base = RequiredStaffing.uniform([d1], { 早番: 2 });

    const more = base.setRequired(d1, '中番', 3);
    expect(more.requiredFor(d1, '中番')).toBe(3);
    expect(base.requiredFor(d1, '中番')).toBe(0); // 元は不変

    const cleared = more.setRequired(d1, '早番', 0);
    expect(cleared.requiredFor(d1, '早番')).toBe(0);
    expect(cleared.requiredFor(d1, '中番')).toBe(3); // 他は残る
  });

  test('setRequiredForDays は複数日にまとめて設定する（不変）', () => {
    const base = RequiredStaffing.empty();
    const set = base.setRequiredForDays([d1, d2], '早番', 2);
    expect(set.requiredFor(d1, '早番')).toBe(2);
    expect(set.requiredFor(d2, '早番')).toBe(2);
    expect(base.requiredFor(d1, '早番')).toBe(0); // 元は不変

    // 0 でまとめて取り除く
    const cleared = set.setRequiredForDays([d1, d2], '早番', 0);
    expect(cleared.requiredFor(d1, '早番')).toBe(0);
    expect(cleared.requiredFor(d2, '早番')).toBe(0);
  });

  test('toPlain / fromPlain でラウンドトリップできる', () => {
    const req = RequiredStaffing.uniform([d1, d2], { 早番: 2, 中番: 1 });
    const restored = RequiredStaffing.fromPlain(req.toPlain());
    expect(restored.toPlain()).toEqual(req.toPlain());
    expect(() => JSON.stringify(req.toPlain())).not.toThrow();
  });

  test('fromPlain(undefined) は空（旧スキーマ・未設定に強い）', () => {
    const req = RequiredStaffing.fromPlain(undefined);
    expect(req.requiredFor(d1, '早番')).toBe(0);
  });
});

describe('RequiredStaffing.fromDayTypePatterns', () => {
  // 2026-07-06 = Mon, 07-07 = Tue, 07-11 = Sat, 07-12 = Sun
  const mon = WorkingDay.of(2026, 7, 6);
  const tue = WorkingDay.of(2026, 7, 7);
  const sat = WorkingDay.of(2026, 7, 11);
  const sun = WorkingDay.of(2026, 7, 12);

  const weekday = { '日勤': 12, '準夜': 3, '深夜': 3 };
  const weekend = { '日勤': 5, '準夜': 3, '深夜': 3 };

  test('平日には weekday パターン、土日には weekend パターンを適用する', () => {
    const rs = RequiredStaffing.fromDayTypePatterns(
      [mon, tue, sat, sun],
      { weekday, weekend },
    );

    expect(rs.requiredFor(mon, '日勤')).toBe(12);
    expect(rs.requiredFor(sat, '日勤')).toBe(5);
    expect(rs.requiredFor(sun, '日勤')).toBe(5);
    expect(rs.requiredFor(mon, '準夜')).toBe(3);
  });

  test('holidays に含まれる平日は休日扱いになる', () => {
    const holidays = new Set(['2026-07-06']); // Mon を祝日扱い
    const rs = RequiredStaffing.fromDayTypePatterns(
      [mon, tue],
      { weekday, weekend },
      holidays,
    );

    expect(rs.requiredFor(mon, '日勤')).toBe(5);  // 祝日 → weekend
    expect(rs.requiredFor(tue, '日勤')).toBe(12); // 通常の平日
  });

  test('空の日リストなら空の RequiredStaffing を返す', () => {
    const rs = RequiredStaffing.fromDayTypePatterns([], { weekday, weekend });
    expect(rs.state.byDay).toEqual({});
  });
});
