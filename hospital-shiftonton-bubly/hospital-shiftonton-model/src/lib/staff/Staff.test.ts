import { Staff } from './Staff.js';

describe('Staff（チーム・役割）', () => {
  const staff = new Staff({ id: 's1', name: '田中', team: 'A', role: '中堅' });

  test('チームと役割を読める', () => {
    expect(staff.team).toBe('A');
    expect(staff.role).toBe('中堅');
  });

  test('未設定なら undefined', () => {
    const bare = new Staff({ id: 's2', name: '鈴木' });
    expect(bare.team).toBeUndefined();
    expect(bare.role).toBeUndefined();
  });

  test('チームを変更できる（不変）', () => {
    const changed = staff.changeTeam('B');
    expect(changed.team).toBe('B');
    expect(staff.team).toBe('A');
  });

  test('同じチームなら自分自身を返す', () => {
    expect(staff.changeTeam('A')).toBe(staff);
  });

  test('チームを外せる', () => {
    expect(staff.changeTeam(undefined).team).toBeUndefined();
  });

  test('役割を変更できる（不変）', () => {
    const changed = staff.changeRole('リーダー');
    expect(changed.role).toBe('リーダー');
    expect(staff.role).toBe('中堅');
  });

  test('同じ役割なら自分自身を返す', () => {
    expect(staff.changeRole('中堅')).toBe(staff);
  });

  test('toPlain / fromPlain でチーム・役割が往復する', () => {
    const plain = staff.toPlain();
    expect(plain.team).toBe('A');
    expect(plain.role).toBe('中堅');

    const restored = Staff.fromPlain(plain);
    expect(restored.team).toBe('A');
    expect(restored.role).toBe('中堅');
  });

  test('未設定のチーム・役割は plain に含まない（既存データと同じハッシュを保つ）', () => {
    const bare = new Staff({ id: 's2', name: '鈴木' });
    const plain = bare.toPlain();
    expect('team' in plain).toBe(false);
    expect('role' in plain).toBe(false);
  });
});
