'use client';

import { type FC, type ReactNode } from "react";
import { LeaveWallet } from "@bublys-org/hotel-shift-puzzle-model";
import { World } from "../objects/world.js";
import { localScopeId } from "../objects/commit.js";
import { LEAVE_WALLET_TYPE } from "../objects/hotelObjects.js";

/** そのスタッフのおやすみ財布の世界に入る（中では財布がこの世界線から読まれ、時間移動で戻る） */
export const LeaveWalletWorld: FC<{ staffId: string | undefined; children: ReactNode }> = ({
  staffId,
  children,
}) => (
  <World
    scopeId={staffId ? localScopeId(LEAVE_WALLET_TYPE, LeaveWallet.idFor(staffId)) : undefined}
  >
    {children}
  </World>
);
