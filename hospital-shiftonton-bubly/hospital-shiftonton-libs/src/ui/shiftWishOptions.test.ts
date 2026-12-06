import { CalendarMonthPeriod, StaffMonthlyShiftWish, WorkingDay } from '@bublys-org/hospital-shiftonton-model';
import {
  dayOffWishKey,
  isBlockedByDayOff,
  isDayOffChosen,
  toggleWishInput,
  wishMarkOf,
  workWishKey,
} from './shiftWishOptions.js';

describe('シフト希望の入力ルール（休暇区分と勤務帯の希望は排他・後勝ち）', () => {
  const d1 = WorkingDay.of(2026, 6, 1);
  const d2 = WorkingDay.of(2026, 6, 2);
  const early = workWishKey('早番');
  const middle = workWishKey('中番');
  const late = workWishKey('遅番');
  const weekly = dayOffWishKey('週休');
  const annual = dayOffWishKey('年休');
  /** 入力表に並ぶ全オプション（週休・年休 + 早番・中番・遅番） */
  const OPTION_KEYS = [weekly, annual, early, middle, late];
  /** クリック1回ぶん */
  const click = (
    w: StaffMonthlyShiftWish,
    day: WorkingDay,
    key: string
  ): StaffMonthlyShiftWish => toggleWishInput(w, day, key, OPTION_KEYS);
  const empty = () =>
    StaffMonthlyShiftWish.create({ staffId: 'staff-A', period: CalendarMonthPeriod.of(2026, 6) });

  describe('wishMarkOf（表示する1文字）', () => {
    test('休暇区分は「休」・勤務帯は ×（入れない）と ○（入りたい）', () => {
      expect(wishMarkOf(weekly, 'want')).toBe('休');
      expect(wishMarkOf(early, 'avoid')).toBe('×');
      expect(wishMarkOf(early, 'want')).toBe('○');
    });
  });

  describe('toggleWishInput（1クリック）', () => {
    test('休暇区分列は 空 → 休（want）→ 空 を往復する', () => {
      const chosen = click(empty(), d1, weekly);
      expect(chosen.preferenceFor(d1, weekly)).toBe('want');

      const cleared = click(chosen, d1, weekly);
      expect(cleared.preferenceFor(d1, weekly)).toBeUndefined();
      expect(cleared.isEmptyOn(d1)).toBe(true);
    });

    test('勤務帯列は 空 → ×（avoid）→ ○（want）→ 空 と一巡する', () => {
      const avoided = click(empty(), d1, early);
      expect(avoided.preferenceFor(d1, early)).toBe('avoid');

      const wanted = click(avoided, d1, early);
      expect(wanted.preferenceFor(d1, early)).toBe('want');

      const cleared = click(wanted, d1, early);
      expect(cleared.preferenceFor(d1, early)).toBeUndefined();
      expect(cleared.isEmptyOn(d1)).toBe(true);
    });

    test('勤務帯○は同じ日に複数入れられる（どの帯でもいい＝候補が複数）', () => {
      const w = [early, early, middle, middle].reduce(
        (acc, key) => click(acc, d1, key),
        empty()
      );
      expect(w.preferenceFor(d1, early)).toBe('want');
      expect(w.preferenceFor(d1, middle)).toBe('want');
    });

    test('勤務帯×は同じ日に複数入れられる（入れない帯が複数あるだけ）', () => {
      const w = click(click(empty(), d1, early), d1, late);
      expect(w.preferenceFor(d1, early)).toBe('avoid');
      expect(w.preferenceFor(d1, late)).toBe('avoid');
    });

    test('休暇区分を入れると、その日の勤務帯の希望（×も○も）はすべて消える（後勝ち）', () => {
      const marked = click(click(click(empty(), d1, early), d1, early), d1, late);
      expect(marked.preferenceFor(d1, early)).toBe('want');
      expect(marked.preferenceFor(d1, late)).toBe('avoid');

      const w = click(marked, d1, weekly);
      expect(w.wishesOn(d1)).toEqual({ [weekly]: 'want' });
    });

    test('休暇区分の日に勤務帯×を入れると、休暇区分が外れる（後勝ち）', () => {
      const dayOff = click(empty(), d1, weekly);
      const w = click(dayOff, d1, early);

      expect(w.preferenceFor(d1, weekly)).toBeUndefined();
      expect(w.preferenceFor(d1, early)).toBe('avoid');
    });

    test('排他は同じ日の中だけで効き、他の日には触らない', () => {
      const w = click(click(empty(), d2, early), d1, weekly);
      expect(w.preferenceFor(d2, early)).toBe('avoid');
      expect(w.preferenceFor(d1, weekly)).toBe('want');
    });

    test('休暇区分同士は排他（1日に1種類）', () => {
      const w = click(click(empty(), d1, weekly), d1, annual);
      expect(w.preferenceFor(d1, weekly)).toBeUndefined();
      expect(w.preferenceFor(d1, annual)).toBe('want');
    });

    test('すべての勤務帯に×を付けても、×のまま残る（汎用休みへの畳み込みは無い）', () => {
      const w = [early, middle, late].reduce(
        (acc, key) => click(acc, d1, key),
        empty()
      );
      expect(w.preferenceFor(d1, early)).toBe('avoid');
      expect(w.preferenceFor(d1, middle)).toBe('avoid');
      expect(w.preferenceFor(d1, late)).toBe('avoid');
      expect(isDayOffChosen(w, d1)).toBe(false);
    });

    test('○の帯があれば、残りが全部×でも休暇区分にはならない（入れる帯が残っている）', () => {
      const w = [early, early, middle, late].reduce(
        (acc, key) => click(acc, d1, key),
        empty()
      );
      expect(w.wishesOn(d1)).toEqual({
        [early]: 'want',
        [middle]: 'avoid',
        [late]: 'avoid',
      });
      expect(isDayOffChosen(w, d1)).toBe(false);
    });

    test('元のインスタンスは変わらない（不変）', () => {
      const base = empty();
      click(base, d1, weekly);
      expect(base.isEmptyOn(d1)).toBe(true);
    });
  });

  describe('isDayOffChosen / isBlockedByDayOff（斜線の判定）', () => {
    test('休暇区分の日は勤務帯セルが無効（斜線）になる', () => {
      const w = click(empty(), d1, weekly);
      expect(isDayOffChosen(w, d1)).toBe(true);
      expect(isBlockedByDayOff(w, d1, early)).toBe(true);
      // 選ばれた休暇区分そのものは斜線にしない（押せば外せる）
      expect(isBlockedByDayOff(w, d1, weekly)).toBe(false);
    });

    test('選ばれていない別の休暇区分は斜線になる', () => {
      const w = click(empty(), d1, weekly);
      expect(isBlockedByDayOff(w, d1, annual)).toBe(true);
    });

    test('休暇区分でない日は無効にならない', () => {
      const w = click(empty(), d1, early);
      expect(isDayOffChosen(w, d1)).toBe(false);
      expect(isBlockedByDayOff(w, d1, late)).toBe(false);
    });
  });
});
