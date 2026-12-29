/**
 * 改めた型名の移行
 *
 * 世界線の参照（StateRef）は型名を持ったまま localStorage・IndexedDB・保存ファイルに残る。
 * 登録名だけ変えると、保存済みのオブジェクトが引けなくなる（空の希望に見える）。
 * そこで、起動時とファイル読み込み時に**旧名の参照を新しい名前へ付け替える**。
 *
 * - 値（CAS）はそのまま。CAS のキーは値だけのハッシュで型名を含まず、ここに並べた改名は
 *   値の形を変えていない。
 * - 世界全体の状態ハッシュ（stateHash）は `型名:id` から作っているので、付け替えたノードと
 *   その子孫は焼き直す（でないと打ち消しスナップが効かなくなる）。
 * - 冪等。旧名の参照が無ければ何もしない。
 *
 * 型名を改めたら、ここに1行足す。値の形まで変えたなら、この移行だけでは足りない。
 */
import { renameTypesInGraphs } from "@bublys-org/world-line-graph";
import { STAFF_SHIFT_WISH_TYPE } from "./shiftontonObjects.js";

/**
 * 旧い型名 → いまの型名。
 *
 * 定数ではなく関数にしているのは、Objects 定義とのあいだに import の循環があるため。
 * モジュールの読み込み時に評価すると、型名の定数がまだ undefined のことがある。
 */
export const legacyTypeNames = (): Readonly<Record<string, string>> => ({
  // 月専用だった希望を「期」に一般化した（#290）
  StaffMonthlyShiftWish: STAFF_SHIFT_WISH_TYPE,
});

type StoreLike = Parameters<typeof renameTypesInGraphs>[0];

/**
 * 保存済みの世界線の旧い型名を、いまの型名に付け替える。
 * @returns 書き換えたスコープ ID の一覧
 */
export function migrateLegacyTypeNames(store: StoreLike): string[] {
  const changed = renameTypesInGraphs(store, legacyTypeNames());
  if (changed.length > 0) {
    console.info(`世界線: 旧い型名の参照を新しい型名に移しました: ${changed.join(", ")}`);
  }
  return changed;
}
