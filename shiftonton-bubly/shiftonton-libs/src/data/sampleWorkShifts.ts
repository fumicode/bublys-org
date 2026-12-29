import {
  AttendanceKindSet,
  createDefaultAttendanceKindSet,
} from "@bublys-org/shiftonton-model";
import { globalAttendanceKindSetId } from "../objects/shiftontonObjects.js";

/** サンプルの辞書（テンプレート）。早番・中番・遅番を勤務の区分として持つ */
export function createSampleAttendanceKindSet(): AttendanceKindSet {
  return createDefaultAttendanceKindSet(globalAttendanceKindSetId("hotel"));
}
