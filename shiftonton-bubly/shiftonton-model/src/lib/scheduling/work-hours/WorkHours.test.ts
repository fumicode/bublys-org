import { describe, it, expect } from "vitest";
import { TimeRange } from './TimeRange.js';
import { WorkHoursByBreaks, WorkHoursByWorks, workHoursFromPlain } from './WorkHours.js';

const t = TimeRange.of;
const show = (ranges: readonly TimeRange[]) => ranges.map(String);

describe('休憩で書いた勤務時間', () => {
  const nikkin = new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('12:00', '13:00')] });

  it('勤務は 全体 − 休憩 で出る', () => {
    expect(show(nikkin.works)).toEqual(['8:30〜12:00', '13:00〜17:00']);
    expect(show(nikkin.breaks)).toEqual(['12:00〜13:00']);
    expect(nikkin.workMinutes).toBe(450);
  });

  it('最初や最後が休憩でもよい（端に接してよい）', () => {
    const h = new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('8:30', '9:00'), t('16:30', '17:00')] });
    expect(show(h.works)).toEqual(['9:00〜16:30']);
    expect(h.span.toString()).toBe(t('8:30', '17:00').toString());
  });

  it('休憩が全体からはみ出していたら作れない', () => {
    expect(() => new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('8:00', '9:00')] })).toThrow(/はみ出/);
  });

  it('休憩どうしが重なっていたら作れない', () => {
    expect(() => nikkin.addBreak(t('12:30', '13:30'))).toThrow();
  });

  it('休憩を足すと新しい勤務時間が返り、元は変わらない', () => {
    const more = nikkin.addBreak(t('15:00', '15:15'));
    expect(show(more.breaks)).toEqual(['12:00〜13:00', '15:00〜15:15']);
    expect(show(nikkin.breaks)).toEqual(['12:00〜13:00']);
  });
});

describe('勤務で書いた勤務時間', () => {
  it('休憩は 全体 − 勤務 で出る', () => {
    const split = new WorkHoursByWorks({ span: t('7:00', '19:00'), works: [t('15:00', '19:00'), t('7:00', '11:00')] });
    expect(show(split.works)).toEqual(['7:00〜11:00', '15:00〜19:00']);
    expect(show(split.breaks)).toEqual(['11:00〜15:00']);
    expect(split.workMinutes).toBe(480);
  });

  it('勤務が全体の端から始まらなくてもよい（最初が休憩）', () => {
    const h = new WorkHoursByWorks({ span: t('8:30', '17:00'), works: [t('9:00', '17:00')] });
    expect(show(h.breaks)).toEqual(['8:30〜9:00']);
    expect(h.equals(new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('8:30', '9:00')] }))).toBe(true);
  });

  it('勤務が全体からはみ出していたら作れない', () => {
    expect(() => new WorkHoursByWorks({ span: t('8:30', '17:00'), works: [t('8:00', '17:00')] })).toThrow(/はみ出/);
  });

  it('勤務どうしが重なっていたら作れない', () => {
    expect(() => new WorkHoursByWorks({ span: t('8:30', '17:00'), works: [t('8:30', '13:00'), t('12:00', '17:00')] })).toThrow();
  });
});

describe('どちらで書いても同じ勤務時間', () => {
  it('休憩で書いても勤務で書いても等しい', () => {
    const byBreaks = new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('12:00', '13:00')] });
    const byWorks = new WorkHoursByWorks({ span: t('8:30', '17:00'), works: [t('8:30', '12:00'), t('13:00', '17:00')] });
    expect(byBreaks.equals(byWorks)).toBe(true);
    expect(byWorks.equals(byBreaks)).toBe(true);
  });

  it('接している勤務を分けて書いても、休憩なしと等しい', () => {
    const noBreak = new WorkHoursByBreaks({ span: t('9:00', '18:00'), breaks: [] });
    const twoPieces = new WorkHoursByWorks({ span: t('9:00', '18:00'), works: [t('9:00', '12:00'), t('12:00', '18:00')] });
    expect(noBreak.equals(twoPieces)).toBe(true);
  });

  it('休憩の位置が違えば等しくない', () => {
    const a = new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('12:00', '13:00')] });
    const b = new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('11:30', '12:30')] });
    expect(a.equals(b)).toBe(false);
  });
});

describe('夜勤時間（72時間ルール用）', () => {
  // 夜勤時間の帯は 16:30〜翌8:30
  const night = t('16:30', '32:30');
  // 準夜 16:30〜翌1:00、休憩 20:00〜21:00 は、まるごと帯の中
  const junya = new WorkHoursByBreaks({ span: t('16:30', '25:00'), breaks: [t('20:00', '21:00')] });

  it('帯の中の実働を数える', () => {
    expect(junya.workMinutesWithin(night)).toBe(450); // 16:30〜20:00 ＋ 21:00〜翌1:00
  });

  it('休憩が帯の中にあれば、その分は数えない', () => {
    const withNightBreak = junya.addBreak(t('23:00', '23:30'));
    expect(withNightBreak.workMinutesWithin(night)).toBe(420);
  });

  it('帯からはみ出した実働は数えない', () => {
    // 夜勤（2交代）16:30〜翌9:00、休憩 20:00〜21:00 と 翌2:00〜翌4:00。翌8:30〜9:00 の30分は帯の外
    const yakin = new WorkHoursByBreaks({ span: t('16:30', '33:00'), breaks: [t('20:00', '21:00'), t('26:00', '28:00')] });
    expect(yakin.workMinutes).toBe(810);
    expect(yakin.workMinutesWithin(night)).toBe(780);
  });

  it('勤務で書いても同じ答え', () => {
    const sameByWorks = new WorkHoursByWorks({ span: t('16:30', '25:00'), works: [t('16:30', '20:00'), t('21:00', '25:00')] });
    expect(sameByWorks.workMinutesWithin(night)).toBe(450);
  });
});

describe('保存形', () => {
  it('書き方ごと残り、戻すと同じクラスで等しい', () => {
    const byBreaks = new WorkHoursByBreaks({ span: t('8:30', '17:00'), breaks: [t('12:00', '12:45')] });
    const byWorks = new WorkHoursByWorks({ span: t('7:00', '19:00'), works: [t('7:00', '11:00'), t('15:00', '19:00')] });
    for (const h of [byBreaks, byWorks]) {
      const back = workHoursFromPlain(JSON.parse(JSON.stringify(h.toPlain())));
      expect(back.constructor).toBe(h.constructor);
      expect(back.equals(h)).toBe(true);
    }
  });
});
