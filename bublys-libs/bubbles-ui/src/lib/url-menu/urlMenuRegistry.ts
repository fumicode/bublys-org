import type { ReactNode } from 'react';
import type { PlainRect } from './urlTarget.js';

/**
 * URL の右クリックメニュー（8 方向）に並ぶ項目の登録簿。
 *
 * OS が用意するのは「URL を名乗る場所を右クリックすると、8 方向に項目が出る」という口だけ。
 * そこに何を置くかは登録で決まる。いまはコメント（右）だけ。
 * 1 つの方向には 1 つしか置けない（後から登録したほうが勝つ）。
 */
export type UrlMenuDirection = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

/** 時計回り、上から。角度（度）は画面座標（右が 0、下が正） */
export const URL_MENU_DIRECTIONS: readonly { dir: UrlMenuDirection; angle: number }[] = [
  { dir: 'n', angle: -90 },
  { dir: 'ne', angle: -45 },
  { dir: 'e', angle: 0 },
  { dir: 'se', angle: 45 },
  { dir: 's', angle: 90 },
  { dir: 'sw', angle: 135 },
  { dir: 'w', angle: 180 },
  { dir: 'nw', angle: -135 },
];

export type UrlMenuTarget = {
  url: string;
  /** 名乗っている要素 */
  element: Element;
  /** 名乗っている要素の、開いた時点の矩形 */
  rect: PlainRect;
};

export type UrlMenuItem = {
  id: string;
  direction: UrlMenuDirection;
  label: string;
  icon: ReactNode;
  /** その場所で使えるか。使えなければ席は空いて見える（省略＝いつでも使える） */
  available?: (target: UrlMenuTarget) => boolean;
  run: (target: UrlMenuTarget) => void;
};

const items = new Map<UrlMenuDirection, UrlMenuItem>();

export function registerUrlMenuItem(item: UrlMenuItem): void {
  items.set(item.direction, item);
}

export function urlMenuItemAt(direction: UrlMenuDirection): UrlMenuItem | undefined {
  return items.get(direction);
}
