import { Day, Duration } from '@bublys-org/toki-model';
import { DayHourAmount } from './DayHourAmount.js';
import { LeaveBalance } from './LeaveBalance.js';
import { LeaveGrant } from './LeaveGrant.js';
import { LeaveWallet } from './LeaveWallet.js';

describe('DayHourAmount（日時間量）', () => {
  it('1日は8時間とみなし、繰り上げた形で持つ', () => {
    const a = DayHourAmount.of({ hours: 12 });
    expect([a.days, a.hours]).toEqual([1, 4]);
    expect(a.label).toBe('1日4時間');
    expect(a.equals(DayHourAmount.of({ days: 1, hours: 4 }))).toBe(true);
  });

  it('引くと日から時間へ繰り下がる（3日 − 2時間 = 2日6時間）', () => {
    const rest = DayHourAmount.of({ days: 3 }).minus(DayHourAmount.of({ hours: 2 }));
    expect(rest.label).toBe('2日6時間');
  });

  it('1日の長さを変えられる（7時間45分）', () => {
    const dayLength = Duration.of({ hours: 7, minutes: 45 });
    const rest = DayHourAmount.of({ days: 1 }, dayLength).minus(DayHourAmount.of({ hours: 1 }, dayLength));
    expect(rest.label).toBe('6時間45分');
  });

  it('足りないぶんは引けない。負の量も作れない', () => {
    expect(() => DayHourAmount.of({ hours: 1 }).minus(DayHourAmount.of({ days: 1 }))).toThrow();
    expect(() => DayHourAmount.of({ days: -1 })).toThrow();
  });

  it('1日の長さが違う量どうしは足し引きできない', () => {
    const a = DayHourAmount.of({ days: 1 });
    const b = DayHourAmount.of({ days: 1 }, Duration.hours(7));
    expect(() => a.plus(b)).toThrow();
    expect(a.equals(b)).toBe(false);
  });

  it('保存形と行って帰れる', () => {
    const a = DayHourAmount.of({ days: 2, hours: 6 });
    expect(DayHourAmount.fromPlain(JSON.parse(JSON.stringify(a.toPlain()))).equals(a)).toBe(true);
    expect(DayHourAmount.zero().label).toBe('0日');
  });
});

describe('LeaveGrant（休暇付与）', () => {
  it('付与日から失効日の前日まで有効', () => {
    const grant = new LeaveGrant({
      id: 'g1',
      amount: DayHourAmount.of({ days: 1 }),
      grantedOn: Day.of(2026, 10, 12),
      reason: '10/12 の休日出勤',
      expiresOn: Day.of(2026, 12, 7),
    });
    expect(grant.isValidOn(Day.of(2026, 10, 11))).toBe(false);
    expect(grant.isValidOn(Day.of(2026, 10, 12))).toBe(true);
    expect(grant.isValidOn(Day.of(2026, 12, 6))).toBe(true);
    expect(grant.isValidOn(Day.of(2026, 12, 7))).toBe(false);
  });

  it('失効日は付与日より後でなければならない', () => {
    expect(
      () =>
        new LeaveGrant({
          id: 'x',
          amount: DayHourAmount.of({ days: 1 }),
          grantedOn: Day.of(2026, 10, 12),
          reason: '',
          expiresOn: Day.of(2026, 10, 12),
        }),
    ).toThrow();
  });
});

describe('LeaveBalance（休暇残高）', () => {
  const compensatory = LeaveBalance.empty({ validFor: Duration.weeks(8) });
  const early = { id: 'early', amount: { days: 1 }, grantedOn: Day.of(2026, 10, 12), reason: '休日出勤' };
  const late = { id: 'late', amount: { days: 1 }, grantedOn: Day.of(2026, 11, 3), reason: '休日出勤' };

  it('失効日は付与日から決まる（代休は8週間後）', () => {
    expect(compensatory.expiryFor(Day.of(2026, 10, 12)).notation).toBe('2026-12-07');
    const annual = LeaveBalance.empty({ validFor: Duration.years(2) });
    expect(annual.expiryFor(Day.of(2026, 4, 1)).notation).toBe('2028-04-01');
  });

  it('残高は、その日に使える付与の残りの合計', () => {
    const b = compensatory.grant(early).grant({ ...late, amount: { hours: 4 } });
    expect(b.balanceOn(Day.of(2026, 10, 1)).label).toBe('0日'); // まだ付与されていない
    expect(b.balanceOn(Day.of(2026, 10, 20)).label).toBe('1日');
    expect(b.balanceOn(Day.of(2026, 11, 10)).label).toBe('1日4時間');
    expect(b.balanceOn(Day.of(2026, 12, 7)).label).toBe('4時間'); // early が失効
    expect(b.balanceOn(Day.of(2026, 12, 29)).label).toBe('0日'); // late も失効
  });

  it('失効日が近い付与から当てる（付与した順ではない）', () => {
    const b = compensatory
      .grant(late)
      .grant(early)
      .use({ id: 'u1', amount: { days: 1, hours: 2 }, usedOn: Day.of(2026, 11, 10) });
    expect(b.remainingOf('early').label).toBe('0日');
    expect(b.remainingOf('late').label).toBe('6時間');
    expect(b.totalShortage.isZero).toBe(true);
  });

  it('足りなくても記録でき、足りないぶんは不足として出る', () => {
    const b = compensatory
      .grant(early)
      .use({ id: 'u1', amount: { days: 1, hours: 2 }, usedOn: Day.of(2026, 10, 20) });
    expect(b.shortageOf('u1').label).toBe('2時間');
    expect(b.shortages.map((s) => s.usage.id)).toEqual(['u1']);
    expect(b.balanceOn(Day.of(2026, 10, 20)).label).toBe('0日');
  });

  it('失効した付与・まだ無い付与からは当てない', () => {
    const b = compensatory.grant(early);
    expect(b.canUse({ days: 1 }, Day.of(2026, 12, 6))).toBe(true);
    expect(b.canUse({ days: 1 }, Day.of(2026, 12, 7))).toBe(false);
    expect(b.canUse({ days: 1 }, Day.of(2026, 10, 11))).toBe(false);
    expect(b.canUse({ days: 2 }, Day.of(2026, 10, 20))).toBe(false);
  });

  it('使用は休んだ日の早い順に当てる（記録した順ではない）', () => {
    // あとから入れた早い日の使用が、先に入れた遅い日の使用を不足に押し出す
    const b = compensatory
      .grant(early)
      .use({ id: 'nov', amount: { days: 1 }, usedOn: Day.of(2026, 11, 10) })
      .use({ id: 'oct', amount: { days: 1 }, usedOn: Day.of(2026, 10, 20) });
    expect(b.shortageOf('oct').isZero).toBe(true);
    expect(b.shortageOf('nov').label).toBe('1日');
    // だから「使えるか」は、ほかの使用を不足にしないかまで見る
    const one = compensatory.grant(early).use({ id: 'nov', amount: { days: 1 }, usedOn: Day.of(2026, 11, 10) });
    expect(one.canUse({ hours: 1 }, Day.of(2026, 10, 20))).toBe(false);
  });

  it('使用を取り消すと残りが戻る', () => {
    const used = compensatory.grant(early).use({ id: 'u1', amount: { hours: 4 }, usedOn: Day.of(2026, 10, 20) });
    expect(used.remainingOf('early').label).toBe('4時間');
    expect(used.cancel('u1').remainingOf('early').label).toBe('1日');
  });

  it('同じ出どころの記録は、付与も使用もまるごと差し替わる（確定し直しても二重にならない）', () => {
    const use = (day: Day, days: number) => ({
      kind: 'compensatory' as const, direction: 'use' as const, day, days, reason: '代休',
    });
    const grant = { ...use(Day.of(2026, 10, 12), 1), direction: 'grant' as const };
    const first = compensatory
      .grant(early)
      .use({ id: 'manual', amount: { hours: 1 }, usedOn: Day.of(2026, 10, 15) })
      .replaceFrom('確定版:2026-10', [grant, use(Day.of(2026, 10, 20), 1)]);
    expect([first.grants.length, first.usages.length]).toEqual([2, 2]);
    const again = first.replaceFrom('確定版:2026-10', [use(Day.of(2026, 10, 21), 0.5)]);
    expect(again.grants.map((g) => g.id)).toEqual(['early']);
    expect(again.usages.map((u) => u.amount.label)).toEqual(['1時間', '4時間']);
    // 中身が同じなら同じ残高のまま（世界線にノードを増やさない）
    expect(again.replaceFrom('確定版:2026-10', [use(Day.of(2026, 10, 21), 0.5)])).toBe(again);
  });

  it('持ち分は消えるのが近い順。次に消えるぶんは、残りのあるいちばん近いもの', () => {
    const today = Day.of(2026, 12, 1);
    const b = compensatory.grant(late).grant(early);
    expect(b.holdingsOn(today).map((h) => h.grant.id)).toEqual(['early', 'late']);
    const next = b.nextExpiring(today);
    expect([next?.lastDay.notation, next?.daysLeftFrom(today)]).toEqual(['2026-12-06', 5]);
    // early を使い切ると、次に消えるのは late になる
    const used = b.use({ id: 'u', amount: { days: 1 }, usedOn: Day.of(2026, 11, 10) });
    expect(used.nextExpiring(today)?.grant.id).toBe('late');
    expect(compensatory.nextExpiring(today)).toBeUndefined();
  });

  it('粒は1個が1日。使うと左から減り、半端な付与は小さい粒になる', () => {
    const today = Day.of(2026, 10, 20);
    const b = compensatory
      .grant({ ...early, amount: { days: 2, hours: 4 } })
      .use({ id: 'u', amount: { days: 1, hours: 2 }, usedOn: today });
    expect(b.holdingsOn(today)[0].grains).toEqual([
      { size: 1, left: 0 },
      { size: 1, left: 0.75 },
      { size: 0.5, left: 0.5 },
    ]);
  });

  it('出納は付与・使用・失効を起きた順に並べ、動いた後の残高を添える', () => {
    const b = compensatory
      .grant(early)
      .use({ id: 'u2', amount: { days: 1 }, usedOn: Day.of(2026, 11, 10) })
      .grant({ ...late, amount: { hours: 4 } })
      .use({ id: 'u1', amount: { hours: 6 }, usedOn: Day.of(2026, 10, 20) });
    expect(b.ledger.map((e) => [e.type, e.day.notation, e.amount.label, e.after.label, e.shortage.label])).toEqual([
      ['grant', '2026-10-12', '1日', '1日', '0日'],
      ['use', '2026-10-20', '6時間', '2時間', '0日'],
      ['grant', '2026-11-03', '4時間', '6時間', '0日'],
      ['use', '2026-11-10', '1日', '0日', '2時間'],
    ]);
    // 残したまま失効日が来ると、失効の行が出る
    const left = compensatory.grant(early).ledger;
    expect(left.map((e) => [e.type, e.day.notation, e.after.label])).toEqual([
      ['grant', '2026-10-12', '1日'],
      ['expire', '2026-12-07', '0日'],
    ]);
  });

  it('出納の残高は、その日の残高（balanceOn）と食い違わない（後の使用が無い日）', () => {
    const b = compensatory.grant(early).grant(late).use({ id: 'u', amount: { hours: 3 }, usedOn: Day.of(2026, 11, 10) });
    expect(b.ledger[2].after.label).toBe(b.balanceOn(Day.of(2026, 11, 10)).label);
  });

  it('同じ id の付与・使用は 2 つ持てない', () => {
    const b = compensatory.grant(early);
    expect(() => b.grant(early)).toThrow();
    const used = b.use({ id: 'u1', amount: { hours: 1 }, usedOn: Day.of(2026, 10, 20) });
    expect(() => used.use({ id: 'u1', amount: { hours: 1 }, usedOn: Day.of(2026, 10, 21) })).toThrow();
  });
});

describe('LeaveWallet（おやすみ財布）', () => {
  const wallet = LeaveWallet.open({ staffId: 'staff-1' })
    .grant('annual', { id: 'a1', amount: { days: 20 }, grantedOn: Day.of(2026, 4, 1), reason: '2026年度の付与' })
    .grant('compensatory', { id: 'c1', amount: { days: 1 }, grantedOn: Day.of(2026, 10, 12), reason: '休日出勤' });

  it('スタッフ1人に1つ（id はスタッフの id）', () => {
    expect(wallet.id).toBe(LeaveWallet.idFor('staff-1'));
  });

  it('年休と代休は別々に数える', () => {
    const used = wallet.use('annual', { id: 'u1', amount: { hours: 1 }, usedOn: Day.of(2026, 10, 20) });
    expect(used.balanceOn('annual', Day.of(2026, 10, 20)).label).toBe('19日7時間');
    expect(used.balanceOn('compensatory', Day.of(2026, 10, 20)).label).toBe('1日');
    // 元の財布は変わらない
    expect(wallet.balanceOn('annual', Day.of(2026, 10, 20)).label).toBe('20日');
  });

  it('年休は2年、代休は8週間で失効する', () => {
    expect(wallet.balanceOn('annual', Day.of(2028, 3, 31)).label).toBe('20日');
    expect(wallet.balanceOn('annual', Day.of(2028, 4, 1)).label).toBe('0日');
    expect(wallet.balanceOn('compensatory', Day.of(2026, 12, 7)).label).toBe('0日');
  });

  it('保存形と行って帰れる', () => {
    const used = wallet.use('compensatory', {
      id: 'u1', amount: { hours: 3 }, usedOn: Day.of(2026, 10, 20), source: '確定版:2026-10',
    });
    const back = LeaveWallet.fromPlain(JSON.parse(JSON.stringify(used.toPlain())));
    expect(back.toPlain()).toEqual(used.toPlain());
    expect(back.balanceOn('compensatory', Day.of(2026, 10, 20)).label).toBe('5時間');
  });
});
