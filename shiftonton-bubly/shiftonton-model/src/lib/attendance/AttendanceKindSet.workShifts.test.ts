import { describe, it, expect } from "vitest";
import { AttendanceKindSet, createGovernmentAttendanceKindSet, createDefaultAttendanceKindSet, defaultAttendanceKindSetFor } from "./AttendanceKindSet.js";
import { WorkShift } from "./WorkShift.js";
import { WorkShiftSet, createDefaultWorkShiftSet, createGovernmentWorkShiftSet } from "./WorkShiftSet.js";

describe("辞書は勤怠区分セット1つ。勤務帯はその勤務の区分から導く", () => {
  it("古い勤務帯セットは、そのまま勤務の区分として読める（id・名前・開始時刻・別名）", () => {
    const legacy = createDefaultWorkShiftSet("s1");
    const dictionary = AttendanceKindSet.fromWorkShiftSet(legacy);
    expect(dictionary.id).toBe("s1");
    expect(dictionary.kinds.map((k) => k.category)).toEqual(["work", "work", "work"]);
    expect(dictionary.workShiftSet().toPlain()).toEqual(legacy.toPlain());
  });

  it("略号の無い勤務帯は、導いた勤務帯でも略号なしのまま（開始時刻の「時」で表示される）", () => {
    const dictionary = AttendanceKindSet.fromWorkShiftSet(
      WorkShiftSet.of("s1", [WorkShift.of("a", "早番", { hour: 7 })]),
    );
    expect(dictionary.findById("a")?.shortName).toBe("");
    expect(dictionary.workShiftSet().findById("a")?.shortName).toBeUndefined();
  });

  it("導いた勤務帯は開始時刻の昇順に並び、休日・休暇の区分は含まない", () => {
    const dictionary = createGovernmentAttendanceKindSet("g");
    const shifts = dictionary.workShiftSet().shifts;
    expect(shifts.map((s) => s.id).sort()).toEqual(
      createGovernmentWorkShiftSet("g").shifts.map((s) => s.id).sort(),
    );
    const starts = shifts.map((s) => s.startMinute);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });

  it("休日・休暇の区分を持つ辞書だけが、休みを区分で指す", () => {
    expect(createDefaultAttendanceKindSet("h").namesAbsences).toBe(false);
    expect(createGovernmentAttendanceKindSet("g").namesAbsences).toBe(true);
  });

  it("勤務帯を足すと勤務の区分が増え、導いた勤務帯にも現れる", () => {
    const dictionary = createDefaultAttendanceKindSet("h").addWorkShift({
      id: "night", name: "夜勤", start: { hour: 22 },
    });
    expect(dictionary.findById("night")?.category).toBe("work");
    expect(dictionary.workShiftSet().shiftIds()).toEqual(["early", "middle", "late", "night"]);
  });

  it("形態の既定: 古い勤務帯セットがあれば勤務の区分はそこから引き継ぎ、休みの区分だけ既定で補う", () => {
    const legacy = WorkShiftSet.of("x", [WorkShift.of("custom", "独自", { hour: 6 }, { shortName: "独" })]);
    const gov = defaultAttendanceKindSetFor("government", "g", legacy);
    expect(gov.workKinds().map((k) => k.id)).toEqual(["custom"]);
    expect(gov.namesAbsences).toBe(true);
    expect(gov.findById("weekly")?.category).toBe("dayOff");
    const hotel = defaultAttendanceKindSetFor("hotel", "h", legacy);
    expect(hotel.kinds.map((k) => k.id)).toEqual(["custom"]);
    expect(defaultAttendanceKindSetFor(undefined, "h").workShiftSet().shiftIds()).toEqual(["early", "middle", "late"]);
  });
});
