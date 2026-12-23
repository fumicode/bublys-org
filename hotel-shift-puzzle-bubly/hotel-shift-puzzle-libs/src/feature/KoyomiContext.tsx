'use client';

/**
 * こよみバブリで設定した内容（カテゴリ列・メモ）を、シフトントンと共有するための Context。
 *
 * アプリ（app.tsx）が Provider を置き、こよみのバブルが書き、勤務表が読む。
 * MVP では useState で持ち、永続化しない。
 */
import { createContext, useContext } from "react";
import { DayMemoBook, KoyomiColumnBook } from "@bublys-org/koyomi-model";

export type KoyomiContextValue = {
  columnBook: KoyomiColumnBook;
  onColumnBookChange: (book: KoyomiColumnBook) => void;
  memoBook: DayMemoBook;
  onMemoBookChange: (book: DayMemoBook) => void;
};

export const KoyomiContext = createContext<KoyomiContextValue | undefined>(undefined);

export function useKoyomi(): KoyomiContextValue | undefined {
  return useContext(KoyomiContext);
}
