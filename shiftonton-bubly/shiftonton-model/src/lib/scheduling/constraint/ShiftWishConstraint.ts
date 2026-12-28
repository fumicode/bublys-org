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
 *   - 勤務と休みを併せ持つ日は、どちらの希望とも比べる（種別なしの「休み」は丸1日の休みだけ）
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
  workWishShiftId,
  isWorkWish,
  dayOffWishReason,
} from "../schedule/wishKey.js";
import type { ShiftVocabulary } from "../../attendance/ShiftVocabulary.js";

export { SHIFT_WISH_MISMATCH };

type Context = {
  /** staffId → その月のシフト希望 */
  wishByStaff: Map<string, StaffPeriodShiftWish>;
  /** 勤務帯ID → 勤務帯名（違反メッセージに名前を出すため） */
  shiftNameById: Map<string, string>;
  /**
   * 勤務表の言葉。渡すと、名前や略号で書かれた古い希望・休みの理由を id に読み替えてから比べ、
   * メッセージの呼び名もここから引く。
   */
  vocabulary?: ShiftVocabulary;
};

/** オプションキーの呼び名（語彙が無いときの読み方：勤務帯は名前の対応表から、休みの理由はそのまま） */
const fallbackLabelOf = (shiftNameById: Map<string, string>) => (key: string): string => {
  if (key === DAY_OFF_WISH) return "休み";
  const reason = dayOffWishReason(key);
  if (reason !== undefined) return reason;
  if (isWorkWish(key)) return shiftNameById.get(workWishShiftId(key)) ?? workWishShiftId(key);
  return key;
};

export type WishMismatch = {
  /** 人が読める希望テキスト（例: "早番○・休み×"） */
  wishText: string;
  /** 人が読める実割当テキスト（例: "休み"） */
  assignedText: string;
};

/**
 * ある稼働日・あるスタッフについて、希望と実際の割当（オプションキー）が食い違っているかを判定する。
 * 割当のキーは、その日に入っているもののすべて（勤務と休みを併せ持つ日は2つ以上）。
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
  assignedOptionKeys: readonly string[],
  /** オプションキーの呼び名（キーの中身は id なので、人が読む言葉に直す） */
  wishOptionLabel: (key: string) => string = (key) => key
): WishMismatch | null {
  const wishes = wish.wishesOn(day);
  const keys = Object.keys(wishes);
  if (keys.length === 0) return null;

  const wants = keys.filter((k) => wishes[k] === "want");
  const avoids = keys.filter((k) => wishes[k] === "avoid");

  // 希望が指すものが割当に入っているか:
  //   - 完全一致（"day-off:annual-leave" → "day-off:annual-leave" 割当）
  //   - 種別なし "day-off" は、種別を問わず丸1日の休みに当たる（出勤していれば当たらない）
  const isOffAllDay = assignedOptionKeys.length > 0 && assignedOptionKeys.every(isDayOffWish);
  const hits = (k: string) =>
    assignedOptionKeys.includes(k) || (k === DAY_OFF_WISH && isOffAllDay);
  const violatesAvoid = avoids.some(hits);
  const satisfiesWant = wants.some(hits);
  const violatesWant = wants.length > 0 && !satisfiesWant;
  if (!violatesAvoid && !violatesWant) return null;

  const wishText = keys
    .map((k) => `${wishOptionLabel(k)}${wishes[k] === "want" ? "○" : "×"}`)
    .join("・");
  const assignedText = assignedOptionKeys.map(wishOptionLabel).join("＋");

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

    const { vocabulary } = this.ctx;
    const labelOf = vocabulary
      ? (key: string) => vocabulary.wishLabelOf(key)
      : fallbackLabelOf(this.ctx.shiftNameById);
    const wishes = [...this.ctx.wishByStaff].map(
      ([staffId, wish]) => [staffId, vocabulary ? wish.canonicalizedWith(vocabulary) : wish] as const
    );

    for (const day of schedule.workingDays()) {
      for (const [staffId, wish] of wishes) {
        const slot = schedule.slotOf(staffId, day);
        if (slot.isUndecided) continue; // 未割当は判定しない

        // 指すのは id。古い記録の略号は語彙が id に読み替える
        const assigned = [
          ...(slot.workDayRole ? [workWishKey(slot.workDayRole.kindId)] : []),
          ...slot.dayOffsOrLeaves.map((v) =>
            v.isGeneric ? DAY_OFF_WISH : dayOffWishKey(vocabulary?.dayOffKindIdOf(v.kindId) ?? v.kindId)
          ),
        ];

        const mismatch = wishMismatchFor(day, wish, assigned, labelOf);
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
