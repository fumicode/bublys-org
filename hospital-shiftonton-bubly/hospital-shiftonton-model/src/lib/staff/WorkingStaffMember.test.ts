import { DayOffStyle } from './DayOffStyle.js';
import { Staff } from './Staff.js';
import { WorkingStaffMember } from './WorkingStaffMember.js';

const roster = new Map([
  ['a', new Staff({ id: 'a', name: '相田', department: 'フロント' })],
]);
const fromRoster = (staffId: string) => roster.get(staffId);

describe('WorkingStaffMember（勤務スタッフ群のメンバー1人）', () => {
  test('名簿の人は実体を抱えない。解くときは名簿から引く', () => {
    const member = WorkingStaffMember.ofRoster('a');

    expect(member.staffId).toBe('a');
    expect(member.isTemporary).toBe(false);
    expect(member.staff).toBeUndefined();
    expect(member.resolve(fromRoster)?.name).toBe('相田');
  });

  test('名簿から引けなければ解けない（行にできないので呼び出し側が落とす）', () => {
    expect(WorkingStaffMember.ofRoster('zzz').resolve(fromRoster)).toBeUndefined();
  });

  test('臨時の人は実体を抱える。名簿に居なくても解ける', () => {
    const member = WorkingStaffMember.temporary(
      new Staff({ id: 'tmp-1', name: '応援 太郎', department: '客室' })
    );

    expect(member.staffId).toBe('tmp-1');
    expect(member.isTemporary).toBe(true);
    expect(member.resolve(fromRoster)?.name).toBe('応援 太郎');
    expect(member.staff?.department).toBe('客室');
  });

  test('★ 臨時かどうかは「実体を抱えているか」だけで決まる（別の印を持たない）', () => {
    expect(new WorkingStaffMember({ staffId: 'a' }).isTemporary).toBe(false);
    expect(
      new WorkingStaffMember({
        staffId: 'x',
        staff: new Staff({ id: 'x', name: '応援' }),
      }).isTemporary
    ).toBe(true);
  });

  test('★ 同一性は staffId が正。抱えた実体の id がずれていても行は分裂しない', () => {
    const member = new WorkingStaffMember({
      staffId: 'tmp-1',
      staff: new Staff({ id: 'ずれた-id', name: '応援 太郎' }),
    });

    expect(member.staffId).toBe('tmp-1');
    expect(member.staff?.id).toBe('tmp-1');
    expect(member.resolve(fromRoster)?.id).toBe('tmp-1');
  });

  test('mapStaff は臨時の人の実体だけ変える（不変）', () => {
    const base = WorkingStaffMember.temporary(
      new Staff({ id: 'tmp-1', name: '応援 太郎' })
    );

    const renamed = base.mapStaff((s) => s.rename('応援 次郎'));
    expect(renamed.staff?.name).toBe('応援 次郎');
    expect(renamed.staffId).toBe('tmp-1');
    expect(base.staff?.name).toBe('応援 太郎'); // 元は不変
  });

  test('mapStaff は名簿の人には効かない（実体が名簿側にあるので触れない）', () => {
    const member = WorkingStaffMember.ofRoster('a');
    expect(member.mapStaff((s) => s.rename('別人'))).toBe(member);
    expect(roster.get('a')?.name).toBe('相田'); // 名簿そのものは無傷
  });

  test('★ 可能勤務帯は「絞っていない＝どの勤務帯にも入れる」から始まる', () => {
    const member = WorkingStaffMember.ofRoster('a');

    expect(member.hasShiftLimit).toBe(false);
    expect(member.allowedShiftIds).toBeUndefined();
    expect(member.isAllowed('early')).toBe(true);
    // 勤務帯が増えても入れる（席を用意して回らなくていい）
    expect(member.isAllowed('あとから足した帯')).toBe(true);
  });

  test('toggleShift は絞っていない人を「これ以外」へ書き下す', () => {
    const all = ['early', 'middle', 'late'];
    const limited = WorkingStaffMember.ofRoster('a').toggleShift('late', all);

    expect(limited.allowedShiftIds).toEqual(['early', 'middle']);
    expect(limited.isAllowed('late')).toBe(false);
    expect(limited.isAllowed('early')).toBe(true);
    // 戻すと足される
    expect(limited.toggleShift('late', all).isAllowed('late')).toBe(true);
  });

  test('絞った人は勤務帯が増えても入れない。allowShift で足し、allowAllShifts で絞りを外す', () => {
    const limited = WorkingStaffMember.ofRoster('a').toggleShift('late', [
      'early',
      'late',
    ]);

    expect(limited.isAllowed('新しい帯')).toBe(false);
    expect(limited.allowShift('新しい帯').isAllowed('新しい帯')).toBe(true);
    expect(limited.allowAllShifts().hasShiftLimit).toBe(false);
    // 絞っていない人に allowShift しても何も起きない（元から入れる）
    const open = WorkingStaffMember.ofRoster('b');
    expect(open.allowShift('early')).toBe(open);
  });

  test('state は実体をインスタンスで持つ（保存形は toPlain で別に作る）', () => {
    const member = WorkingStaffMember.temporary(
      new Staff({ id: 'tmp-1', name: '応援 太郎', department: '客室' })
    );

    expect(member.state.staff).toBeInstanceOf(Staff);
    expect(member.toPlain()).toEqual({
      staffId: 'tmp-1',
      staff: { id: 'tmp-1', name: '応援 太郎', department: '客室' },
    });
    expect(() => JSON.stringify(member.toPlain())).not.toThrow();
  });

  test('toPlain / fromPlain で往復できる', () => {
    const temporary = WorkingStaffMember.temporary(
      new Staff({ id: 'tmp-1', name: '応援 太郎', department: '客室' })
    );
    const rosterMember = WorkingStaffMember.ofRoster('a');

    for (const original of [temporary, rosterMember]) {
      const restored = WorkingStaffMember.fromPlain(original.toPlain());
      expect(restored.staffId).toBe(original.staffId);
      expect(restored.isTemporary).toBe(original.isTemporary);
      expect(restored.staff?.state).toEqual(original.staff?.state);
      expect(restored.toPlain()).toEqual(original.toPlain());
    }
    // 名簿の人は staff キーを持たない（「実体を抱えていない」が保存形にも出る）
    expect('staff' in rosterMember.toPlain()).toBe(false);
  });

  describe('チーム・役割', () => {
    const staffA = new Staff({ id: 's1', name: 'A', team: 'A', role: '中堅' });

    test('何も上書きしていなければ Staff の既定値', () => {
      const member = WorkingStaffMember.ofRoster('s1');
      expect(member.teamOf(staffA)).toBe('A');
      expect(member.roleOf(staffA)).toBe('中堅');
    });

    test('Staff も未設定なら undefined', () => {
      const bare = new Staff({ id: 's2', name: 'B' });
      const member = WorkingStaffMember.ofRoster('s2');
      expect(member.teamOf(bare)).toBeUndefined();
      expect(member.roleOf(bare)).toBeUndefined();
    });

    test('勤務表ごとにチーム・役割を上書きできる', () => {
      const member = WorkingStaffMember.ofRoster('s1');
      const overridden = member.overrideTeam('B').overrideRole('リーダー');
      expect(overridden.teamOf(staffA)).toBe('B');
      expect(overridden.roleOf(staffA)).toBe('リーダー');
    });

    test('上書きを外すと既定値に戻る', () => {
      const overridden = WorkingStaffMember.ofRoster('s1').overrideTeam('B');
      expect(overridden.overrideTeam(undefined).teamOf(staffA)).toBe('A');
    });

    test('同じ値なら自分自身を返す', () => {
      const member = WorkingStaffMember.ofRoster('s1').overrideTeam('B');
      expect(member.overrideTeam('B')).toBe(member);
    });

    test('保存形を往復してもチーム・役割が残る', () => {
      const member = WorkingStaffMember.ofRoster('s1').overrideTeam('B').overrideRole('リーダー');
      const back = WorkingStaffMember.fromPlain(JSON.parse(JSON.stringify(member.toPlain())));
      expect(back.teamOverride).toBe('B');
      expect(back.roleOverride).toBe('リーダー');
    });

    test('上書きしていないメンバーの保存形にはチーム・役割を含まない', () => {
      const plain = WorkingStaffMember.ofRoster('s1').toPlain();
      expect('team' in plain).toBe(false);
      expect('role' in plain).toBe(false);
    });
  });

  describe('休みの形', () => {
    const staff = new Staff({ id: 's1', name: 'A' });

    test('何も決めていなければ分散型', () => {
      expect(WorkingStaffMember.ofRoster('s1').dayOffStyleOf(staff).equals(DayOffStyle.spread())).toBe(true);
    });

    test('既定値はスタッフが持ち、勤務表のメンバーで上書きできる', () => {
      const clustered = staff.changeDayOffStyle(DayOffStyle.clustered(4));
      const member = WorkingStaffMember.ofRoster('s1');
      expect(member.dayOffStyleOf(clustered).label).toBe('連休型（4連まで）');

      const overridden = member.overrideDayOffStyle(DayOffStyle.spread());
      expect(overridden.dayOffStyleOf(clustered).label).toBe('分散型');
      // 上書きを外すと既定値に戻る
      expect(overridden.overrideDayOffStyle(undefined).dayOffStyleOf(clustered).label).toBe(
        '連休型（4連まで）'
      );
    });

    test('保存形を往復しても休みの形が残る（臨時の人の実体の分も）', () => {
      const temp = WorkingStaffMember.temporary(
        staff.changeDayOffStyle(DayOffStyle.clustered(5))
      ).overrideDayOffStyle(DayOffStyle.clustered(4));
      const back = WorkingStaffMember.fromPlain(JSON.parse(JSON.stringify(temp.toPlain())));

      expect(back.staff?.dayOffStyle.label).toBe('連休型（5連まで）');
      expect(back.dayOffStyleOverride?.label).toBe('連休型（4連まで）');
    });

    test('上書きしていないメンバーの保存形には何も足さない', () => {
      expect(WorkingStaffMember.ofRoster('s1').toPlain()).toEqual({ staffId: 's1' });
    });
  });
});
