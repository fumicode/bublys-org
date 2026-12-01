import { WorkShiftSet, createDefaultWorkShiftSet } from "@bublys-org/hospital-shiftonton-model";
import { globalWorkShiftSetId } from "../objects/hospitalObjects.js";

/** グローバルのサンプル勤務帯セット（早番7:00・中番9:00・遅番13:00） */
export function createSampleWorkShiftSet(): WorkShiftSet {
  return createDefaultWorkShiftSet(globalWorkShiftSetId("hospital"));
}
