/**
 * 勤怠区分の辞書を読み書きする、ただ1つの口。
 *
 * 辞書は勤怠区分セット（AttendanceKindSet）1つ。勤務帯の一覧は、その勤務の区分から導く
 * （勤務帯セットを別に保存しない）。
 *
 * 辞書の住所（dictionaryId）は、勤務表ごとなら勤務表の id、テンプレートなら
 * `global-attendance-kind-<形態>`。
 */
import { useCallback, useMemo } from "react";
import { useAppStore } from "@bublys-org/state-management";
import { AttendanceKindSet } from "@bublys-org/shiftonton-model";
import { useObject } from "./repository.js";
import { readFromScope, readFromScopeAt, saveObject } from "./commit.js";
import {
  ATTENDANCE_KIND_SET_TYPE,
  globalAttendanceKindSetId,
  isGlobalAttendanceKindSetId,
} from "./shiftontonObjects.js";

type StoreLike = Parameters<typeof readFromScope>[0];

/** 辞書の住所から、勤怠区分セットの id を引く */
export function attendanceKindSetIdOf(dictionaryId: string): string {
  if (dictionaryId === "global") return globalAttendanceKindSetId("hotel");
  if (isGlobalAttendanceKindSetId(dictionaryId)) return dictionaryId;
  if (dictionaryId.startsWith("global-")) {
    return globalAttendanceKindSetId(dictionaryId.slice("global-".length));
  }
  return dictionaryId;
}

/** その住所の辞書（いま見ている世界の時点のもの） */
export function useAttendanceDictionary(
  dictionaryId: string | undefined,
): AttendanceKindSet | undefined {
  return useObject<AttendanceKindSet>(
    ATTENDANCE_KIND_SET_TYPE,
    dictionaryId === undefined ? undefined : attendanceKindSetIdOf(dictionaryId),
  );
}

/** 辞書を勤怠区分セットとして返す（useWorkShiftSet の後継） */
export function useWorkShiftSet(dictionaryId: string | undefined): AttendanceKindSet | undefined {
  return useAttendanceDictionary(dictionaryId);
}

/**
 * 休みを区分で指す辞書だけを返す（休日・休暇の区分を持たない辞書では undefined）。
 * 休みの種別を選ばせる・数える・Excel の記号に当てる、といった所はこれを見る。
 */
export function useAbsenceNamingDictionary(
  dictionaryId: string | undefined,
): AttendanceKindSet | undefined {
  const dictionary = useAttendanceDictionary(dictionaryId);
  return dictionary?.namesAbsences ? dictionary : undefined;
}

/** 辞書と、その編集口。update は勤怠区分セットとして記録する */
export function useAttendanceDictionaryShell(dictionaryId: string | undefined): {
  dictionary: AttendanceKindSet | undefined;
  update: (fn: (dictionary: AttendanceKindSet) => AttendanceKindSet) => void;
  save: (dictionary: AttendanceKindSet) => void;
} {
  const dictionary = useAttendanceDictionary(dictionaryId);
  const store = useAppStore();
  const save = useCallback(
    (next: AttendanceKindSet) => saveObject(store, ATTENDANCE_KIND_SET_TYPE, next),
    [store],
  );
  const update = useCallback(
    (fn: (dictionary: AttendanceKindSet) => AttendanceKindSet) => {
      if (dictionary === undefined) return;
      save(fn(dictionary));
    },
    [dictionary, save],
  );
  return { dictionary, update, save };
}

/** スコープの現在の時点から辞書を読む（フックの外で使う） */
export function readAttendanceDictionary(
  store: StoreLike,
  scopeId: string,
  dictionaryId: string,
): AttendanceKindSet | undefined {
  return readFromScope<AttendanceKindSet>(
    store, scopeId, ATTENDANCE_KIND_SET_TYPE, attendanceKindSetIdOf(dictionaryId),
  );
}

/** 世界線のある時点の辞書を読む（確定版など、過去を読み直すとき） */
export async function readAttendanceDictionaryAt(
  store: StoreLike,
  scopeId: string,
  nodeId: string,
  dictionaryId: string,
): Promise<AttendanceKindSet | undefined> {
  return readFromScopeAt<AttendanceKindSet>(
    store, scopeId, nodeId, ATTENDANCE_KIND_SET_TYPE, attendanceKindSetIdOf(dictionaryId),
  );
}
