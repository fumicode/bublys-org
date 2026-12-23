/** おやすみ財布の世界線（残高の変わった経緯）の見張り */
import { worldLineGraphSlice, WorldLineGraph } from "@bublys-org/world-line-graph";
import { Day } from "@bublys-org/toki-model";
import { LeaveWallet } from "@bublys-org/hospital-shiftonton-model";
import { registerObjects } from "../objects/framework.js";
import { HOSPITAL_OBJECTS, LEAVE_WALLET_TYPE } from "../objects/hospitalObjects.js";
import { localScopeId, saveWithLabel } from "../objects/commit.js";
import { isDocumentScope } from "../world-file/documentScopes.js";

registerObjects(HOSPITAL_OBJECTS);

const SCOPE = localScopeId(LEAVE_WALLET_TYPE, "a");

function fakeStore() {
  let state = { worldLineGraph: worldLineGraphSlice.getInitialState() };
  return {
    getState: () => state,
    dispatch: (action: unknown) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      state = { worldLineGraph: worldLineGraphSlice.reducer(state.worldLineGraph, action as any) };
    },
    graph: () => WorldLineGraph.fromJSON(state.worldLineGraph.graphs[SCOPE]),
  };
}

describe("おやすみ財布の世界線", () => {
  const empty = LeaveWallet.open({ staffId: "a" });
  const granted = empty.grant("annual", {
    id: "g", amount: { days: 20 }, grantedOn: Day.of(2026, 4, 1), reason: "",
  });

  it("1回の増減が、名前の付いた1ノードになる（起点は空の財布）", () => {
    const store = fakeStore();
    saveWithLabel(store, LEAVE_WALLET_TYPE, granted, { before: empty, label: "年休 20日 付与" });
    expect(Object.values(store.graph().state.nodes).map((n) => n.label)).toEqual(["編集前", "年休 20日 付与"]);
  });

  it("★ 取り消して元の中身に戻ると、元のノードへ戻る（名前は書き換えない）", () => {
    const store = fakeStore();
    saveWithLabel(store, LEAVE_WALLET_TYPE, granted, { before: empty, label: "年休 20日 付与" });
    saveWithLabel(store, LEAVE_WALLET_TYPE, granted.cancel("annual", "g"), { before: granted, label: "取り消し" });
    const graph = store.graph();
    expect(Object.keys(graph.state.nodes)).toHaveLength(2);
    expect(graph.getApex()?.label).toBe("編集前");
  });

  it("勤務表ファイルに入る", () => {
    expect(isDocumentScope(SCOPE)).toBe(true);
  });
});
