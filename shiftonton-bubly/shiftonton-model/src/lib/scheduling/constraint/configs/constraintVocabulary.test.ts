import { ConstraintSet } from '../ConstraintSet.js';
import { AffinityRulesConfig } from './AffinityRulesConfig.js';
import { DayOffPlacementConfig } from './DayOffPlacementConfig.js';
import { ShiftIntervalConfig } from './ShiftIntervalConfig.js';
import { allConfigDeserializer, constraintVocabularyOf } from './constraintVocabulary.js';

describe('制約の読み方と持ち方', () => {
  test('どの制約を持つかは形態が決める（新しく作るとき）', () => {
    const hotel = ConstraintSet.empty('h', constraintVocabularyOf('hotel'));
    const government = ConstraintSet.empty('g', constraintVocabularyOf('government'));
    expect(hotel.getConfig(DayOffPlacementConfig.KEY)).toBeDefined();
    expect(hotel.getConfig(AffinityRulesConfig.KEY)).toBeUndefined();
    expect(government.getConfig(AffinityRulesConfig.KEY)).toBeDefined();
    expect(government.getConfig(ShiftIntervalConfig.KEY)).toBeUndefined();
  });

  test('読むときは、どの形態で作った制約セットもそのまま読める（落とさない）', () => {
    for (const formatId of ['hotel', 'government', 'hospital'] as const) {
      const original = ConstraintSet.empty('s', constraintVocabularyOf(formatId));
      const restored = ConstraintSet.fromPlain(original.toPlain());
      expect(restored.toPlain()).toEqual(original.toPlain());
    }
  });

  test('知らないキーだけは読まない', () => {
    expect(allConfigDeserializer('no-such-config', {})).toBeUndefined();
  });
});
