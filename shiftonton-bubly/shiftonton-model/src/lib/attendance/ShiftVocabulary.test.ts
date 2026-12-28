import { describe, it, expect } from "vitest";
import { ShiftVocabulary } from "./ShiftVocabulary.js";
import { createGovernmentAttendanceKindSet } from "./AttendanceKindSet.js";
import { AttendanceKind } from "./AttendanceKind.js";
import { createDefaultWorkShiftSet, createGovernmentWorkShiftSet } from "./WorkShiftSet.js";
import { WorkShift } from "./WorkShift.js";
import { StaffPeriodShiftWish } from "../scheduling/schedule/StaffPeriodShiftWish.js";
import { CalendarMonthPeriod } from "../period/SchedulePeriod.js";
import { WorkingDay } from "../period/WorkingDay.js";

const gov = ShiftVocabulary.of(
  createGovernmentWorkShiftSet("s").shifts,
  createGovernmentAttendanceKindSet("k").kinds,
);
const hotelShifts = createDefaultWorkShiftSet("s").shifts;
const hotel = ShiftVocabulary.of(hotelShifts);

describe("ShiftVocabulary（指すのは id）", () => {
  it("id で指したものは、そのまま id", () => {
    expect(gov.dayOffKindIdOf("annual-leave")).toBe("annual-leave");
    expect(gov.shiftIdOf("shift-A")).toBe("shift-A");
    expect(gov.canonicalWishKey("day-off:weekly")).toBe("day-off:weekly");
    expect(gov.canonicalWishKey("work:shift-A")).toBe("work:shift-A");
  });

  it("古い記録（休みの理由は略号、勤務帯は略号か名前）を id に読み替える", () => {
    expect(gov.canonicalWishKey("day-off:年")).toBe("day-off:annual-leave");
    expect(gov.canonicalWishKey("work:A")).toBe("work:shift-A");
    expect(gov.canonicalDayOffReason("週")).toBe("weekly");
    const early = hotelShifts[0];
    expect(hotel.canonicalWishKey(`work:${early.name}`)).toBe(`work:${early.id}`);
  });

  it("種別なしの休みと、引けない言葉はそのまま", () => {
    expect(gov.canonicalWishKey("day-off")).toBe("day-off");
    expect(gov.canonicalWishKey("day-off:どこにも無い")).toBe("day-off:どこにも無い");
    expect(hotel.canonicalWishKey("work:もう無い帯")).toBe("work:もう無い帯");
    expect(gov.canonicalDayOffReason(undefined)).toBeUndefined();
  });

  it("同じ名前が2つあるものは、名前では引かない（取り違えない）。id なら引ける", () => {
    const twins = ShiftVocabulary.of([], [
      AttendanceKind.of("half-a", "半日休暇", "", { category: "leave", tallyContributions: [] }),
      AttendanceKind.of("half-b", "半日休暇", "", { category: "leave", tallyContributions: [] }),
    ]);
    expect(twins.dayOffKindIdOf("半日休暇")).toBe("半日休暇");
    expect(twins.dayOffKindIdOf("half-b")).toBe("half-b");
  });

  it("呼び名は id から引く（古い記録の略号からも同じ呼び名になる）", () => {
    expect(gov.dayOffLabelOf("annual-leave")).toBe("年");
    expect(gov.dayOffLabelOf("年")).toBe("年");
    expect(gov.dayOffLabelOf(undefined)).toBeUndefined();
    expect(gov.wishLabelOf("day-off")).toBe("休み");
    expect(gov.wishLabelOf("day-off:annual-leave")).toBe("年");
    expect(hotel.wishLabelOf(`work:${hotelShifts[0].id}`)).toBe(hotelShifts[0].name);
  });

  it("名前を直しても、id で指した希望は同じものを指し続ける", () => {
    const renamed = ShiftVocabulary.of(hotelShifts.map((w, i) => (i === 0 ? w.rename("朝番") : w)));
    expect(renamed.wishLabelOf(`work:${hotelShifts[0].id}`)).toBe("朝番");
  });
});

describe("StaffPeriodShiftWish.canonicalizedWith", () => {
  const period = CalendarMonthPeriod.of(2026, 6);
  const day = WorkingDay.of(2026, 6, 1);

  it("古いキーを id のキーに置き換える", () => {
    const wish = StaffPeriodShiftWish.create({ staffId: "a", period })
      .setPreference(day, "day-off:年", "want");
    const next = wish.canonicalizedWith(gov);
    expect(next.wishesOn(day)).toEqual({ "day-off:annual-leave": "want" });
  });

  it("すでに id なら同じインスタンスを返す", () => {
    const wish = StaffPeriodShiftWish.create({ staffId: "a", period })
      .setPreference(day, "day-off:annual-leave", "want");
    expect(wish.canonicalizedWith(gov)).toBe(wish);
  });
});

describe("ShiftVocabulary.shiftIdsOf（ルールが指す勤務帯）", () => {
  it("id で指していればその1つ", () => {
    expect(hotel.shiftIdsOf("early")).toEqual(["early"]);
  });

  it("名前で書かれた古い記録は、同じ名前の勤務帯すべて（以前の「同名はまとめて1つ」を保つ）", () => {
    const twoEarly = ShiftVocabulary.of([...hotelShifts, hotelShifts[0].rename("早番B")].map((w, i, all) =>
      i === all.length - 1 ? WorkShift.of("early-2", "早番", { hour: 8 }) : w));
    expect(twoEarly.shiftIdsOf("早番")).toEqual(["early", "early-2"]);
    expect(twoEarly.shiftIdsOf("early-2")).toEqual(["early-2"]);
  });

  it("引けなければ空", () => {
    expect(hotel.shiftIdsOf("どこにも無い")).toEqual([]);
  });
});
