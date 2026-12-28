import type { WorkingDay, StaffPeriodShiftWish, WorkShift, AttendanceKind } from "../../domain/index.js";
import {
  DAY_OFF_WISH,
  dayOffWishReason,
  isWorkWish,
  workWishShiftId,
} from "../shiftWishOptions.js";
import { SHIFT_FG } from "./constants.js";

/**
 * そのセル（スタッフ×日）のシフト希望1件。
 *
 * グリッドでは「実際に入力した勤務帯」と同じ粒度で読めるよう、希望も1文字（休 / 7 …）で出す。
 * その1文字を、文字色と同じ色の円で囲んで「これは希望であって確定ではない」ことを示す。
 */
export type WishEntry = {
  /** 希望のオプションキー（"day-off" / "work:<勤務帯の id>"） */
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
 * 希望のキーは id で指している（"work:<勤務帯の id>" / "day-off:<勤怠区分の id>"）。
 * 表示の文字は、その id から引いた勤務帯・勤怠区分のものを使う。
 *
 * shiftOf（勤務帯の id → 勤務帯）を渡すと、勤務帯の希望を「開始時刻の時」1文字で出せる
 * （＝実際に入力した勤務帯セルと同じ見た目の粒度になる）。
 * attendanceKindOf（勤怠区分の id → 勤怠区分）を渡すと、略号で出せる。
 * 在席の勤務帯は勤務帯色、不在（休暇）はグレーで描く。
 */
export function wishEntriesFor(
  wishByStaff: Map<string, StaffPeriodShiftWish> | undefined,
  staffId: string,
  day: WorkingDay,
  shiftOf?: (shiftId: string) => WorkShift | undefined,
  attendanceKindOf?: (kindId: string) => AttendanceKind | undefined,
): WishEntry[] {
  const wishes = wishByStaff?.get(staffId)?.wishesOn(day);
  if (!wishes) return [];

  return Object.entries(wishes).map(([key, pref]) => {
    if (key === DAY_OFF_WISH) {
      return { key, label: "休み", char: "休", pref, color: DAY_OFF_WISH_COLOR };
    }
    // 種別つきの休み（"day-off:<勤怠区分の id>"）
    const reason = dayOffWishReason(key);
    if (reason) {
      const kind = attendanceKindOf?.(reason);
      return {
        key,
        label: kind?.name ?? reason,
        char: kind ? kind.shortName || kind.name.slice(0, 1) : reason.slice(0, 1),
        pref,
        color: DAY_OFF_WISH_COLOR,
      };
    }
    // 勤務（"work:<勤務帯の id>"）。勤怠区分で引ければその略号、なければ勤務帯の開始時刻
    const shiftId = isWorkWish(key) ? workWishShiftId(key) : key;
    const kind = attendanceKindOf?.(shiftId);
    if (kind) {
      return {
        key,
        label: kind.name,
        char: kind.shortName || kind.name.slice(0, 1),
        pref,
        shiftId: kind.present ? kind.id : undefined,
        color: kind.present ? (SHIFT_FG[kind.id] || FALLBACK_COLOR) : DAY_OFF_WISH_COLOR,
      };
    }
    const shift = shiftOf?.(shiftId);
    return {
      key,
      label: shift?.name ?? shiftId,
      char: shift ? (shift.shortName ?? String(shift.startHour)) : shiftId.slice(0, 1),
      pref,
      shiftId: shift?.id,
      color: (shift && SHIFT_FG[shift.id]) || FALLBACK_COLOR,
    };
  });
}

/** 希望を短いテキストに（○=ラベル / ×=×ラベル）。tooltip・希望行の表示に使う */
export const wishText = (e: WishEntry) => (e.pref === "want" ? e.label : `×${e.label}`);
