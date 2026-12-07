import {
  CalendarMonthPeriod,
  DutyType,
  StaffMonthlyShiftWish,
  WorkingDay,
  dutyWishKey,
} from "@bublys-org/hospital-shiftonton-model";
import { dayOffWishKey } from "../shiftWishOptions.js";
import { dutyTypeByWishKey, wishEntriesFor } from "./wishSummary.js";

/**
 * 希望の円の文字は、勤務表のセルに入る記号と同じ。希望キーの形（表で入れた day-off:<名前> /
 * 取り込みが書く duty:<id>）で文字が変わらない。
 */
describe("希望の円の文字は勤務区分の記号", () => {
  const weekly = new DutyType({
    id: "weekly",
    name: "週休",
    shortName: "／",
    present: false,
    tallyContributions: [],
  });
  const day = WorkingDay.of(2026, 6, 1);
  const wishOf = (key: string) =>
    new Map([
      [
        "s1",
        StaffMonthlyShiftWish.create({
          staffId: "s1",
          period: CalendarMonthPeriod.of(2026, 6),
        }).setPreference(day, key, "want"),
      ],
    ]);
  const dutyTypeOf = dutyTypeByWishKey([weekly]);

  it("シフト希望の表で入れた休暇の希望（day-off:週休）も記号で出る", () => {
    const entries = wishEntriesFor(wishOf(dayOffWishKey("週休")), "s1", day, undefined, dutyTypeOf);
    expect(entries.map((e) => e.char)).toEqual(["／"]);
  });

  it("取り込みが書く形（duty:weekly）も同じ記号で出る", () => {
    const entries = wishEntriesFor(wishOf(dutyWishKey("weekly")), "s1", day, undefined, dutyTypeOf);
    expect(entries.map((e) => e.char)).toEqual(["／"]);
  });
});
