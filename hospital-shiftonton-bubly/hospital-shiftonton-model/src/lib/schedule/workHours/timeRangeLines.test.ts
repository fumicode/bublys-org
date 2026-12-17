import { describe, expect, it } from 'vitest';
import { formatTimeRangeLines, parseTimeRangeLines } from './timeRangeLines.js';

describe('時間帯を文字で書く（1行に1つ）', () => {
  it('行と読みが1対1。空行は空', () => {
    expect(parseTimeRangeLines('12:00-12:45\n\n15:00〜15:15')).toEqual([
      { ranges: [{ start: 720, end: 765 }] },
      { ranges: [] },
      { ranges: [{ start: 900, end: 915 }] },
    ]);
  });

  it('空白で区切れば1行に複数。全角・時だけも読む', () => {
    expect(parseTimeRangeLines('１２－12:45  15 - 15:15')[0]).toEqual({
      ranges: [{ start: 720, end: 765 }, { start: 900, end: 915 }],
    });
  });

  it('終わりが始まりより前なら翌日。日をまたぐ勤務では始まりより早い時刻を翌日', () => {
    expect(parseTimeRangeLines('23:30-0:15')[0].ranges).toEqual([{ start: 1410, end: 1455 }]);
    expect(parseTimeRangeLines('4:00-4:45', { dayStart: 990 })[0].ranges).toEqual([{ start: 1680, end: 1725 }]);
    expect(parseTimeRangeLines('翌4:00-翌4:45')[0].ranges).toEqual([{ start: 1680, end: 1725 }]);
    // 日をまたがない勤務では送らない（前に書けば、内側にないとドメインが言う）
    expect(parseTimeRangeLines('8:00-8:45')[0].ranges).toEqual([{ start: 480, end: 525 }]);
  });

  it('読めない行は理由を返す。ほかの行は読む', () => {
    const r = parseTimeRangeLines('12:00-12:45\n45分\n12:00-12:70');
    expect(r[0].ranges).toHaveLength(1);
    expect(r[1].error).toMatch('「45分」');
    expect(r[2].error).toMatch('時刻が読めない');
  });

  it('1行に1つで書き、読み直すと同じ', () => {
    const ranges = [{ start: 720, end: 765 }, { start: 1680, end: 1725 }];
    const text = formatTimeRangeLines(ranges);
    expect(text).toBe('12:00-12:45\n翌4:00-翌4:45');
    expect(parseTimeRangeLines(text).flatMap((l) => l.ranges)).toEqual(ranges);
  });
});
