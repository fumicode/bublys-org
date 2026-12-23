/**
 * 勤怠区分の辞書を読み書きする、ただ1つの口。
 *
 * 辞書は勤怠区分セット（AttendanceKindSet）1つ。勤務帯の一覧は、その勤務の区分から導く
 * （勤務帯セットを別に保存しない）。
 *
 * 古い記録の読み替えもここだけが持つ: 勤怠区分セットがまだ無い世界（＝勤務帯セットだけを
 * 保存していた頃の勤務表、世界線の古い時点）では、勤務帯セットから辞書を組んで返す。
 * 保存データは書き換えない。そこで初めて編集したときに、勤怠区分セットとして記録される。
 *
 * 辞書の住所（dictionaryId）は、勤務表ごとなら勤務表の id、テンプレートなら
 * `global-<形態>`（旧 "global" はホテル）。
 */
import { useCallback, useMemo } from "react";
import { useAppStore } from "@bublys-org/state-management";
import {
  AttendanceKindSet,
  type WorkShiftSet,
} from "@bublys-org/hotel-shift-puzzle-model";
import { useObject } from "./repository.js";
import { readFromScope, readFromScopeAt, saveObject } from "./commit.js";
import {
  ATTENDANCE_KIND_SET_TYPE,
  WORKSHIFT_SET_TYPE,
  globalAttendanceKindSetId,
  isGlobalAttendanceKindSetId,
} from "./hotelObjects.js";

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

/** 保存された勤怠区分セットがあればそれ。無ければ古い勤務帯セットから組む */
export function dictionaryFrom(
  dictionaryId: string,
  stored: AttendanceKindSet | undefined,
  legacy: WorkShiftSet | undefined,
): AttendanceKindSet | undefined {
  if (stored) return stored;
  if (!legacy) return undefined;
  return AttendanceKindSet.fromWorkShiftSet(legacy, attendanceKindSetIdOf(dictionaryId));
}

/** その住所の辞書（いま見ている世界の時点のもの） */
export function useAttendanceDictionary(
  dictionaryId: string | undefined,
): AttendanceKindSet | undefined {
  const stored = useObject<AttendanceKindSet>(
    ATTENDANCE_KIND_SET_TYPE,
    dictionaryId === undefined ? undefined : attendanceKindSetIdOf(dictionaryId),
  );
  const legacy = useObject<WorkShiftSet>(WORKSHIFT_SET_TYPE, dictionaryId);
  return useMemo(
    () => (dictionaryId === undefined ? undefined : dictionaryFrom(dictionaryId, stored, legacy)),
    [dictionaryId, stored, legacy],
  );
}

/** 辞書の勤務の区分を、勤務帯セットとして見せる（id は辞書の住所のまま） */
export function useWorkShiftSet(dictionaryId: string | undefined): WorkShiftSet | undefined {
  const dictionary = useAttendanceDictionary(dictionaryId);
  return useMemo(
    () => (dictionaryId === undefined ? undefined : dictionary?.workShiftSet(dictionaryId)),
    [dictionary, dictionaryId],
  );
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
  workShiftSet: WorkShiftSet | undefined;
  update: (fn: (dictionary: AttendanceKindSet) => AttendanceKindSet) => void;
  save: (dictionary: AttendanceKindSet) => void;
} {
  const dictionary = useAttendanceDictionary(dictionaryId);
  const store = useAppStore();
  const workShiftSet = useMemo(
    () => (dictionaryId === undefined ? undefined : dictionary?.workShiftSet(dictionaryId)),
    [dictionary, dictionaryId],
  );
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
  return { dictionary, workShiftSet, update, save };
}

/** スコープの現在の時点から辞書を読む（フックの外で使う） */
export function readAttendanceDictionary(
  store: StoreLike,
  scopeId: string,
  dictionaryId: string,
): AttendanceKindSet | undefined {
  return dictionaryFrom(
    dictionaryId,
    readFromScope<AttendanceKindSet>(
      store, scopeId, ATTENDANCE_KIND_SET_TYPE, attendanceKindSetIdOf(dictionaryId),
    ),
    readFromScope<WorkShiftSet>(store, scopeId, WORKSHIFT_SET_TYPE, dictionaryId),
  );
}

/** 世界線のある時点の辞書を読む（確定版など、過去を読み直すとき） */
export async function readAttendanceDictionaryAt(
  store: StoreLike,
  scopeId: string,
  nodeId: string,
  dictionaryId: string,
): Promise<AttendanceKindSet | undefined> {
  const [stored, legacy] = await Promise.all([
    readFromScopeAt<AttendanceKindSet>(
      store, scopeId, nodeId, ATTENDANCE_KIND_SET_TYPE, attendanceKindSetIdOf(dictionaryId),
    ),
    readFromScopeAt<WorkShiftSet>(store, scopeId, nodeId, WORKSHIFT_SET_TYPE, dictionaryId),
  ]);
  return dictionaryFrom(dictionaryId, stored, legacy);
}
