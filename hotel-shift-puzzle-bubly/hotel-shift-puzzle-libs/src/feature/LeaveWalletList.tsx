'use client';

import { FC, useMemo } from "react";
import { LeaveWallet, Staff } from "@bublys-org/hotel-shift-puzzle-model";
import { LeaveWalletListView } from "../ui/LeaveWalletListView.js";
import { useObjects, useObjectsAtHome } from "../objects/repository.js";
import { LEAVE_WALLET_TYPE, STAFF_TYPE } from "../objects/hotelObjects.js";
import { sortByUrgency } from "./leaveWalletOrder.js";
import { todayDay } from "./today.js";

/** 名簿の全員のおやすみ財布の一覧（読むだけ。まだ記録の無い人は空の財布として出す） */
export const LeaveWalletList: FC<{ walletUrl: (staffId: string) => string }> = ({ walletUrl }) => {
  const staffList = useObjects<Staff>(STAFF_TYPE);
  const ids = useMemo(() => staffList.map((s) => LeaveWallet.idFor(s.id)), [staffList]);
  const { objects, unread } = useObjectsAtHome<LeaveWallet>(LEAVE_WALLET_TYPE, ids);
  const today = useMemo(() => todayDay(), []);
  const rows = useMemo(
    () =>
      sortByUrgency(
        staffList.map((staff) => {
          const id = LeaveWallet.idFor(staff.id);
          return {
            staffId: staff.id,
            staffName: staff.name,
            departmentId: staff.departmentId,
            wallet: unread.has(id)
              ? undefined
              : objects.get(id) ?? LeaveWallet.open({ staffId: staff.id }),
          };
        }),
        today
      ),
    [staffList, objects, unread, today]
  );
  return <LeaveWalletListView rows={rows} today={today} walletUrl={walletUrl} />;
};
