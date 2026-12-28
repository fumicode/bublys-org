"use client";
/**
 * 曼荼羅の世界線 ── 姿の移り変わりを節目ごとに記録し、ブラウザの URL と「戻る・進む」につなぐ。
 *
 *   記録する   木が変わった／居る泡が変わった → 新しい節。アドレスは `<base>@<節>` になり、履歴が 1 つ伸びる
 *   戻す       戻る・進む・URL を直に開く → その節へ移り、海がその姿に戻る
 *
 * ★ 書いたものを読み返して、また書かない。最後に書いた／戻した姿の印（seal）を覚えておき、同じなら何もしない。
 * ★ 履歴を積むのは「新しい節が生まれた」ときだけ。節を移っただけ（戻る・進む）では積まない。
 * 旧 `useBrowserRootArrangementWorldLine`（bubbles-ui）と同じ約束で動く。
 */
import { type FC, useEffect, useRef } from 'react';
import { beginIntent, useCasScope } from '@bublys-org/world-line-graph';
import { defineDomainObjects } from '@bublys-org/domain-registry';
import { useAppStore } from '@bublys-org/state-management';
import { makeSnapshotCodec } from '@bublys-org/bubbles-ui';
import {
  MANDARA_ARRANGEMENT_ID, MANDARA_ARRANGEMENT_TYPE, MandaraArrangement, type MandaraArrangementPlain,
} from '@bublys-org/bubble-mandara';
import type { MandaraWorld } from './useMandara.js';

/** DomainRegistryProvider に足す登録（アプリの登録と合成して渡す） */
export const MANDARA_ARRANGEMENT_DOMAIN = defineDomainObjects({
  [MANDARA_ARRANGEMENT_TYPE]: {
    class: MandaraArrangement,
    fromJSON: (json: unknown) => MandaraArrangement.fromPlain(json as MandaraArrangementPlain),
    toJSON: (a: MandaraArrangement) => a.toPlain(),
    getId: (a: MandaraArrangement) => a.id,
  },
});

export type MandaraWorldLineOptions = {
  /** 世界線を置く場所の名前（アプリの中で 1 つ） */
  readonly scopeId: string;
  /** アドレスの頭の名前。既定は `universe` ＝ `universe@<節>` */
  readonly base?: string;
  /**
   * アドレスをどこに書くか。
   * - `path`（既定）：`/universe@<節>`。単体アプリ向け（旧 bubble-ui と同じ形）
   * - `hash`：`#universe@<節>`。ページのパスを別の目的で使っている所向け
   */
  readonly address?: 'path' | 'hash';
};

type GraphsState = { worldLineGraph?: { graphs?: Record<string, { nodes?: Record<string, unknown>; apexNodeId?: string | null }> } };

// Next.js のルーターを経由せずに履歴を書く（経由すると、節を移るたびにページ遷移として扱われる）。
// いまのエントリの state は引き継ぐ（Next の印を落とすと、戻る・進むがフルリロードになる）。
const historyState = (node: string) => ({ ...((window.history.state as Record<string, unknown> | null) ?? {}), node });
const pushAddress = (node: string, url: string) => History.prototype.pushState.call(window.history, historyState(node), '', url);
const replaceAddress = (node: string, url: string) => History.prototype.replaceState.call(window.history, historyState(node), '', url);

export const MandaraWorldLine: FC<{
  options: MandaraWorldLineOptions;
  world: MandaraWorld;
  restore: (world: MandaraWorld) => void;
}> = ({ options, world, restore }) => {
  const { scopeId, base = 'universe', address = 'path' } = options;
  const store = useAppStore();
  const scope = useCasScope(scopeId);
  const apexId = scope.graph.getApex()?.id ?? null;

  const codec = useRef(makeSnapshotCodec(base)).current;
  const nodeInAddress = (): string | null =>
    address === 'hash'
      ? codec.decode(decodeURIComponent(window.location.hash.replace(/^#/, '')))
      : codec.decode(decodeURIComponent(window.location.pathname.replace(/^\//, '')));
  const addressOf = (node: string): string =>
    address === 'hash'
      ? `${window.location.pathname}${window.location.search}#${codec.encode(node)}`
      : `/${codec.encode(node)}${window.location.search}${window.location.hash}`;

  /** 最後に記録した／戻した姿の印 */
  const mark = useRef('');
  /** はじめに記録があったか。あったなら、戻し終えるまで種の姿を記録しない（記録を種で上書きしない） */
  const hadRecord = useRef<boolean | null>(null);
  if (hadRecord.current === null) hadRecord.current = Object.keys(scope.graph.state.nodes ?? {}).length > 0;
  const restoredOnce = useRef(false);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  /** いま描いている姿（戻す直前の姿を覚えるのに使う） */
  const worldRef = useRef(world);
  worldRef.current = world;
  /**
   * 戻す直前の姿。戻した結果が届くまでの 1 回、記録の effect は**この古い姿のまま**走る
   * ── それを書くと、開き直すたびに「種の姿」と「戻した姿」の節が 1 つずつ余計に増える。
   */
  const stale = useRef<MandaraWorld | null>(null);

  const hasNode = useRef<(id: string) => boolean>(() => false);
  hasNode.current = (id) => !!scope.graph.state.nodes[id];
  const moveTo = useRef(scope.moveTo);
  moveTo.current = scope.moveTo;

  // いま居る節の姿へ戻す
  useEffect(() => {
    if (!apexId) return;
    const shell = scope.getShell<MandaraArrangement>(MANDARA_ARRANGEMENT_TYPE, MANDARA_ARRANGEMENT_ID);
    if (!shell) return;
    restoredOnce.current = true;
    const seal = shell.object.seal;
    if (seal === mark.current) return;
    mark.current = seal;
    stale.current = worldRef.current;
    restoreRef.current({ mandara: shell.object.mandara, viewpoint: shell.object.viewpoint });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apexId, scope.getShell]);

  // 姿が変わったら記録する。新しい節が生まれたら、履歴を 1 つ積む
  const currentId = world.viewpoint.currentId;
  useEffect(() => {
    if (hadRecord.current && !restoredOnce.current) return;
    if (world === stale.current) return;
    stale.current = null;
    const next = MandaraArrangement.of(world.mandara, world.viewpoint);
    const seal = next.seal;
    if (seal === mark.current) return;
    mark.current = seal;
    const graphOf = () => (store.getState() as GraphsState).worldLineGraph?.graphs?.[scopeId];
    const before = graphOf()?.nodes ?? {};
    beginIntent();
    const shell = scope.getShell<MandaraArrangement>(MANDARA_ARRANGEMENT_TYPE, MANDARA_ARRANGEMENT_ID);
    if (shell) shell.update(() => next);
    else scope.addObject(MANDARA_ARRANGEMENT_TYPE, next);
    const after = graphOf()?.apexNodeId ?? null;
    if (after && !before[after]) {
      if (settled.current) pushAddress(after, addressOf(after));
      else replaceAddress(after, addressOf(after));
      settled.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world.mandara, currentId]);

  // アドレスは、いつも「いま居る節」を指す。はじめだけ、アドレスが先に指している節があればそこへ移る
  const settled = useRef(false);
  useEffect(() => {
    if (!apexId) return;
    if (!settled.current) {
      settled.current = true;
      const wanted = nodeInAddress();
      if (wanted && wanted !== apexId && hasNode.current(wanted)) { beginIntent(); moveTo.current(wanted); return; }
    }
    if (nodeInAddress() !== apexId) replaceAddress(apexId, addressOf(apexId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apexId]);

  // 戻る・進む → アドレスの節へ移る（持っていない節は無視する）
  useEffect(() => {
    const onPop = () => {
      const id = nodeInAddress();
      if (!id || !hasNode.current(id)) return;
      beginIntent();
      moveTo.current(id);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
};
