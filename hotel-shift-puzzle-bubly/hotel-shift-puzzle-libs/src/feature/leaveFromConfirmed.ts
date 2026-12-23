/**
 * 勤務表の確定を、おやすみ財布へ届ける。
 *
 * ルール：**確定版に入っている年休は、その人の財布で「使用」になる。出どころは確定版。**
 * 確定版は店舗×期で 1 つなので、確定し直すとその確定版ぶんの記録がまるごと入れ替わる
 * （二重に引かれない。年休を外して確定し直せば戻る）。中身が変わらない人の財布には触らない。
 */
import { loadStatesFromIDB } from "@bublys-org/world-line-graph";
import {
  LeaveWallet,
  annualLeaveUseOf,
  type SchedulingTable,
  type ShiftVocabulary,
} from "@bublys-org/hotel-shift-puzzle-model";
import { currentRefAtHome, reviveObject, saveWithLabel } from "../objects/commit.js";
import { LEAVE_WALLET_TYPE } from "../objects/hotelObjects.js";

type StoreLike = Parameters<typeof saveWithLabel>[0];

export type ConfirmedLeaveResult = {
  /** 財布が動いた人 */
  updated: string[];
  /** 財布の中身が読めず、触らなかった人（空で上書きしないため） */
  unreadable: string[];
};

export async function recordConfirmedLeave(
  store: StoreLike,
  {
    confirmedId,
    schedule,
    staffIds,
    vocabulary,
    loadStates = loadStatesFromIDB,
  }: {
    /** 確定版の id（財布の記録の出どころになる） */
    confirmedId: string;
    schedule: SchedulingTable;
    staffIds: readonly string[];
    /** 勤務表の言葉（古い記録の略号を id に読み替える） */
    vocabulary: ShiftVocabulary;
    loadStates?: (hashes: string[]) => Promise<Map<string, unknown>>;
  }
): Promise<ConfirmedLeaveResult> {
  const label = `${schedule.period.label}の勤務表`;
  const result: ConfirmedLeaveResult = { updated: [], unreadable: [] };
  for (const staffId of staffIds) {
    const use = annualLeaveUseOf(schedule, staffId, vocabulary, `${label}（年休）`);
    const wallet = await walletAtHome(store, staffId, loadStates);
    if (wallet === "unreadable") {
      result.unreadable.push(staffId);
      continue;
    }
    const next = wallet.replaceFrom(confirmedId, use);
    if (next === wallet) continue;
    saveWithLabel(store, LEAVE_WALLET_TYPE, next, { before: wallet, label: `${label}を確定` });
    result.updated.push(staffId);
  }
  return result;
}

/** その人の財布のいま。まだ無ければ空の財布。参照はあるのに値が取れなければ "unreadable" */
async function walletAtHome(
  store: StoreLike,
  staffId: string,
  loadStates: (hashes: string[]) => Promise<Map<string, unknown>>
): Promise<LeaveWallet | "unreadable"> {
  const ref = currentRefAtHome(store, LEAVE_WALLET_TYPE, LeaveWallet.idFor(staffId));
  if (!ref) return LeaveWallet.open({ staffId });
  const data =
    store.getState().worldLineGraph?.cas?.[ref.hash] ?? (await loadStates([ref.hash])).get(ref.hash);
  if (data === undefined || data === null) return "unreadable";
  return reviveObject<LeaveWallet>(LEAVE_WALLET_TYPE, data);
}
