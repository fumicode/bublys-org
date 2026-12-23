import {
  StaffPeriodShiftWish,
  type SchedulePeriod,
  type ShiftWishPreference,
} from "@bublys-org/hotel-shift-puzzle-model";
import { DAY_OFF_WISH, workWishKey } from "../ui/shiftWishOptions.js";

/** 1日ぶんの希望。"休"＝休みたい、"○A"＝A勤務に入りたい、"×A"＝A勤務には入れない */
type WishMark = "休" | `${"○" | "×"}${string}`;

/**
 * 行政版の希望の例（名簿の並び順。日付は 2026 年の "月/日"）。
 *
 * 1人あたり休みが2日と、勤務の希望が1日。**どれも平日**（土日祝はもともと人が要らない）。
 * リーダー（A は1〜4人目、B は12〜15人目）の休みは同じ日に重ねず、毎日2人は残るようにしてある。
 */
const WISHES: readonly Record<string, WishMark>[] = [
  { "10/27": "○A", "11/6": "休", "11/16": "休" },
  { "10/30": "休", "11/4": "○A", "11/12": "休" },
  { "11/2": "×A", "11/9": "休", "11/20": "休" },
  { "10/28": "休", "11/13": "休", "11/17": "○A" },
  { "10/29": "○B", "11/2": "休", "11/18": "休" },
  { "11/5": "休", "11/10": "×A", "11/11": "休" },
  { "10/26": "休", "11/12": "○B", "11/19": "休" },
  { "10/30": "×B", "11/4": "休", "11/17": "休" },
  { "10/29": "休", "11/6": "○A", "11/10": "休" },
  { "11/2": "休", "11/13": "休", "11/16": "×A" },
  { "10/27": "休", "11/9": "○B", "11/20": "休" },
  // ここから会計年度
  { "10/30": "休", "11/5": "○①", "11/11": "休" },
  { "11/4": "休", "11/9": "×③", "11/18": "休" },
  { "10/28": "休", "11/13": "休", "11/17": "○①" },
  { "10/27": "×①", "11/6": "休", "11/12": "休" },
  { "10/26": "休", "11/10": "○②", "11/16": "休" },
  { "11/2": "休", "11/4": "○③", "11/19": "休" },
  { "10/29": "休", "11/9": "休", "11/12": "×③" },
  { "10/30": "○②", "11/5": "休", "11/20": "休" },
];

const decode = (mark: WishMark): [key: string, preference: ShiftWishPreference] =>
  mark === "休"
    ? [DAY_OFF_WISH, "want"]
    : [workWishKey(`shift-${mark.slice(1)}`), mark[0] === "○" ? "want" : "avoid"];

export function createGovernmentSampleWishes(
  period: SchedulePeriod,
  staffIdAt: (index: number) => string,
): StaffPeriodShiftWish[] {
  const dayOf = new Map(period.days().map((day) => [`${day.month}/${day.day}`, day]));
  return WISHES.map((byDay, index) =>
    Object.entries(byDay).reduce((wish, [date, mark]) => {
      const day = dayOf.get(date);
      if (!day) throw new Error(`希望の例の日付 ${date} が期の外です`);
      return wish.setPreference(day, ...decode(mark));
    }, StaffPeriodShiftWish.create({ staffId: staffIdAt(index), period })),
  );
}
