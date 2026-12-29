import { describe, expect, test } from 'vitest';
import { GOVERNMENT_FORMAT, HOTEL_FORMAT } from './Format.js';
import { Organization } from './Organization.js';
import { WorkingDay } from '../period/WorkingDay.js';

const today = WorkingDay.of(2026, 11, 11);

describe('Organization', () => {
  test('形態を持ち、名前を変えられる', () => {
    const org = Organization.create({ id: 'org-1', name: '旭日ホテル', format: HOTEL_FORMAT });
    expect(org.formatId).toBe('hotel');
    expect(org.name).toBe('旭日ホテル');
    expect(org.stores).toEqual([]);

    const renamed = org.rename('旭日ホテルグループ');
    expect(renamed.name).toBe('旭日ホテルグループ');
    expect(renamed.id).toBe('org-1');
  });

  test('店舗の呼び方は形態が決める', () => {
    expect(Organization.create({ id: 'h', name: 'ホテル', format: HOTEL_FORMAT }).storeNoun).toBe('店舗');
    expect(Organization.create({ id: 'g', name: '行政', format: GOVERNMENT_FORMAT }).storeNoun).toBe('課');
  });

  test('店舗を追加・検索・更新・削除できる', () => {
    let org = Organization.create({ id: 'org-1', name: '旭日ホテル', format: HOTEL_FORMAT });

    org = org.addStore({ id: 's-1', name: '本館', today });
    org = org.addStore({ id: 's-2', name: '別館', today });
    expect(org.stores).toHaveLength(2);
    expect(org.stores[0].format).toBe(HOTEL_FORMAT);

    const found = org.findStore('s-1');
    expect(found?.name).toBe('本館');
    expect(org.findStore('no-such')).toBeUndefined();

    org = org.updateStore(found!.rename('本館（リニューアル）'));
    expect(org.findStore('s-1')?.name).toBe('本館（リニューアル）');

    org = org.removeStore('s-1');
    expect(org.stores).toHaveLength(1);
    expect(org.stores[0].id).toBe('s-2');
  });

  test('追加した店舗の形態は組織の形態に従う', () => {
    const org = Organization.create({ id: 'org-g', name: '総務課', format: GOVERNMENT_FORMAT })
      .addStore({ id: 's-1', name: '福祉課', today });
    expect(org.stores[0].format).toBe(GOVERNMENT_FORMAT);
    expect(org.stores[0].periodRule.kind).toBe('four-week');
  });

  test('保存して読み戻すと同じ組織（店舗を含む）', () => {
    const org = Organization.create({ id: 'org-2', name: '総務課', format: GOVERNMENT_FORMAT })
      .addStore({ id: 's-1', name: '福祉課', today })
      .addStore({ id: 's-2', name: '税務課', today });

    const plain = org.toPlain();
    expect(plain.formatId).toBe('government');
    expect(plain.stores).toHaveLength(2);
    expect(plain.stores[0].id).toBe('s-1');

    const back = Organization.fromPlain(plain);
    expect(back.id).toBe('org-2');
    expect(back.name).toBe('総務課');
    expect(back.format).toBe(GOVERNMENT_FORMAT);
    expect(back.stores).toHaveLength(2);
    expect(back.findStore('s-1')?.name).toBe('福祉課');
    expect(back.findStore('s-2')?.periodRule.kind).toBe('four-week');
  });
});
