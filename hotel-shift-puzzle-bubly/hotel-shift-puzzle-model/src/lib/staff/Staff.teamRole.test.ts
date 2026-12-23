import { Staff } from './Staff.js';
import { WorkingStaffMember } from './WorkingStaffMember.js';

describe('スタッフのチームと役割', () => {
  const staff = new Staff({ id: 's1', name: '田中', team: 'A', role: '中堅' });

  test('未設定なら undefined、変えると新しいインスタンスになる', () => {
    expect(new Staff({ id: 's2', name: '佐藤' }).team).toBeUndefined();
    expect(staff.changeTeam('B').team).toBe('B');
    expect(staff.changeRole('リーダー').role).toBe('リーダー');
    expect(staff.team).toBe('A');
    expect(staff.changeTeam('A')).toBe(staff);
  });

  test('保存形を往復しても残り、未設定なら保存形に出ない', () => {
    expect(Staff.fromPlain(staff.toPlain()).team).toBe('A');
    expect(Staff.fromPlain(staff.toPlain()).role).toBe('中堅');
    expect('team' in new Staff({ id: 's2', name: '佐藤' }).toPlain()).toBe(false);
  });

  test('勤務表ごとの上書き：あればそれ、無ければその人の既定値', () => {
    const member = WorkingStaffMember.fromPlain({ staffId: 's1' } as Parameters<typeof WorkingStaffMember.fromPlain>[0]);
    expect(member.teamOf(staff)).toBe('A');
    const overridden = member.overrideTeam('B').overrideRole('リーダー');
    expect(overridden.teamOf(staff)).toBe('B');
    expect(overridden.roleOf(staff)).toBe('リーダー');
    expect(WorkingStaffMember.fromPlain(overridden.toPlain()).teamOf(staff)).toBe('B');
    expect(overridden.overrideTeam(undefined).teamOf(staff)).toBe('A');
  });
});
