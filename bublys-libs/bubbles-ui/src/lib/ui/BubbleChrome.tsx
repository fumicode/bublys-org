"use client";
/**
 * バブルのヘッダーの題名と、フッターの部品を、中身から差し込む口。
 *
 * 中身のコンポーネントの中で書く。器（バブルの UI）が差し込み先を用意していれば、そこへ描かれる
 * （portal なので、中身と同じ状態・同じ Context のまま）。用意していない器では、その場にそのまま描く
 * ── どの器でも、書いたものが消えることはない。
 *
 * ```tsx
 * <BubbleHeader title="2026年8月の勤務表" />
 * <BubbleFooter><span>世界線ビュー</span></BubbleFooter>
 * ```
 */
import { type CSSProperties, type FC, type ReactNode, createContext, useContext } from "react";
import { createPortal } from "react-dom";

export type BubbleChromeSlots = {
  /** ヘッダーの差し込み先。無ければ、その場に描く */
  header: HTMLElement | null;
  /** フッターの差し込み先。無ければ、その場に描く */
  footer: HTMLElement | null;
};

export const BubbleChromeContext = createContext<BubbleChromeSlots | null>(null);

/**
 * バブルの題名。器がヘッダーを持っていればヘッダーに、持っていなければその場に見出しとして描く。
 * ヘッダーに出すのは題名だけ ── ボタンなどの操作は中身に置く。
 */
export const BubbleHeader: FC<{ title: ReactNode }> = ({ title }) => {
  const target = useContext(BubbleChromeContext)?.header ?? null;
  if (target) return createPortal(<span data-bubble-title="">{title}</span>, target);
  return <h3 data-bubble-title="" style={INLINE_TITLE}>{title}</h3>;
};

const INLINE_TITLE: CSSProperties = { margin: 0 };

export const BubbleFooter: FC<{ children?: ReactNode }> = ({ children }) => {
  const target = useContext(BubbleChromeContext)?.footer ?? null;
  return target ? createPortal(children, target) : <>{children}</>;
};
