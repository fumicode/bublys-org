/**
 * wishKey — シフト希望のオプションキーのエンコード／デコード規約
 *
 * StaffMonthlyShiftWish は「日→オプションキー→希望」の統一形でモデル化されていて、
 * オプションキーの意味（休み／各勤務帯）をこの規約が決める。
 *
 *   - 休み（種別なし）: "day-off"
 *   - 休み（種別あり）: "day-off:<reason>"  （例: "day-off:年"）
 *   - 勤務帯(名前)   : "work:<勤務帯名>"
 */

/** 休み希望のキー（種別なし） */
export const DAY_OFF_WISH = "day-off";

/** 希望との食い違いの違反種別（ShiftWishConstraint の type） */
export const SHIFT_WISH_MISMATCH = "shift-wish-mismatch";

export const workWishKey = (shiftName: string): string => `work:${shiftName}`;
export const isWorkWish = (key: string): boolean => key.startsWith("work:");
export const workWishName = (key: string): string => key.slice("work:".length);

export const dayOffWishKey = (reason: string): string => `day-off:${reason}`;
export const isDayOffWish = (key: string): boolean =>
  key === DAY_OFF_WISH || key.startsWith("day-off:");
export const dayOffWishReason = (key: string): string | undefined =>
  key.startsWith("day-off:") ? key.slice("day-off:".length) : undefined;

/** オプションキー → 表示ラベル（"work:早番" → "早番"、"day-off" → "休み"、"day-off:年" → "年"） */
export const wishOptionLabel = (key: string): string => {
  if (key === DAY_OFF_WISH) return "休み";
  const reason = dayOffWishReason(key);
  if (reason) return reason;
  return workWishName(key);
};
