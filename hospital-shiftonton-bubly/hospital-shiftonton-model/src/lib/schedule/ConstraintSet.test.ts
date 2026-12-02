import { ConstraintSet } from './ConstraintSet.js';
import { ShiftLeaderRule } from './ShiftLeaderRule.js';
import { ShiftIntervalRule } from './ShiftIntervalRule.js';
import { ShiftPairingRule } from './ShiftPairingRule.js';
import { REQUIRED_STAFFING_CONSTRAINT } from './RequiredStaffingConstraint.js';

describe('ConstraintSet.modelConstraints', () => {
  test('必要人数は制約に含まない（制約バーに出ない＝明記していないものは違反にしない）', () => {
    const constraints = new ConstraintSet({ id: 'schedule-A', leaderRules: [] });
    const model = constraints.modelConstraints(() => []);
    expect(model.some((c) => c.type === REQUIRED_STAFFING_CONSTRAINT)).toBe(false);
  });
});

describe('ConstraintSet は前月の確定版への紐づけを持たない（#231）', () => {
  test('旧形式の紐づけ（linkedReportId / linkedReportIds）は読むときに捨てる', () => {
    const restored = ConstraintSet.fromPlain({
      id: 'schedule-A',
      leaderRules: [],
      linkedReportId: 'report-1',
      linkedReportIds: ['report-1', 'report-2'],
    });
    expect(restored.toPlain()).not.toHaveProperty('linkedReportId');
    expect(restored.toPlain()).not.toHaveProperty('linkedReportIds');
  });
});

describe('ConstraintSet.removeStaff（勤務表から外れた人を責任者候補から消す）', () => {
  const create = () =>
    new ConstraintSet({
      id: 'schedule-A',
      leaderRules: [
        new ShiftLeaderRule({ key: 'early', label: '早責', shiftName: '早番', leaderStaffIds: ['a', 'b'], minCount: 1 }),
        new ShiftLeaderRule({ key: 'night', label: '夜責', shiftName: '遅番', leaderStaffIds: ['b', 'c'], minCount: 1 }),
      ],
    });

  test('すべてのルールの候補者から外す（不変）', () => {
    const base = create();
    const without = base.removeStaff('b');

    expect(without.leaderRule('early')?.leaderStaffIds).toEqual(['a']);
    expect(without.leaderRule('night')?.leaderStaffIds).toEqual(['c']);
    // 元は不変
    expect(base.leaderRule('early')?.leaderStaffIds).toEqual(['a', 'b']);
  });

  test('どのルールにも居なければ自分自身を返す（無駄な世界線ノードを作らない）', () => {
    const base = create();
    expect(base.removeStaff('zzz')).toBe(base);
  });
});

describe('ConstraintSet の勤務間インターバル（病院版の既定ルール）', () => {
  test('既定は深夜明けの1ルールのみ。準夜明けはインターバルではないので含まない', () => {
    const set = ConstraintSet.empty('schedule-A');
    const rules = set.shiftIntervalRules;

    expect(rules).toHaveLength(1);
    expect(rules[0]).toBeInstanceOf(ShiftIntervalRule);
    expect(rules[0].key).toBe('d-night');
    expect(rules[0].fromShiftNames).toEqual(['深夜', '深夜リーダー', '深夜変則3', '深夜変則3リーダー']);
    expect(rules[0].allowedNextShiftNames).toEqual(['準夜', '準夜リーダー', '準夜変則3', '準夜変則3リーダー']);
  });

  test('グローバルのテンプレート（id="global"）でも同じ既定が効く', () => {
    expect(ConstraintSet.empty('global').shiftIntervalRules).toHaveLength(1);
  });

  test('★ toPlain / fromPlain の往復でインスタンスに戻る（CAS に plain が混ざらない）', () => {
    const original = new ConstraintSet({
      id: 'schedule-A',
      leaderRules: [],
      shiftIntervalRules: [
        new ShiftIntervalRule({
          key: 'p-night',
          fromShiftNames: ['準夜', '準夜リーダー'],
          allowedNextShiftNames: ['深夜', '深夜リーダー'],
          label: '準夜明け',
          minRestHours: 8,
        }),
      ],
    });

    const plain = original.toPlain();
    expect(() => JSON.stringify(plain)).not.toThrow();
    expect(plain.shiftIntervalRules?.[0]).toEqual({
      key: 'p-night',
      fromShiftNames: ['準夜', '準夜リーダー'],
      allowedNextShiftNames: ['深夜', '深夜リーダー'],
      label: '準夜明け',
      minRestHours: 8,
    });

    const restored = ConstraintSet.fromPlain(JSON.parse(JSON.stringify(plain)));
    expect(restored.state.shiftIntervalRules?.[0]).toBeInstanceOf(ShiftIntervalRule);
    expect(restored.shiftIntervalRule('p-night')?.allowedNextShiftNames).toEqual(['深夜', '深夜リーダー']);
    expect(restored.toPlain()).toEqual(plain);
  });

  test('withId でコピーしても勤務間インターバルはついていく（グローバル→勤務表）', () => {
    const copy = ConstraintSet.empty('global').withId('schedule-A');
    expect(copy.id).toBe('schedule-A');
    expect(copy.shiftIntervalRules).toHaveLength(1);
  });

  test('前月の確定版から引き継いだ★を優先度に使うかは既定でオフ。切り替えられ、保存形で残る', () => {
    const set = ConstraintSet.empty('s');
    expect(set.useStarPriority).toBe(false);

    const on = set.withUseStarPriority(true);
    expect(on.useStarPriority).toBe(true);
    expect(set.useStarPriority).toBe(false); // 不変
    expect(on.withUseStarPriority(true)).toBe(on);
    expect(ConstraintSet.fromPlain(on.toPlain()).useStarPriority).toBe(true);
  });
});

describe('ConstraintSet の必須シーケンス（準夜→深夜）', () => {
  test('既定は準夜→深夜の1ルール。インスタンスで返る', () => {
    const set = ConstraintSet.empty('schedule-A');
    const rules = set.shiftPairingRules;

    expect(rules).toHaveLength(1);
    expect(rules[0]).toBeInstanceOf(ShiftPairingRule);
    expect(rules[0].key).toBe('p-to-d');
    expect(rules[0].pairs).toHaveLength(4);
    expect(rules[0].pairs[0]).toEqual({ from: '準夜', to: '深夜' });
    expect(rules[0].pairs[3]).toEqual({ from: '準夜変則3リーダー', to: '深夜変則3リーダー' });
  });

  test('toPlain / fromPlain の往復でインスタンスに戻る', () => {
    const original = ConstraintSet.empty('schedule-A');
    const plain = original.toPlain();
    // empty() は既定ルールを明示的に持つので、toPlain でも出る
    expect(plain.shiftPairingRules).toHaveLength(1);
    expect(plain.shiftPairingRules![0].key).toBe('p-to-d');

    const restored = ConstraintSet.fromPlain(JSON.parse(JSON.stringify(plain)));
    expect(restored.shiftPairingRules[0]).toBeInstanceOf(ShiftPairingRule);
    expect(restored.shiftPairingRule('p-to-d')?.pairedTo('準夜')).toBe('深夜');
  });

  test('modelConstraints にペアリング制約が含まれる', () => {
    const set = ConstraintSet.empty('schedule-A');
    const constraints = set.modelConstraints((name) => [name]);
    const pairingTypes = constraints.filter((c) => c.type.startsWith('shift-pairing:'));
    expect(pairingTypes).toHaveLength(1);
    expect(pairingTypes[0].label).toBe('準夜→深夜');
  });

  test('addPairingRule で追加、removePairingRule で削除', () => {
    const set = ConstraintSet.empty('s');
    const added = set.addPairingRule({
      key: 'custom',
      label: 'カスタム',
      pairs: [{ from: 'A', to: 'B' }],
    });
    expect(added.shiftPairingRules).toHaveLength(2);

    const removed = added.removePairingRule('custom');
    expect(removed.shiftPairingRules).toHaveLength(1);
    expect(removed.shiftPairingRules[0].key).toBe('p-to-d');
  });

  test('同じ key の addPairingRule は無視される', () => {
    const set = ConstraintSet.empty('s');
    const dup = set.addPairingRule({ key: 'p-to-d', label: 'dup', pairs: [] });
    expect(dup).toBe(set);
  });
});

describe('ConstraintSet の勤務間インターバルルール CRUD', () => {
  test('addIntervalRule で追加、removeIntervalRule で削除', () => {
    const set = ConstraintSet.empty('s');
    expect(set.shiftIntervalRules).toHaveLength(1);

    const added = set.addIntervalRule({
      key: 'custom',
      fromShiftName: 'カスタム',
      forbiddenNextShiftNames: ['早番'],
    });
    expect(added.shiftIntervalRules).toHaveLength(2);

    const removed = added.removeIntervalRule('custom');
    expect(removed.shiftIntervalRules).toHaveLength(1);
  });

  test('updateIntervalRule で差し替え', () => {
    const set = ConstraintSet.empty('s');
    const original = set.shiftIntervalRules[0];
    const updated = new ShiftIntervalRule({ ...original.state, minRestHours: 12 });
    const result = set.updateIntervalRule(original.key, updated);
    expect(result.shiftIntervalRules[0].minRestHours).toBe(12);
    expect(set.shiftIntervalRules[0].minRestHours).not.toBe(12);
  });
});
