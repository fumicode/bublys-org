"use client";
import { useCallback, useMemo, useRef, useState } from 'react';
import { type Cell, Mandara, type OpenOptions, type ResolveUrl, Viewpoint } from '@bublys-org/bubble-mandara';
import type { MandaraMode } from '@bublys-org/bubble-mandara-ui';

export type MandaraWorld = { readonly mandara: Mandara; readonly viewpoint: Viewpoint };

export type MandaraApi = {
  /** 開く。置き場所は場の前例が決める。開いたら、その泡にカーソルが載る */
  open: (url: string, openerId: string, opt?: OpenOptions) => string | null;
  /** 閉じる。配下の泡も一緒に閉じる（keepChildren なら子は引き上げて残す） */
  close: (id: string, keepChildren?: boolean) => void;
  hasUrl: (url: string) => boolean;
  rootId: () => string;
  setMandara: (m: Mandara) => void;
  resize: (id: string, size: { w: number; h: number } | null) => void;
  /** 記録してある姿に戻す（世界線の節へ移ったとき） */
  restore: (world: MandaraWorld) => void;
  setViewpoint: (v: Viewpoint) => void;
  setMode: (m: MandaraMode) => void;
};

/**
 * 曼荼羅の状態。木（Mandara）と視点（Viewpoint）を 1 つの値で持つ
 * ── 泡を消したときに視点を立て直す、といった「両方に効く操作」を 1 回の更新で済ませるため。
 * ロジックは集約の側にある。ここは「取り出す → メソッドを呼ぶ → 置き直す」だけ。
 */
export function useMandara(init: () => MandaraWorld, resolve: ResolveUrl) {
  const [world, setWorld] = useState<MandaraWorld>(init);
  const [mode, setMode] = useState<MandaraMode>('use');
  const ref = useRef(world);
  ref.current = world;
  const resolveRef = useRef(resolve);
  resolveRef.current = resolve;

  const commit = useCallback((next: MandaraWorld) => { ref.current = next; setWorld(next); }, []);

  const api = useMemo<MandaraApi>(() => ({
    open: (url, openerId, opt) => {
      const { mandara, viewpoint } = ref.current;
      const r = mandara.open(url, mandara.has(openerId) ? openerId : viewpoint.currentId, resolveRef.current, opt);
      if (!r) return null;
      /**
       * 開いても、視点は動かない（膜も開いたまま）── 開いたものは、そばに出るだけ。
       * 物のそばに浮く泡だけは、開いてすぐ使える（入って膜が開く。浮かせている泡も開いたまま）。
       * 今いる泡が消えた（落として移した）ときは立て直す。
       */
      const next = r.mandara.isFloating(r.id) ? viewpoint.lookAt(r.mandara, r.id) : viewpoint.reconcile(mandara, r.mandara);
      commit({ mandara: r.mandara, viewpoint: next });
      return r.id;
    },
    close: (id, keepChildren) => {
      const { mandara, viewpoint } = ref.current;
      const next = mandara.remove(id, { keepChildren });
      commit({ mandara: next, viewpoint: viewpoint.reconcile(mandara, next) });
    },
    hasUrl: (url) => !!ref.current.mandara.findByUrl(url),
    rootId: () => ref.current.mandara.rootId,
    setMandara: (m) => commit({ mandara: m, viewpoint: ref.current.viewpoint.reconcile(ref.current.mandara, m) }),
    resize: (id, size) => commit({ mandara: ref.current.mandara.resize(id, size), viewpoint: ref.current.viewpoint }),
    restore: (w) => commit(w),
    setViewpoint: (v) => {
      // カーソルが載った泡は「触った」ことにする（あふれたとき、古く触った泡から畳むため）
      const { mandara, viewpoint } = ref.current;
      const under = (p: Viewpoint) =>
        p.isAroundObject ? mandara.at(p.currentId, p.cursor, p.center)?.id
          : p.cursor === 5 ? p.currentId : mandara.at(p.currentId, p.cursor)?.id;
      const now = under(v);
      commit({ mandara: now && now !== under(viewpoint) && mandara.has(now) ? mandara.touch(now) : mandara, viewpoint: v });
    },
    setMode,
  }), [commit]);

  return { ...world, world, mode, api };
}

/** はじめの海を作る：根を決め、種の url を順に開く */
export function seedMandara(
  resolve: ResolveUrl, rootUrl: string | undefined, seeds: readonly (string | { url: string; cell: Cell })[],
): MandaraWorld {
  let mandara = rootUrl && resolve(rootUrl) ? Mandara.create(rootUrl, resolve) : Mandara.createSea();
  for (const seed of seeds) {
    const url = typeof seed === 'string' ? seed : seed.url;
    // 種の最初の子は、道筋が言う（`firstChildren`）。開く処理がそのまま開く
    const r = mandara.open(url, mandara.rootId, resolve, typeof seed === 'string' ? { keep: true } : { cell: seed.cell, keep: true });
    if (r) mandara = r.mandara;
  }
  return { mandara, viewpoint: Viewpoint.at(mandara.rootId) };
}
