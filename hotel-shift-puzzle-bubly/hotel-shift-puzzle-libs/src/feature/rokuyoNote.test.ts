import { WorkingDay } from '@bublys-org/hotel-shift-puzzle-model';
import { rokuyoNoteOf, dayNotesOf } from './rokuyoNote.js';

describe('rokuyoNoteOf（勤務表の日付に添える六曜）', () => {
  test('六曜を注記にする。大安・友引・仏滅だけ色の意味を持つ', () => {
    expect(rokuyoNoteOf(WorkingDay.of(2026, 1, 1))).toEqual({
      label: '大安',
      tone: 'lucky',
      title: '六曜：大安',
    });
    // 2026/1/2 は赤口（色を付けない）
    expect(rokuyoNoteOf(WorkingDay.of(2026, 1, 2))).toEqual({
      label: '赤口',
      tone: undefined,
      title: '六曜：赤口',
    });
  });

  test('旧暦の表の範囲（2020〜2032年）の外は添えない', () => {
    expect(rokuyoNoteOf(WorkingDay.of(2033, 1, 1))).toBeUndefined();
  });
});

describe('dayNotesOf（配列版）', () => {
  test('範囲内なら1要素の配列を返す', () => {
    const notes = dayNotesOf(WorkingDay.of(2026, 1, 1));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toEqual({
      label: '大安',
      tone: 'lucky',
      title: '六曜：大安',
    });
  });

  test('範囲外なら空配列を返す', () => {
    expect(dayNotesOf(WorkingDay.of(2033, 1, 1))).toEqual([]);
  });
});
