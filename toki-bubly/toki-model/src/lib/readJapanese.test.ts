import { readTemporal } from '../index.js';

const read = (text: string, referenceYear?: number) => readTemporal(text, { referenceYear })?.notation;

describe('人の言い方を読む', () => {
  it('仕様の冒頭に並ぶ言い方', () => {
    expect(read('21世紀')).toBe('C21');
    expect(read('2026年')).toBe('2026');
    expect(read('2026年12月')).toBe('2026-12');
    expect(read('6時00分')).toBe('T06:00');
    expect(read('22時から翌日の5時まで')).toBe('T22..T05+1d');
    expect(read('3時間ぐらい')).toBe('~PT3H');
    expect(read('1時間±5分')).toBe('PT1H+-PT5M');
    expect(read('6時ぐらい')).toBe('~T06');
    expect(read('16時30分±5分')).toBe('T16:30+-PT5M');
    expect(read('2026年12月ごろ')).toBe('~2026-12');
  });

  it('言われていない単位を補わない', () => {
    // 下：秒を 0 と決めた一点にはしない
    expect(read('2026年12月18日16時30分')).toBe('2026-12-18T16:30');
    expect(read('2026年12月18日16時30分ちょうど')).toBe('@2026-12-18T16:30');
    // 上：年の無い月日は、年を渡されたときだけ
    expect(read('12月18日')).toBeUndefined();
    expect(read('12月18日', 2026)).toBe('2026-12-18');
    expect(read('12月18日の15時台', 2026)).toBe('2026-12-18T15');
    // 翌日だと決めつけない
    expect(read('22時から5時まで')).toBeUndefined();
  });

  it('区間の終わりは、始まりから上の単位を引き継ぐ', () => {
    expect(read('2026年12月18日から20日まで')).toBe('2026-12-18..2026-12-20');
    expect(read('12月18日から20日まで', 2026)).toBe('2026-12-18..2026-12-20');
    expect(read('2026年12月〜2027年2月')).toBe('2026-12..2027-02');
    // 時刻の「まで」は、その時刻ちょうどで終わる
    expect(read('2026年12月18日15時から18時まで')).toBe('2026-12-18T15..@2026-12-18T18:00');
  });

  it('位置の言葉と長さの言葉', () => {
    expect(read('30分')).toBe('PT30M');
    expect(read('2日')).toBe('P2D');
    expect(read('2日間')).toBe('P2D');
    expect(read('3か月')).toBe('P3M');
    expect(read('３ヶ月')).toBe('P3M');
    expect(read('1時間半')).toBe('PT1H30M');
    expect(read('約2週間')).toBe('~P2W');
  });

  it('時刻のいろいろな言い方', () => {
    expect(read('午後3時')).toBe('T15');
    expect(read('6時半')).toBe('T06:30');
    expect(read('25時')).toBe('T01+1d');
    expect(read('9時〜17時')).toBe('T09..T17');
    expect(read('15時ごろ')).toBe('~T15');
  });

  it('正準表記もそのまま読める', () => {
    expect(read('2026-W51')).toBe('2026-W51');
    expect(read('PT3H')).toBe('PT3H');
  });

  it('読めないものは undefined', () => {
    expect(read('')).toBeUndefined();
    expect(read('こんにちは')).toBeUndefined();
    expect(read('2026年2月30日')).toBeUndefined();
  });
});
