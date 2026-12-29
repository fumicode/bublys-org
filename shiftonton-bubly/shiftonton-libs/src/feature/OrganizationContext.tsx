'use client';

/**
 * 「今選んでいる組織」を提供する Context。
 *
 * .env での業界切り替えを置き換える。Organization を1つ選ぶと、
 * formatId がすべてのコンポーネントに行き渡る。
 *
 * アプリ（app.tsx）が OrganizationProvider を置き、
 * 各 feature コンポーネントが useCurrentOrganization() で読む。
 */
import { createContext, useContext } from "react";
import type { Organization } from "@bublys-org/shiftonton-model";

const OrganizationContext = createContext<Organization | undefined>(undefined);

export const OrganizationContextProvider = OrganizationContext.Provider;

/**
 * 今選んでいる組織を返す。Provider の外で呼ぶと undefined。
 */
export function useCurrentOrganization(): Organization | undefined {
  return useContext(OrganizationContext);
}
