import {
  AttendanceKindSet,
  WorkShiftSet,
  createDefaultAttendanceKindSet,
  createDefaultWorkShiftSet,
} from "@bublys-org/shiftonton-model";
import { globalAttendanceKindSetId, globalWorkShiftSetId } from "../objects/shiftontonObjects.js";

/** サンプルの勤務帯セット（グローバル＝テンプレート）。早番・中番・遅番 */
export function createSampleWorkShiftSet(): WorkShiftSet {
  return createDefaultWorkShiftSet(globalWorkShiftSetId("hotel"));
}

/** サンプルの辞書（テンプレート）。勤務帯セットと同じ早番・中番・遅番を勤務の区分として持つ */
export function createSampleAttendanceKindSet(): AttendanceKindSet {
  return createDefaultAttendanceKindSet(globalAttendanceKindSetId("hotel"));
}
