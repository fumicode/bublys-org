/**
 * wishKey — シフト希望のオプションキーのエンコード／デコード規約
 *
 * StaffPeriodShiftWish は「日→オプションキー→希望」の統一形でモデル化されていて、
 * オプションキーの意味（休み／各勤務帯）をこの規約が決める。
 *
 *   - 休み（種別なし）: "day-off"
 *   - 休み（種別あり）: "day-off:<勤怠区分の id>"
 *   - 勤務            : "work:<勤務帯の id>"
 *
 * **指すのは id。** 名前や略号で書かれた古い記録は ShiftVocabulary が id に読み替える。
 * 人が読むラベルも ShiftVocabulary が出す（キーの中身は id なので、そのままでは読めない）。
 */

/** 休み希望のキー（種別なし） */
export const DAY_OFF_WISH = "day-off";

/** 希望との食い違いの違反種別（ShiftWishConstraint の type） */
export const SHIFT_WISH_MISMATCH = "shift-wish-mismatch";

export const workWishKey = (shiftId: string): string => `work:${shiftId}`;
export const isWorkWish = (key: string): boolean => key.startsWith("work:");
export const workWishShiftId = (key: string): string => key.slice("work:".length);

export const dayOffWishKey = (kindId: string): string => `day-off:${kindId}`;
export const isDayOffWish = (key: string): boolean =>
  key === DAY_OFF_WISH || key.startsWith("day-off:");
export const dayOffWishReason = (key: string): string | undefined =>
  key.startsWith("day-off:") ? key.slice("day-off:".length) : undefined;
