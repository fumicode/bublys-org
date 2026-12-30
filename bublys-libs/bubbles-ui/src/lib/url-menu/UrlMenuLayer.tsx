'use client';
import { FC, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RadialMenu } from './RadialMenu.js';
import { findUrlTarget, isTextEntry, visibleRectOf } from './urlTarget.js';
import { registerUrlMenuItem, type UrlMenuTarget } from './urlMenuRegistry.js';
import { CommentIcon } from '../comment/CommentIcon.js';
import { findCommentAnchor, startCommentWriting } from '../comment/commentWriting.js';

/**
 * OS が URL に付けるもの（いまはコメント）の層。画面に 1 つだけ置く（Redux の Provider の内側）。
 *
 * > **URL を名乗っている場所を右クリックすると、8 方向のメニューが出る。**
 *
 * 右クリックは document の 1 か所で受ける。各バブリは何も書かない。
 * 次のときはブラウザの標準メニューのまま:
 * - 文字を打つ場所（貼り付け・スペルチェック。開いた付箋の中もここ）
 * - 文字を選んでいる（コピー）
 * - Shift を押しながら（逃げ道）
 * - どの URL にも入っていない（バブルの外の海など）
 */
registerUrlMenuItem({
  id: 'comment',
  direction: 'e',
  label: 'コメント',
  icon: <CommentIcon size={20} />,
  // 付箋を貼れるのは、貼り場所（CommentMark）を持つ所だけ
  available: (target) => findCommentAnchor(target.element, target.url) !== null,
  run: (target) => {
    const anchor = findCommentAnchor(target.element, target.url);
    if (anchor) startCommentWriting(anchor);
  },
});

type OpenMenu = { x: number; y: number; target: UrlMenuTarget };

export const UrlMenuLayer: FC = () => {
  const [mounted, setMounted] = useState(false);
  const [menu, setMenu] = useState<OpenMenu | null>(null);

  useEffect(() => {
    setMounted(true);
    const onContextMenu = (e: MouseEvent) => {
      if (e.shiftKey || e.defaultPrevented) return;
      const el = e.target instanceof Element ? e.target : null;
      if (isTextEntry(el)) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim() !== '') return;
      const found = findUrlTarget(el);
      if (!found) return;
      e.preventDefault();
      setMenu({
        x: e.clientX,
        y: e.clientY,
        target: { url: found.url, element: found.element, rect: visibleRectOf(found.element) },
      });
    };
    document.addEventListener('contextmenu', onContextMenu);
    return () => document.removeEventListener('contextmenu', onContextMenu);
  }, []);

  if (!mounted || !menu) return null;
  return createPortal(
    <RadialMenu
      x={menu.x}
      y={menu.y}
      target={menu.target}
      onClose={() => setMenu(null)}
      onPick={(item) => {
        setMenu(null);
        item.run(menu.target);
      }}
    />,
    document.body
  );
};
