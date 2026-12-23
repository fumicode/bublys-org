/**
 * 一覧の並び ── 手を打つべき人から：不足のある人 → 消えるのが近い人 → 残りの無い人。
 * 年休と代休のどちらが先に消えるかは問わない。同じなら名簿の順のまま。
 */
import type { Day } from "@bublys-org/toki-model";
import { LEAVE_KINDS, type LeaveWallet } from "@bublys-org/hospital-shiftonton-model";

export function sortByUrgency<T extends { wallet: LeaveWallet | undefined }>(
  rows: readonly T[],
  today: Day
): T[] {
  const urgencyOf = ({ wallet }: T): number => {
    if (!wallet) return Infinity;
    if (LEAVE_KINDS.some((kind) => !wallet.shortage(kind).isZero)) return -1;
    return Math.min(
      ...LEAVE_KINDS.map((kind) => wallet.nextExpiring(kind, today)?.daysLeftFrom(today) ?? Infinity)
    );
  };
  return rows
    .map((row) => ({ row, urgency: urgencyOf(row) }))
    .sort((a, b) => (a.urgency === b.urgency ? 0 : a.urgency - b.urgency))
    .map(({ row }) => row);
}
