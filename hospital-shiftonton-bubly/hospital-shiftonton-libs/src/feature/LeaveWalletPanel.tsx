'use client';

import { FC, useMemo } from "react";
import { useKeyBindings } from "@bublys-org/bubbles-ui";
import { useAppStore } from "@bublys-org/state-management";
import { LeaveWallet, Staff } from "@bublys-org/hospital-shiftonton-model";
import { LeaveWalletView, applyEntry } from "../ui/LeaveWalletView.js";
import { LEAVE_KIND_LABEL } from "../ui/leaveWords.js";
import { useObject, useObjectsPending } from "../objects/repository.js";
import { saveWithLabel } from "../objects/commit.js";
import { useWorld } from "../objects/world.js";
import { LEAVE_WALLET_TYPE, STAFF_TYPE } from "../objects/hospitalObjects.js";
import { LeaveWalletWorld } from "./LeaveWalletWorld.js";
import { scheduleUndoBindings } from "./scheduleWorldLineKeys.js";
import { todayDay } from "./today.js";

type LeaveWalletPanelProps = {
  staffId?: string;
  /** 財布の世界線バブルの URL（app 層から注入） */
  worldLineUrl?: string;
};

/**
 * おやすみ財布のバブル ── スタッフ 1 人の年休・代休の出納。手でも増減を入れられる。
 *
 * まだ一度も記録していない人の財布は保存されていないので、**空の財布として見せるだけ**にする
 * （読んだだけでは保存しない）。最初の増減で初めて保存され、財布の世界が生まれる。
 */
export const LeaveWalletPanel: FC<LeaveWalletPanelProps> = ({ staffId, worldLineUrl }) => {
  // 名簿は財布の世界のメンバーではないので、世界に入る前に読む
  const staff = useObject<Staff>(STAFF_TYPE, staffId);
  if (!staff) {
    return <div style={{ padding: 16, color: "#666" }}>スタッフを選択してください</div>;
  }
  return (
    <LeaveWalletWorld staffId={staff.id}>
      <LeaveWalletBody staff={staff} worldLineUrl={worldLineUrl} />
    </LeaveWalletWorld>
  );
};

const LeaveWalletBody: FC<{ staff: Staff; worldLineUrl?: string }> = ({ staff, worldLineUrl }) => {
  const store = useAppStore();
  const { here: scope, born } = useWorld();
  useKeyBindings(scheduleUndoBindings(scope));
  const stored = useObject<LeaveWallet>(LEAVE_WALLET_TYPE, LeaveWallet.idFor(staff.id));
  // 「まだ読めていない」と「無い」を分ける。読めていないうちに書き足すと、
  // 中身のある財布を空で（または移動前の中身で）上書きしてしまう
  const pending = useObjectsPending();
  const wallet = useMemo(() => stored ?? LeaveWallet.open({ staffId: staff.id }), [stored, staff.id]);
  const today = useMemo(() => todayDay(), []);

  if (pending && !stored) {
    return <div style={{ padding: 16, color: "#666" }}>読み込み中です</div>;
  }

  const record = (next: LeaveWallet, label: string) =>
    saveWithLabel(store, LEAVE_WALLET_TYPE, next, { before: wallet, label });

  return (
    <LeaveWalletView
      staffName={staff.name}
      wallet={wallet}
      today={today}
      worldLineUrl={worldLineUrl}
      isPast={born && scope.canRedo}
      onRecord={
        pending
          ? undefined
          : (kind, input) =>
              // id の採番はここ（ドメインは採番しない）
              record(
                applyEntry(wallet, kind, input, crypto.randomUUID()),
                `${LEAVE_KIND_LABEL[kind]} ${wallet.amount(kind, input.amount).label} ${
                  input.direction === "grant" ? "付与" : "使用"
                }`
              )
      }
      onRemove={
        pending
          ? undefined
          : (kind, entry) =>
              record(
                wallet.cancel(kind, entry.recordId),
                `${LEAVE_KIND_LABEL[kind]}の${entry.type === "grant" ? "付与" : "使用"}を取り消し`
              )
      }
    />
  );
};
