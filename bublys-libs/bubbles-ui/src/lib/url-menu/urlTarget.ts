/**
 * 「URL を名乗っている場所」を DOM から探す。
 *
 * > **`data-url` を名乗っている要素は、右クリックでメニューが出る。**
 *
 * 使う側は何も書かない。ObjectView も UrledPlace も `urlProps` も、名乗れば対象になる。
 * 入れ子のときは**いちばん内側**（指した本人）が対象 ── ダブルクリックで開くときと同じ決まり。
 * どの `data-url` にも入っていなければ、そこを包んでいるバブル自身（`data-bubble-url`）が対象。
 */

/** バブルの箱が自分の URL を名乗る属性（`data-url` にしないのは、下の注のため） */
export const BUBBLE_URL_ATTR = 'data-bubble-url';

/**
 * 「名乗るだけで、押しても何も開かない」場所の印（勤務表のセルなど）。
 *
 * ★ `data-url` の上で押すと、バブルは自分にフォーカスしない（その要素が子を開いて、
 *   フォーカスは開いた子が受け持つため。`BubbleView` の handleMouseDown）。
 *   開かない場所でそれをやると、セルを押しても表が前に出なくなるので、印で分ける。
 */
export const ADDRESS_ONLY_ATTR = 'data-url-address-only';

/** 押すと子を開きうる `data-url`。バブルがフォーカスを譲る相手はこれだけ */
export const OPENING_URL_SELECTOR = `[data-url]:not([${ADDRESS_ONLY_ATTR}])`;

export type UrlTarget = {
  url: string;
  /** 名乗っている要素（コメントの吹き出しを寄せる先） */
  element: Element;
};

/** `start` から外へ辿って、いちばん内側の URL を名乗る要素を探す */
export function findUrlTarget(start: Element | null): UrlTarget | null {
  let el: Element | null = start?.closest('[data-url]') ?? null;
  while (el) {
    const url = el.getAttribute('data-url');
    // ObjectView は URL が無いとき空の data-url を描く。それは名乗っていない
    if (url) return { url, element: el };
    el = el.parentElement?.closest('[data-url]') ?? null;
  }
  const bubble = start?.closest(`[${BUBBLE_URL_ATTR}]`) ?? null;
  const bubbleUrl = bubble?.getAttribute(BUBBLE_URL_ATTR);
  if (bubble && bubbleUrl) return { url: bubbleUrl, element: bubble };
  return null;
}

/**
 * 文字を打つ場所か。ここではブラウザの標準メニュー（貼り付け・スペルチェック）を残す。
 */
export function isTextEntry(el: Element | null): boolean {
  if (!el) return false;
  return !!el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
}

export type PlainRect = { left: number; top: number; right: number; bottom: number };

/**
 * 要素の見えている矩形。UrledPlace は `display: contents` で箱を持たないので、
 * そのときは子の矩形を合わせたものを返す。
 */
export function visibleRectOf(el: Element): PlainRect {
  const r = el.getBoundingClientRect();
  if (r.width > 0 || r.height > 0) return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  let acc: PlainRect | null = null;
  for (const child of Array.from(el.children)) {
    const c = visibleRectOf(child);
    if (c.right - c.left === 0 && c.bottom - c.top === 0) continue;
    acc = acc
      ? {
          left: Math.min(acc.left, c.left),
          top: Math.min(acc.top, c.top),
          right: Math.max(acc.right, c.right),
          bottom: Math.max(acc.bottom, c.bottom),
        }
      : c;
  }
  return acc ?? { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}
