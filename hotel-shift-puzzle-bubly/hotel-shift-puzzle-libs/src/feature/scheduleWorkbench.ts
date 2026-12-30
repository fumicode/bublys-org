'use client';
/**
 * 勤務表の作業台 ── 1 つの勤務表を、いくつかの泡（シフト表・制約・シフトコマンド）で
 * 触るときに、泡どうしで分け合う「いまの手元」の状態。
 *
 * - **選んだスタッフ**：制約の責任者バッジを押すと表で選ばれ、シフトコマンドは選んだ人に効く
 * - **シフトコマンドの結果のメッセージ**：表の貼り付けの知らせも同じ欄に出す
 * - **行の並べ方**（部署でまとめる・部署で絞る）：シフト表と人ごとの集計の泡で、同じ顔ぶれが同じ順に並ぶ
 *
 * どちらも見え方の状態で、勤務表のデータではない。世界線にも Redux にも載せない
 * （戻る・進むで選択が戻るのは違うし、再読み込みで消えてよい）。勤務表 ID ごとに 1 つ。
 * 泡はそれぞれ別の React の木に描かれるので、Context ではなく外の入れ物で分け合う。
 */
import { useCallback, useSyncExternalStore } from "react";

type Workbench = {
  readonly selectedStaffIds: ReadonlySet<string>;
  readonly message: string | null;
  /** 部署ごとにまとめて並べるか */
  readonly groupByDept: boolean;
  /** 絞り込む部署の id（"" は全部署） */
  readonly deptFilter: string;
};

const EMPTY: Workbench = { selectedStaffIds: new Set(), message: null, groupByDept: false, deptFilter: "" };
const benches = new Map<string, Workbench>();
const listeners = new Map<string, Set<() => void>>();

const read = (key: string): Workbench => benches.get(key) ?? EMPTY;
const write = (key: string, update: (w: Workbench) => Workbench) => {
  const next = update(read(key));
  if (next === read(key)) return;
  benches.set(key, next);
  listeners.get(key)?.forEach((l) => l());
};
const subscribe = (key: string, listener: () => void) => {
  const set = listeners.get(key) ?? new Set();
  listeners.set(key, set.add(listener));
  return () => {
    set.delete(listener);
  };
};

const useBench = (scheduleId: string | undefined): Workbench => {
  const key = scheduleId ?? "";
  return useSyncExternalStore(
    useCallback((l: () => void) => subscribe(key, l), [key]),
    () => read(key),
    () => EMPTY,
  );
};

/** 選んだスタッフ（勤務表ごと）。表・制約・シフトコマンドの泡で同じものを見る */
export const useScheduleSelection = (scheduleId: string | undefined) => {
  const key = scheduleId ?? "";
  const { selectedStaffIds } = useBench(scheduleId);
  const setSelectedStaffIds = useCallback(
    (update: ReadonlySet<string> | ((prev: ReadonlySet<string>) => ReadonlySet<string>)) =>
      write(key, (w) => {
        const next = typeof update === "function" ? update(w.selectedStaffIds) : update;
        return next === w.selectedStaffIds ? w : { ...w, selectedStaffIds: next };
      }),
    [key],
  );
  return { selectedStaffIds, setSelectedStaffIds };
};

/** シフトコマンドの結果などを知らせるメッセージ（勤務表ごと）。null で消す */
export const useScheduleMessage = (scheduleId: string | undefined) => {
  const key = scheduleId ?? "";
  const { message } = useBench(scheduleId);
  const setMessage = useCallback(
    (next: string | null) => write(key, (w) => (w.message === next ? w : { ...w, message: next })),
    [key],
  );
  return [message, setMessage] as const;
};

/** 行の並べ方（勤務表ごと）。シフト表と、人ごとの集計の泡で同じものを見る */
export const useScheduleRowView = (scheduleId: string | undefined) => {
  const key = scheduleId ?? "";
  const { groupByDept, deptFilter } = useBench(scheduleId);
  const setGroupByDept = useCallback(
    (update: boolean | ((prev: boolean) => boolean)) =>
      write(key, (w) => {
        const next = typeof update === "function" ? update(w.groupByDept) : update;
        return next === w.groupByDept ? w : { ...w, groupByDept: next };
      }),
    [key],
  );
  const setDeptFilter = useCallback(
    (next: string) => write(key, (w) => (w.deptFilter === next ? w : { ...w, deptFilter: next })),
    [key],
  );
  return { groupByDept, setGroupByDept, deptFilter, setDeptFilter };
};
