import type { WorkingDay, StaffMonthlyShiftWish, WorkShift, DutyType } from "../../domain/index.js";
import {
  DAY_OFF_WISH,
  dayOffWishReason,
  isWorkWish,
  workWishName,
  wishOptionLabel,
} from "../shiftWishOptions.js";
import { SHIFT_FG } from "./constants.js";

/**
 * そのセル（スタッフ×日）のシフト希望1件。
 *
 * グリッドでは「実際に入力した勤務帯」と同じ粒度で読めるよう、希望も1文字（休 / 7 …）で出す。
 * その1文字を、文字色と同じ色の円で囲んで「これは希望であって確定ではない」ことを示す。
 */
export type WishEntry = {
  /** 希望のオプションキー（"day-off" / "work:早番"） */
  key: string;
  /** 表示ラベル（休み / 早番 …）。tooltip や希望行に使う */
  label: string;
  /** 1文字表示（休み→「休」／勤務帯→開始時刻の「時」。勤務帯が解決できなければ頭1文字） */
  char: string;
  /** ○=就きたい / ×=避けたい */
  pref: "want" | "avoid";
  /** 勤務帯の希望のときその勤務帯ID（実際の割当と一致するかの判定・色に使う） */
  shiftId?: string;
  /** 文字色＝円の線色（勤務帯色。休みはグレー） */
  color: string;
};

/** 休み希望の色（勤務帯色に無いのでここで決める） */
const DAY_OFF_WISH_COLOR = "#78909c";
const FALLBACK_COLOR = "#607d8b";

/**
 * そのセルのシフト希望を WishEntry[] に要約する。
 *
 * shiftOf（勤務帯名 → 勤務帯）を渡すと、勤務帯の希望を「開始時刻の時」1文字で出せる
 * （＝実際に入力した勤務帯セルと同じ見た目の粒度になる）。省略時は名前の頭1文字。
 *
 * dutyTypeOf を渡すと、希望キー（"work:B勤務" / "day-off:年"）から DutyType を引き、
 * shortName や色を DutyType から取れる。
 */
export function wishEntriesFor(
  wishByStaff: Map<string, StaffMonthlyShiftWish> | undefined,
  staffId: string,
  day: WorkingDay,
  shiftOf?: (shiftName: string) => WorkShift | undefined,
  dutyTypeOf?: (key: string) => DutyType | undefined,
): WishEntry[] {
  const wishes = wishByStaff?.get(staffId)?.wishesOn(day);
  if (!wishes) return [];

  return Object.entries(wishes).map(([key, pref]) => {
    if (key === DAY_OFF_WISH) {
      return {
        key,
        label: wishOptionLabel(key),
        char: "休",
        pref,
        color: DAY_OFF_WISH_COLOR,
      };
    }
    // DutyType で解決できればそれを使う（"work:B勤務" / "day-off:年" どちらも）
    const dt = dutyTypeOf?.(key);
    if (dt) {
      return {
        key,
        label: dt.name,
        char: dt.shortName,
        pref,
        shiftId: dt.present ? dt.id : undefined,
        color: dt.present ? (SHIFT_FG[dt.id] || FALLBACK_COLOR) : DAY_OFF_WISH_COLOR,
      };
    }
    // 種別つき休み希望キー（"day-off:年" など — DutyType がなくても reason で表示）
    const reason = dayOffWishReason(key);
    if (reason) {
      return {
        key,
        label: reason,
        char: reason.slice(0, 1),
        pref,
        color: DAY_OFF_WISH_COLOR,
      };
    }
    // 勤務帯名で解決（"work:早番" → WorkShift）
    const name = isWorkWish(key) ? workWishName(key) : key;
    const shift = shiftOf?.(name);
    return {
      key,
      label: wishOptionLabel(key),
      char: shift ? (shift.shortName ?? String(shift.startHour)) : name.slice(0, 1),
      pref,
      shiftId: shift?.id,
      color: (shift && SHIFT_FG[shift.id]) || FALLBACK_COLOR,
    };
  });
}

/** 希望を短いテキストに（○=ラベル / ×=×ラベル）。tooltip・希望行の表示に使う */
export const wishText = (e: WishEntry) => (e.pref === "want" ? e.label : `×${e.label}`);
