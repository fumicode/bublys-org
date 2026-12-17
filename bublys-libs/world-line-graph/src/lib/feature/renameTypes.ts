import { WorldLineGraph, type WorldLineGraphJson } from '../domain/WorldLineGraph';
import { setGraph } from './worldLineGraphSlice';

type StoreLike = {
  getState: () => {
    worldLineGraph?: { graphs?: Record<string, WorldLineGraphJson> };
  };
  dispatch: (action: unknown) => void;
};

/**
 * 型名を改めたとき、保存済みの世界線を新しい名前に移す。
 *
 * 世界線の参照（StateRef）は型名を持ったまま localStorage・IndexedDB・保存ファイルに残るので、
 * 登録名だけ変えると古い参照が引けなくなる。`renames`（旧名 → 新名）に従って、
 * **全スコープ**の参照を付け替え、stateHash を焼き直す（{@link WorldLineGraph.renameType}）。
 *
 * - CAS は触らない。CAS のキーは値だけから作ったハッシュで、型名を含まない。
 *   値の形が変わらない改名ならそのまま引ける（形も変えたなら、この移行だけでは足りない）。
 * - スコープ ID（`型名:id`）は付け替えない。改名した型が自分のローカル世界線を持つなら、
 *   スコープ ID の移し替えも別に要る。
 * - 冪等。旧名の参照が無いスコープは dispatch しない（setGraph は IndexedDB への書き込みを起こす）。
 *
 * @returns 書き換えたスコープ ID の一覧
 */
export function renameTypesInGraphs(store: StoreLike, renames: Record<string, string>): string[] {
  const graphs = store.getState().worldLineGraph?.graphs ?? {};
  const changed: string[] = [];
  for (const [scopeId, json] of Object.entries(graphs)) {
    if (!json) continue;
    const before = WorldLineGraph.fromJSON(json);
    const after = Object.entries(renames).reduce((g, [from, to]) => g.renameType(from, to), before);
    if (after === before) continue;
    store.dispatch(setGraph({ scopeId, graph: after.toJSON() }));
    changed.push(scopeId);
  }
  return changed;
}
