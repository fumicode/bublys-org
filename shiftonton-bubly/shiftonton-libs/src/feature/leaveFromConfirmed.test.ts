/** 勤務表の確定 → おやすみ財布 の見張り */
import { worldLineGraphSlice, WorldLineGraph } from "@bublys-org/world-line-graph";
import { Day } from "@bublys-org/toki-model";
import {
  CalendarMonthPeriod,
  LeaveWallet,
  SchedulingTable,
  ShiftVocabulary,
  createGovernmentAttendanceKindSet,
} from "@bublys-org/shiftonton-model";
import { registerObjects } from "../objects/framework.js";
import { SHIFTONTON_OBJECTS, LEAVE_WALLET_TYPE } from "../objects/shiftontonObjects.js";
import { currentRefAtHome, localScopeId, reviveObject, saveWithLabel } from "../objects/commit.js";
import { recordConfirmedLeave } from "./leaveFromConfirmed.js";

registerObjects(SHIFTONTON_OBJECTS);

function fakeStore() {
  let state = { worldLineGraph: worldLineGraphSlice.getInitialState() };
  return {
    getState: () => state,
    dispatch: (action: unknown) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      state = { worldLineGraph: worldLineGraphSlice.reducer(state.worldLineGraph, action as any) };
    },
    /** メモリ上の CAS から値が追い出された状態にする（参照は残る） */
    evict: () => {
      state = { worldLineGraph: { ...state.worldLineGraph, cas: {} } };
    },
  };
}
type Store = ReturnType<typeof fakeStore>;

const walletOf = (store: Store, staffId: string): LeaveWallet | undefined => {
  const ref = currentRefAtHome(store, LEAVE_WALLET_TYPE, staffId);
  return ref && reviveObject<LeaveWallet>(LEAVE_WALLET_TYPE, store.getState().worldLineGraph.cas[ref.hash]);
};
const nodeCount = (store: Store, staffId: string) =>
  Object.keys(
    WorldLineGraph.fromJSON(store.getState().worldLineGraph.graphs[localScopeId(LEAVE_WALLET_TYPE, staffId)]).state
      .nodes
  ).length;

const period = CalendarMonthPeriod.of(2026, 6);
const days = period.days();
const vocabulary = ShiftVocabulary.of([], createGovernmentAttendanceKindSet("t").kinds);
const TODAY = Day.of(2026, 7, 1);
const noIDB = async () => new Map<string, unknown>();
const schedule = SchedulingTable.create({ id: "s", storeId: "store-1", period })
  .setCell("a", days[2], { kind: "day-off", reason: "annual-leave" })
  .setCell("a", days[9], { kind: "day-off", reason: "am-annual-leave" });
const confirm = (store: Store, s: SchedulingTable) =>
  recordConfirmedLeave(store, {
    confirmedId: "store-1:2026-06",
    schedule: s,
    staffIds: ["a", "b"],
    vocabulary,
    loadStates: noIDB,
  });

describe("勤務表の確定で、年休が財布の使用になる", () => {
  it("年休のある人の財布だけが動く（無い人の財布は作らない）", async () => {
    const store = fakeStore();
    const empty = LeaveWallet.open({ staffId: "a" });
    saveWithLabel(
      store,
      LEAVE_WALLET_TYPE,
      empty.grant("annual", { id: "g", amount: { days: 10 }, grantedOn: Day.of(2026, 4, 1), reason: "" }),
      { before: empty, label: "付与" }
    );

    expect(await confirm(store, schedule)).toEqual({ updated: ["a"], unreadable: [] });
    expect(walletOf(store, "a")?.balanceOn("annual", TODAY).label).toBe("8日4時間");
    expect(walletOf(store, "b")).toBeUndefined();
  });

  it("★ 同じ中身で確定し直しても財布は動かず、年休を外して確定し直すと戻る", async () => {
    const store = fakeStore();
    await confirm(store, schedule);
    const nodes = nodeCount(store, "a");
    expect(await confirm(store, schedule)).toEqual({ updated: [], unreadable: [] });
    expect(nodeCount(store, "a")).toBe(nodes);

    await confirm(store, schedule.setCell("a", days[2], { kind: "work", shiftId: "shift-A" }));
    expect(walletOf(store, "a")?.ledger("annual").filter((e) => e.type === "use")).toHaveLength(1);
  });

  it("★ 財布の中身が読めない人には触らない（空で上書きしない）", async () => {
    const store = fakeStore();
    await confirm(store, schedule);
    const before = currentRefAtHome(store, LEAVE_WALLET_TYPE, "a");
    store.evict();
    const later = schedule.setCell("a", days[12], { kind: "day-off", reason: "annual-leave" });
    expect(await confirm(store, later)).toEqual({ updated: [], unreadable: ["a"] });
    expect(currentRefAtHome(store, LEAVE_WALLET_TYPE, "a")).toEqual(before);
  });
});
