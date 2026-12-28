import { describe, expect, test } from 'vitest';
import { GOVERNMENT_FORMAT, HOTEL_FORMAT } from './Format.js';
import { Organization } from './Organization.js';

describe('Organization', () => {
  test('形態を持ち、名前を変えられる', () => {
    const org = new Organization({ id: 'org-1', name: '旭日ホテル', format: HOTEL_FORMAT });
    expect(org.formatId).toBe('hotel');
    expect(org.name).toBe('旭日ホテル');

    const renamed = org.rename('旭日ホテルグループ');
    expect(renamed.name).toBe('旭日ホテルグループ');
    expect(renamed.id).toBe('org-1');
  });

  test('保存して読み戻すと同じ組織', () => {
    const org = new Organization({ id: 'org-2', name: '総務課', format: GOVERNMENT_FORMAT });
    const plain = org.toPlain();
    expect(plain).toEqual({ id: 'org-2', name: '総務課', formatId: 'government' });

    const back = Organization.fromPlain(plain);
    expect(back.id).toBe('org-2');
    expect(back.name).toBe('総務課');
    expect(back.format).toBe(GOVERNMENT_FORMAT);
  });
});
