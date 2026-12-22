import { useSyncExternalStore } from 'react';

/**
 * いまどこで付箋を書き始めたか（同時に 1 つだけ）。
 *
 * 右クリックの「コメント」は OS の層から、付箋は付け先の中に描かれる ── 描いている木が
 * 違うので、React の Context ではなくモジュールの小さな置き場でつなぐ。
 * 受け取るのは**貼り場所（`data-comment-anchor`）そのもの**。同じ URL が 2 か所に出ていても、
 * 右クリックした側の付箋だけが書き始める。
 * 書きかけは画面の都合なので、Redux（＝保存されるもの）には置かない。
 */
let current: Element | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function startCommentWriting(anchor: Element): void {
  current = anchor;
  emit();
}

export function finishCommentWriting(anchor: Element): void {
  if (current !== anchor) return;
  current = null;
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** その貼り場所で、いま書き始めたところか */
export function useIsWritingAt(anchor: Element | null): boolean {
  return useSyncExternalStore(
    subscribe,
    () => anchor !== null && current === anchor,
    () => false
  );
}

/** 貼り場所の印（`CommentMark` が置く）。この属性を持つ所にだけ付箋を貼れる */
export const COMMENT_ANCHOR_ATTR = 'data-comment-anchor';

/**
 * 右クリックした場所の貼り場所を探す。
 *
 * > **付箋を貼れるのは、貼り場所を持つ所（ObjectView・バブル・勤務表のセル）だけ。**
 *
 * 名乗っている要素の中、無ければ 1〜2 段外まで見る（バブルは、名乗る箱と貼り場所が兄弟に
 * なっている描き手がある）。URL が同じものだけを拾うので、外へ広げても別の場所には貼らない。
 */
export function findCommentAnchor(element: Element, url: string): Element | null {
  let scope: Element | null = element;
  for (let i = 0; i < 3 && scope; i++) {
    for (const a of Array.from(scope.querySelectorAll(`[${COMMENT_ANCHOR_ATTR}]`))) {
      if (a.getAttribute(COMMENT_ANCHOR_ATTR) === url) return a;
    }
    scope = scope.parentElement;
  }
  return null;
}
