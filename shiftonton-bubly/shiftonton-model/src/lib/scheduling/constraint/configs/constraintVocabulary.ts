import type {
  ConstraintConfig,
  ConstraintConfigDeserializer,
} from "../ConstraintConfig.js";
import type { FormatId } from "../../../organization/Format.js";
import { hotelConfigDeserializer } from "./hotelConfigDeserializer.js";
import { governmentConfigDeserializer } from "./governmentConfigDeserializer.js";
import { hospitalConfigDeserializer } from "./hospitalConfigDeserializer.js";

/**
 * 制約の「読み方」と「持ち方」を分ける。
 *
 * - **読むときは、どの制約も読める**（{@link allConfigDeserializer}）。
 *   保存されているものを、読む側の都合で落とさない。落とすと次の保存で消える。
 * - **どの制約を持つかは、形態が決める**（{@link constraintVocabularyOf}）。
 *   効くのは制約セットを新しく作るときだけ（`ConstraintSet.empty(id, 語彙)`）。
 *
 * 形態は店舗が持つので、勤務表の制約はその勤務表の店舗の形態で決まる。
 * デプロイ全体で1つに決めない（ホテルと行政を同じデプロイに置ける）。
 */
const VOCABULARY_BY_FORMAT: Record<FormatId, ConstraintConfigDeserializer> = {
  hotel: hotelConfigDeserializer,
  government: governmentConfigDeserializer,
  hospital: hospitalConfigDeserializer,
};

/** その形態の制約セットが持つ制約（新しく作るときの顔ぶれ） */
export const constraintVocabularyOf = (formatId: FormatId): ConstraintConfigDeserializer =>
  VOCABULARY_BY_FORMAT[formatId];

/** どの形態の制約も読める deserializer（保存されているものを落とさない） */
export const allConfigDeserializer: ConstraintConfigDeserializer = (
  key: string,
  state: unknown,
): ConstraintConfig | undefined => {
  for (const vocabulary of new Set(Object.values(VOCABULARY_BY_FORMAT))) {
    const config = vocabulary(key, state);
    if (config) return config;
  }
  return undefined;
};
