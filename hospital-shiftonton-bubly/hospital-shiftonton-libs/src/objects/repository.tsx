'use client';

/**
 * オブジェクトリポジトリ（統一アクセス）
 *
 * 読みは「いま居る世界」から。どこから読むかは記述子の membership が決める
 * （objects/world.tsx の readScopeOf）。呼び出し側は型だけ書けばよい。
 *   - useObjects(type)        … 一覧（クエリ・購読）
 *   - useObject(type, id)     … 単体（クエリ・購読、読み取り専用）
 *   - useObjectShell(type, id)… シェル。object（現在値）と update（メソッド実行→自動保存）
 *   - useObjectRepo(type)     … 新規作成・削除（save / remove）
 *   - useRemovedIds(type)     … 削除した ID（グローバル台帳の墓標）
 *
 * 書きは commit.ts が記述子の homeScope を見て fan-out する（本籍のローカル世界線＋
 * グローバル台帳）。グローバル台帳は「全世界の最新値インデックス」で、勤務表一覧や
 * スタッフ詳細のような**世界をまたぐ問い合わせ**がここを読む。
 */
import { useMemo, useCallback, useEffect, useState } from "react";
import { useAppSelector, useAppStore } from "@bublys-org/state-management";
import { loadStatesFromIDB, useCasScope } from "@bublys-org/world-line-graph";
import {
  APP_SCOPE_ID,
  currentRefAtHome,
  reviveObject,
  removedIdsOfTypeInScope,
  saveObject,
  removeObject,
} from "./commit.js";
import { homeScopeOf } from "./framework.js";
import { absentInReadScope, readScopeOf, useWorld } from "./world.js";

export { APP_SCOPE_ID };

/** 空の結果を毎回同じ配列で返すための定数（識別子を安定させる） */
const EMPTY_OBJECTS: readonly never[] = [];

/**
 * その型の全オブジェクトを取得（クエリ・購読）
 *
 * useCasScope は毎レンダー新しい scope オブジェクトを返すので、scope を依存にすると
 * 中身が変わっていなくても毎回新しい配列になる。中身が同じなら同じ配列を返すよう、
 * shells（scope 内部で memo 済み）の識別子だけに依存させる。
 * 呼び出し側がこの配列を useMemo/useEffect の依存に置けるようにするため。
 */
export function useObjects<T>(type: string): T[] {
  const world = useWorld();
  const shells = readScopeOf(world, type).shells<T>(type);
  const objects = useMemo(() => shells.map((s) => s.object), [shells]);
  return objects.length === 0 ? (EMPTY_OBJECTS as unknown as T[]) : objects;
}

/**
 * まだ状態が揃っていない（参照はあるのに実データが手元に無い）。
 *
 * メモリ上の CAS は 300 件で頭打ちなので、古い状態は追い出される。追い出されただけの
 * ものを「無い」と読んで既定値を作り直して保存すると、中身のあるオブジェクトを空で
 * 上書きしてしまう。「無ければ作る」を書くときは必ずこれで待つこと。
 */
export function useObjectsPending(): boolean {
  const world = useWorld();
  return world.here.pending || world.app.pending;
}

/**
 * IDで単体取得（クエリ・購読、読み取り専用）
 *
 * 依存は getShell（scope 内部で shells に対して memo 済み）にする。scope そのものは
 * 毎レンダー新しいオブジェクトなので、依存に置くと memo が常に無効になる。
 */
export function useObject<T>(type: string, id: string | undefined): T | undefined {
  const world = useWorld();
  const getShell = readScopeOf(world, type, id).getShell;
  return useMemo(() => {
    if (id === undefined) return undefined;
    return getShell<T>(type, id)?.object;
  }, [getShell, type, id]);
}

/**
 * そのオブジェクトの**本籍の世界**から、いまの値を読む（どの世界に居ても同じ答えになる）。
 *
 * 台帳は「最後に保存した値」なので、本籍の世界で時間移動しても動かない。財布の残高のように、
 * 世界の外（スタッフ詳細）と中（財布）で同じ値を見せたいものはこれで読む。
 * 本籍がまだ生まれていなければ台帳から読む。
 */
export function useObjectAtHome<T>(type: string, id: string | undefined): T | undefined {
  const { app } = useWorld();
  const home = useCasScope((id !== undefined && homeScopeOf(type, id)) || APP_SCOPE_ID);
  const getShell = (home.graph.state.rootNodeId !== null ? home : app).getShell;
  return useMemo(
    () => (id === undefined ? undefined : getShell<T>(type, id)?.object),
    [getShell, type, id]
  );
}

/** まとめて読んだ結果。「無い」（どちらにも居ない）と「まだ読めない」（unread）を分ける */
export type ObjectsAtHome<T> = { objects: ReadonlyMap<string, T>; unread: ReadonlySet<string> };

/**
 * {@link useObjectAtHome} を、たくさんの ID についてまとめて行う（全員の財布の一覧など）。
 *
 * メモリ上の CAS に無い値は永続ストアから取り、**この hook の中に**持つ。CAS に載せ直すと、
 * 件数の上限で別の値を追い出し、それをまた取りに行く、を繰り返しうるため。
 */
export function useObjectsAtHome<T>(type: string, ids: readonly string[]): ObjectsAtHome<T> {
  const store = useAppStore();
  const graphs = useAppSelector((s) => s.worldLineGraph?.graphs);
  const cas = useAppSelector((s) => s.worldLineGraph?.cas);
  const [loaded, setLoaded] = useState<ReadonlyMap<string, unknown>>(new Map());

  const refs = useMemo(
    () => ids.flatMap((id) => currentRefAtHome(store, type, id) ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, type, ids, graphs]
  );
  const result = useMemo(() => {
    const objects = new Map<string, T>();
    const unread = new Set<string>();
    for (const ref of refs) {
      const data = cas?.[ref.hash] ?? loaded.get(ref.hash);
      if (data === undefined || data === null) unread.add(ref.id);
      else objects.set(ref.id, reviveObject<T>(type, data));
    }
    return { objects, unread };
  }, [refs, cas, loaded, type]);

  // 足りない値の一覧が変わったときだけ取りに行く（取れなかったものを取り続けない）
  const missing = refs.filter((r) => result.unread.has(r.id)).map((r) => r.hash).join(",");
  useEffect(() => {
    if (!missing) return;
    let alive = true;
    loadStatesFromIDB(missing.split(","))
      .then((found) => {
        if (alive && found.size > 0) setLoaded((prev) => new Map([...prev, ...found]));
      })
      .catch((e) => console.warn("世界線: 永続ストアから読めませんでした", e));
    return () => {
      alive = false;
    };
  }, [missing]);

  return result;
}

/**
 * シェル。object（現在値）と update（メソッド実行→自動保存）を返す。
 * update(s => s.method()) を呼ぶだけで監視している世界線すべてへ保存される。
 */
export function useObjectShell<T>(
  type: string,
  id: string | undefined
): { object: T | undefined; update: (fn: (obj: T) => T) => void } {
  const object = useObject<T>(type, id);
  const store = useAppStore();
  const update = useCallback(
    (fn: (obj: T) => T) => {
      if (object === undefined) return;
      saveObject(store, type, fn(object));
    },
    [store, type, object]
  );
  return { object, update };
}

/**
 * そのオブジェクトが「本当に無い」か。判定の中身は {@link absentInReadScope}。
 * 「読めないだけ」と区別するための番人なので、本体は純粋関数として別に置いてある。
 */
export function useIsAbsent(type: string, id: string | undefined): boolean {
  const world = useWorld();
  const store = useAppStore();
  return absentInReadScope(store, world, type, id);
}

/** 新規作成・削除（save は監視している世界線すべてへ保存） */
export function useObjectRepo<T>(type: string): {
  save: (obj: T) => void;
  remove: (id: string) => void;
} {
  const store = useAppStore();
  return useMemo(
    () => ({
      save: (obj: T) => saveObject(store, type, obj),
      remove: (id: string) => removeObject(store, type, id),
    }),
    [store, type]
  );
}

/**
 * その型で**削除した** ID（グローバル台帳に墓標があるもの）。
 *
 * 「記録が無い」を、一度も記録していない／削除した、に分けたいときに使う
 * （例: 店舗。削除した店舗の勤務表には「（削除された店舗）」と出す）。
 * 削除はグローバル台帳にも届くので、台帳だけを見ればよい。
 */
export function useRemovedIds(type: string): ReadonlySet<string> {
  const store = useAppStore();
  // 台帳のグラフが変わったときだけ数え直す
  const graphJson = useAppSelector((s) => s.worldLineGraph?.graphs?.[APP_SCOPE_ID]);
  return useMemo(
    () => new Set(removedIdsOfTypeInScope(store, APP_SCOPE_ID, type)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, type, graphJson]
  );
}
