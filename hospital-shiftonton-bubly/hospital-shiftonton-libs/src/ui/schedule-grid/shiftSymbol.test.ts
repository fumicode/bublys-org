import { DutyType, WorkShift } from "@bublys-org/hospital-shiftonton-model";
import { SHIFT_BG, SHIFT_FG } from "./constants.js";
import { DAY_OFF_SYMBOL_COLOR, shiftSymbolOf } from "./shiftSymbol.js";

describe("shiftSymbolOf — 勤務帯の記号は、どこでも勤務表のセルと同じ文字・同じ色", () => {
  it("短い名前があれば、それが文字になる", () => {
    const a = WorkShift.of("shift-A", "日勤A", { hour: 8 }, { shortName: "A" });
    expect(shiftSymbolOf(a)).toEqual({
      text: "A",
      bg: SHIFT_BG["shift-A"],
      fg: SHIFT_FG["shift-A"],
    });
  });

  it("短い名前が無ければ、開始時刻の「時」が文字になる", () => {
    const early = WorkShift.of("early", "早番", { hour: 7 });
    expect(shiftSymbolOf(early).text).toBe("7");
  });

  it("休みの区分（present=false）は、勤務表の休みと同じグレー", () => {
    const off = new DutyType({
      id: "weekly-off",
      name: "週休",
      shortName: "週",
      present: false,
      tallyContributions: [],
    });
    expect(shiftSymbolOf(off)).toEqual({ text: "週", ...DAY_OFF_SYMBOL_COLOR });
  });

  it("引けなかった勤務帯は、id を文字にして描く", () => {
    expect(shiftSymbolOf(undefined, "gone").text).toBe("gone");
  });
});
