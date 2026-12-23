import { describe, it, expect } from "vitest";
import {
  createDefaultWorkShiftSet,
  createGovernmentAttendanceKindSet,
} from "@bublys-org/hotel-shift-puzzle-model";
import { attendanceKindSetIdOf, dictionaryFrom } from "./attendanceDictionary.js";

describe("辞書の住所と、古い記録の読み替え", () => {
  it("勤務表ごとの辞書は勤務表と同じ id、テンプレートは形態ごとの id", () => {
    expect(attendanceKindSetIdOf("sched-1")).toBe("sched-1");
    expect(attendanceKindSetIdOf("global-hotel")).toBe("global-attendance-kind-hotel");
    expect(attendanceKindSetIdOf("global-government")).toBe("global-attendance-kind-government");
    expect(attendanceKindSetIdOf("global")).toBe("global-attendance-kind-hotel");
    expect(attendanceKindSetIdOf("global-attendance-kind-hotel")).toBe("global-attendance-kind-hotel");
  });

  it("勤怠区分セットが保存されていれば、古い勤務帯セットより優先する", () => {
    const stored = createGovernmentAttendanceKindSet("sched-1");
    expect(dictionaryFrom("sched-1", stored, createDefaultWorkShiftSet("sched-1"))).toBe(stored);
  });

  it("勤怠区分セットが無い世界では、勤務帯セットから辞書を組む", () => {
    const dictionary = dictionaryFrom("global-hotel", undefined, createDefaultWorkShiftSet("global-hotel"));
    expect(dictionary?.id).toBe("global-attendance-kind-hotel");
    expect(dictionary?.workShiftSet("global-hotel").shiftIds()).toEqual(["early", "middle", "late"]);
    expect(dictionary?.namesAbsences).toBe(false);
  });

  it("どちらも無ければ辞書は無い", () => {
    expect(dictionaryFrom("sched-1", undefined, undefined)).toBeUndefined();
  });
});
