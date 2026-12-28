/**
 * ShiftWishConstraint — シフト希望との食い違いを制約違反として検出する
 *
 * スタッフ月別シフト希望（StaffPeriodShiftWish）と、勤務表の割当を突き合わせ、
 * 食い違っているセルを ConstraintViolation（1セル=1日）として返す。これにより
 * 連勤制約などと同じ「違反」の仕組みに乗り、グリッドの ⊿ マーカー → 違反バブルで
 * 内容を確認できる。
 *
 * 食い違いの定義（その日に割当があり、希望が設定されている場合のみ判定）:
 *   - 割当が「避けたい(×)」オプションに一致する          → 違反
 *   - 「したい(○)」が1つ以上あるのに、割当がそのどれでもない → 違反
 *   - 未割当（undecided）は判定しない（希望は薄く表示されるだけ）
 *
 * 希望は店舗・勤務表に依存しない別集約なので、ここに注入する（constraints は注入式）。
 */
import type { SchedulingTable } from "../schedule/SchedulingTable.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import type { WorkingDay } from "../../period/WorkingDay.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { StaffPeriodShiftWish } from "../schedule/StaffPeriodShiftWish.js";
import {
  DAY_OFF_WISH,
  SHIFT_WISH_MISMATCH,
  isDayOffWish,
  dayOffWishKey,
  workWishKey,
  wishOptionLabel,
} from "../schedule/wishKey.js";

export { SHIFT_WISH_MISMATCH };

type Context = {
  /** staffId → その月のシフト希望 */
  wishByStaff: Map<string, StaffPeriodShiftWish>;
  /** 勤務帯ID → 勤務帯名（割当を希望オプションキーに変換するため） */
  shiftNameById: Map<string, string>;
};

export type WishMismatch = {
  /** 人が読める希望テキスト（例: "早番○・休み×"） */
  wishText: string;
  /** 人が読める実割当テキスト（例: "休み"） */
  assignedText: string;
};

/**
 * ある稼働日・あるスタッフについて、希望と実際の割当（オプションキー）が食い違っているかを判定する。
 * 食い違いの定義:
 *   - 割当が「避けたい(×)」オプションに一致する          → 食い違い
 *   - 「したい(○)」が1つ以上あるのに、割当がそのどれでもない → 食い違い
 *   - その日に希望が無ければ判定しない
 * グリッドの ⊿ 判定（{@link ShiftWishConstraint}）と、振り返りの譲歩検出
 * （buildReview）の両方から呼ばれる共通ロジック。
 */
export function wishMismatchFor(
  day: WorkingDay,
  wish: StaffPeriodShiftWish,
  assignedOptionKey: string
): WishMismatch | null {
  const wishes = wish.wishesOn(day);
  const keys = Object.keys(wishes);
  if (keys.length === 0) return null;

  const wants = keys.filter((k) => wishes[k] === "want");
  const avoids = keys.filter((k) => wishes[k] === "avoid");

  // avoid の判定: 種別なし "day-off" の avoid は全ての休み割当に効く
  const violatesAvoid = avoids.some((k) => {
    if (k === assignedOptionKey) return true;
    if (k === DAY_OFF_WISH && isDayOffWish(assignedOptionKey)) return true;
    return false;
  });
  // want の充足判定:
  //   - 完全一致（"day-off:年" want → "day-off:年" 割当）
  //   - 種別なし "day-off" want は全ての休み割当で充足
  const satisfiesWant = wants.some((k) => {
    if (k === assignedOptionKey) return true;
    if (k === DAY_OFF_WISH && isDayOffWish(assignedOptionKey)) return true;
    return false;
  });
  const violatesWant = wants.length > 0 && !satisfiesWant;
  if (!violatesAvoid && !violatesWant) return null;

  const wishText = keys
    .map((k) => `${wishOptionLabel(k)}${wishes[k] === "want" ? "○" : "×"}`)
    .join("・");
  const assignedText = wishOptionLabel(assignedOptionKey);

  return { wishText, assignedText };
}

export class ShiftWishConstraint implements ScheduleConstraint {
  readonly type = SHIFT_WISH_MISMATCH;
  readonly label = "希望";
  /** 対象セル（そのスタッフ・その日）だけを見る（他のどのセルにも影響しない） */
  readonly scope = "cell" as const;

  constructor(private readonly ctx: Context) {}

  describe(): string {
    return "できるだけシフト希望に沿う";
  }

  check(schedule: SchedulingTable): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];

    for (const day of schedule.workingDays()) {
      for (const [staffId, wish] of this.ctx.wishByStaff) {
        const status = schedule.statusOf(staffId, day);
        if (status.kind === "undecided") continue; // 未割当は判定しない

        const assigned =
          status.kind === "day-off"
            ? (status.reason ? dayOffWishKey(status.reason) : DAY_OFF_WISH)
            : workWishKey(this.ctx.shiftNameById.get(status.shiftId) ?? status.shiftId);

        const mismatch = wishMismatchFor(day, wish, assigned);
        if (!mismatch) continue;

        violations.push(
          new ConstraintViolation({
            constraintType: SHIFT_WISH_MISMATCH,
            staffId,
            days: [day],
            message: `希望と異なる割当です（希望: ${mismatch.wishText} ／ 割当: ${mismatch.assignedText}）`,
            summary: `希望（${mismatch.wishText}）と違う`,
          })
        );
      }
    }

    return violations;
  }
}
