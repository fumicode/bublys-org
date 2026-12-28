/** おやすみ財布の画面で使う言い方（一覧と財布で同じ言葉にする） */
import type { Day } from "@bublys-org/toki-model";
import type { LeaveHolding, LeaveKind } from "../domain/index.js";

/** 休暇の種類の呼び名 */
export const LEAVE_KIND_LABEL: Record<LeaveKind, string> = {
  annual: "年休",
  compensatory: "代休",
};

/** 「2026/10/12」 */
export const shortDay = (day: Day): string => `${day.year}/${day.month}/${day.day}`;

/** 「12/6 まで・あと5日」。今日と年が違えば年も付ける */
export const untilLabel = (holding: LeaveHolding, today: Day): string => {
  const last = holding.lastDay;
  const date = last.year === today.year ? `${last.month}/${last.day}` : shortDay(last);
  const days = holding.daysLeftFrom(today);
  return `${date} まで・${days === 0 ? "今日が最後" : `あと${days}日`}`;
};
