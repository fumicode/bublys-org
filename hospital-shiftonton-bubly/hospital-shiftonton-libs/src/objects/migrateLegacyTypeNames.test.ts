/**
 * 改めた型名（StaffMonthlyShiftWish → StaffPeriodShiftWish）の移行を固定する。
 */
import { WorldLineGraph, setGraph, worldLineGraphSlice } from "@bublys-org/world-line-graph";
import { StaffPeriodShiftWish, CalendarMonthPeriod } from "@bublys-org/hospital-shiftonton-model";
import { registerObjects } from "./framework.js";
import { HOSPITAL_OBJECTS, STAFF_SHIFT_WISH_TYPE } from "./hospitalObjects.js";
import { APP_SCOPE_ID, readFromScope, saveObject } from "./commit.js";
import { migrateLegacyTypeNames } from "./migrateLegacyTypeNames.js";

registerObjects(HOSPITAL_OBJECTS);

const OLD = "StaffMonthlyShiftWish";

type State = { worldLineGraph: ReturnType<typeof worldLineGraphSlice.getInitialState> };

function fakeStore() {
  let state: State = { worldLineGraph: worldLineGraphSlice.getInitialState() };
  return {
    getState: () => state,
    dispatch: (action: unknown) => {
      state = {
        worldLineGraph: worldLineGraphSlice.reducer(
          state.worldLineGraph,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          action as any
        ),
      };
    },
  };
}

const wish = () =>
  StaffPeriodShiftWish.create({ staffId: "staff-A", period: CalendarMonthPeriod.of(2026, 6) });

/** 改名前のコードで保存した世界線を再現する（参照の型名を旧名に戻す） */
function savedByOldCode(store: ReturnType<typeof fakeStore>) {
  saveObject(store, STAFF_SHIFT_WISH_TYPE, wish());
  const graphs = store.getState().worldLineGraph.graphs;
  for (const [scopeId, json] of Object.entries(graphs)) {
    const old = WorldLineGraph.fromJSON(json).renameType(STAFF_SHIFT_WISH_TYPE, OLD);
    store.dispatch(setGraph({ scopeId, graph: old.toJSON() }));
  }
}

const readWish = (store: ReturnType<typeof fakeStore>) =>
  readFromScope<StaffPeriodShiftWish>(store, APP_SCOPE_ID, STAFF_SHIFT_WISH_TYPE, wish().id);

describe("migrateLegacyTypeNames", () => {
  it("旧い型名で保存した希望が、移行後は新しい型名で引ける", () => {
    const store = fakeStore();
    savedByOldCode(store);
    expect(readWish(store)).toBeUndefined();

    expect(migrateLegacyTypeNames(store)).toEqual([APP_SCOPE_ID]);

    expect(readWish(store)?.toPlain()).toEqual(wish().toPlain());
  });

  it("stateHash も新しい型名で保存したものと同じになる", () => {
    const fresh = fakeStore();
    saveObject(fresh, STAFF_SHIFT_WISH_TYPE, wish());
    const legacy = fakeStore();
    savedByOldCode(legacy);
    migrateLegacyTypeNames(legacy);

    const hashes = (s: ReturnType<typeof fakeStore>) =>
      Object.values(s.getState().worldLineGraph.graphs[APP_SCOPE_ID].nodes).map((n) => n.stateHash);
    expect(hashes(legacy)).toEqual(hashes(fresh));
  });

  it("冪等。2度目は何もしない", () => {
    const store = fakeStore();
    savedByOldCode(store);
    migrateLegacyTypeNames(store);
    const after = store.getState();

    expect(migrateLegacyTypeNames(store)).toEqual([]);
    expect(store.getState()).toBe(after);
  });
});
