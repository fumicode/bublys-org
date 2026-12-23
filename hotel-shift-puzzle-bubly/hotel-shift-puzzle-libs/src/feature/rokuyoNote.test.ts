import { WorkingDay } from '@bublys-org/hotel-shift-puzzle-model';
import { rokuyoNoteOf, dayNotesOf, rokuyoRowNotesOf } from './rokuyoNote.js';
import { DayMemoBook, KoyomiColumnBook } from '@bublys-org/koyomi-model';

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
  test('祝日でもなく、何も設定していない日は六曜だけ', () => {
    const notes = dayNotesOf(WorkingDay.of(2026, 1, 7));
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

describe('dayNotesOf（こよみの内容を全部）', () => {
  const day = WorkingDay.of(2026, 11, 3);
  const date = { year: 2026, month: 11, day: 3 };
  const book = KoyomiColumnBook.empty().addColumn('特異日');
  const koyomi = {
    columnBook: book.updateColumn(book.column('特異日')!.set(date, '一粒万倍日')),
    memoBook: DayMemoBook.empty().addMemo(date, { text: '研修会議 10時' }).addMemo(date, { text: '棚卸し' }),
  };
  const [rokuyo] = rokuyoRowNotesOf(day).map((n) => n.label);

  it('六曜 → 祝日 → カテゴリ列 → メモ（全件）の順に並ぶ', () => {
    expect(dayNotesOf(day, koyomi).map((n) => n.label)).toEqual([
      rokuyo, '文化の日', '一粒万倍日', '研修会議 10時', '棚卸し',
    ]);
  });

  it('Excel の六曜の行には、六曜とカテゴリ列だけ', () => {
    expect(rokuyoRowNotesOf(day, koyomi.columnBook).map((n) => n.label)).toEqual([rokuyo, '一粒万倍日']);
  });
});
