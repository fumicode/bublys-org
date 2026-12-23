'use client';

/**
 * こよみバブリのカテゴリ列をシフトントンと共有するための Context。
 *
 * ScheduleGrid が Provider を置き、こよみカレンダーのバブルルートが消費する。
 * MVP では useState で持ち、永続化しない。
 */
import { createContext, useContext } from "react";
import { KoyomiColumnBook } from "@bublys-org/koyomi-model";

export type KoyomiColumnContextValue = {
  columnBook: KoyomiColumnBook;
  onColumnBookChange: (book: KoyomiColumnBook) => void;
};

export const KoyomiColumnContext = createContext<KoyomiColumnContextValue | undefined>(undefined);

export function useKoyomiColumnBook(): KoyomiColumnContextValue | undefined {
  return useContext(KoyomiColumnContext);
}
