import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { ReactReduxContext } from 'react-redux';
import {
  UrlComment,
  saveComment,
  removeComment,
  type RootState,
  type UrlCommentPlain,
} from '@bublys-org/state-management';

const noopSubscribe = () => () => undefined;

/**
 * その URL に付いているコメントと、書く・開け閉めする口（feature 層）。
 *
 * ★ **ストアが無くても落ちない。** 付箋は ObjectView や表のセルの中に描かれ、
 *   それらは Redux を立てずに描くテストや部品カタログでも使われる。ストアが無ければ
 *   「コメントは無い」と答え、書く口は何もしない。
 *
 * ルール: **空のコメントは持たない。** 空にして離れたら、付けなかったことにする（消す）。
 * 時計はここで読む（スライスは純粋に保つ）。
 */
export function useUrlComment(url: string | undefined) {
  const store = useContext(ReactReduxContext)?.store;
  const subscribe = useMemo(
    () => (store ? (l: () => void) => store.subscribe(l) : noopSubscribe),
    [store]
  );
  const get = (): UrlCommentPlain | undefined =>
    store && url ? (store.getState() as RootState).comments?.byUrl[url] : undefined;
  const plain = useSyncExternalStore(subscribe, get, get);
  const comment = useMemo(() => (plain ? UrlComment.fromPlain(plain) : undefined), [plain]);

  const put = useCallback(
    (next: UrlComment) => {
      if (next !== comment) store?.dispatch(saveComment(next.toPlain()));
    },
    [store, comment]
  );

  const save = useCallback(
    (body: string) => {
      if (!store || !url) return;
      const now = new Date().toISOString();
      const next = comment ? comment.edit(body, now) : UrlComment.create(url, body, now);
      if (next.isBlank) {
        if (comment) store.dispatch(removeComment(url));
        return;
      }
      put(next);
    },
    [store, url, comment, put]
  );

  /**
   * 開け閉めは**いま保存されている姿**に対してやる。付箋の折り返しを押すと、先に
   * 書きかけの確定（blur）が走るので、描いたときの `comment` はもう古いことがある。
   */
  const toggle = useCallback(
    (open: boolean) => {
      const latest = store && url ? (store.getState() as RootState).comments?.byUrl[url] : undefined;
      if (!store || !latest) return;
      const c = UrlComment.fromPlain(latest);
      const next = open ? c.unfold() : c.fold();
      if (next !== c) store.dispatch(saveComment(next.toPlain()));
    },
    [store, url]
  );
  const fold = useCallback(() => toggle(false), [toggle]);
  const unfold = useCallback(() => toggle(true), [toggle]);

  return { comment, save, fold, unfold };
}
