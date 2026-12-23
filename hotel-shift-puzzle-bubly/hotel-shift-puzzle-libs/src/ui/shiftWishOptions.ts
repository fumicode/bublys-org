/**
 * シフト希望の入力操作・表示（UI 層）
 *
 * オプションキーのエンコード／デコード規約（"day-off", "work:early" 等）はモデル層の
 * wishKey.ts が持ち、ここから re-export する。入力の一巡・排他・表示マークなど
 * UI 固有の操作はここに残す。
 */

import type {
  ShiftWishPreference,
  StaffPeriodShiftWish,
  WorkingDay,
} from "../domain/index.js";
import {
  DAY_OFF_WISH,
  isDayOffWish,
  isWorkWish,
  workWishKey,
} from "@bublys-org/hotel-shift-puzzle-model";

// モデル層の規約を re-export（既存の参照を壊さない）
export {
  DAY_OFF_WISH,
  SHIFT_WISH_MISMATCH,
  workWishKey,
  isWorkWish,
  workWishShiftId,
  dayOffWishKey,
  isDayOffWish,
  dayOffWishReason,
} from "@bublys-org/hotel-shift-puzzle-model";

/**
 * 編集UI・凡例の列順。休み + 勤務帯。キーは勤務帯の id で指す（名前は見出しに出すだけ）。
 */
export function buildWishOptions(
  shifts: readonly { id: string; name: string }[]
): { key: string; label: string }[] {
  const options = [{ key: DAY_OFF_WISH, label: "休み" }];
  const seen = new Set<string>();
  for (const shift of shifts) {
    if (!seen.has(shift.id)) {
      seen.add(shift.id);
      options.push({ key: workWishKey(shift.id), label: shift.name });
    }
  }
  return options;
}

/**
 * 入力ルール: 1日の希望は「休」か「勤務帯ごとの×／○」のどちらか一方。
 *
 *   - 休み列   : 「休」＝その日は休みたい            （モデル上は day-off を want）
 *   - 勤務帯列 : 「×」＝この帯には入れない          （モデル上は work:<勤務帯の id> を avoid）
 *                「○」＝この帯に入りたい            （モデル上は work:<勤務帯の id> を want）
 *
 * セルはクリックのたびに決まった順番で一巡する（{@link nextWishPreference}）:
 *   - 休み列   : 空欄 → 休 → 空欄
 *   - 勤務帯列 : 空欄 → × → ○ → 空欄
 *
 * 休みと勤務帯の希望は同じ日に共存しない。後から入れた方が勝ち、反対側は自動で消える
 * （＝入力を止めるのではなく、常に矛盾のない状態に落ちる）。
 * さらに「入れる勤務帯が1つも残らない日」は休みたい日と同じことなので、全帯に×が
 * 付いた時点で自動的に休みへ畳む。
 * モデル（StaffPeriodShiftWish）は want/avoid の汎用形のままで、この「休=want /
 * 勤務帯=×か○」という約束と排他はここだけが知っている。
 */

/**
 * そのセルを1回押したときの次の希望（null＝空欄に戻す）。入力の一巡はここだけが決める。
 *   - 休み列   : 空欄 → 休(want) → 空欄
 *   - 勤務帯列 : 空欄 → ×(avoid) → ○(want) → 空欄
 */
export const nextWishPreference = (
  key: string,
  current: ShiftWishPreference | undefined
): ShiftWishPreference | null => {
  if (key === DAY_OFF_WISH) return current === "want" ? null : "want";
  if (current === undefined) return "avoid";
  return current === "avoid" ? "want" : null;
};

/** 入力表に出す1文字（休み→「休」／勤務帯→ ×＝入れない・○＝入りたい） */
export const wishMarkOf = (key: string, pref: ShiftWishPreference): string => {
  if (key === DAY_OFF_WISH) return pref === "want" ? "休" : "×";
  return pref === "want" ? "○" : "×";
};

/** そのセルの今の意味（tooltip や説明に出す言葉）。空欄は「希望なし」 */
export const wishMeaningOf = (
  key: string,
  pref: ShiftWishPreference | null | undefined
): string => {
  if (!pref) return "希望なし";
  if (key === DAY_OFF_WISH)
    return pref === "want" ? "この日は休みたい" : "この日は休みたくない";
  return pref === "want" ? "この帯に入りたい" : "この帯には入れない";
};

/** その日は休み希望か（種別なし "day-off" でも種別あり "day-off:annual-leave" でも） */
export const isDayOffChosen = (
  wish: StaffPeriodShiftWish,
  day: WorkingDay
): boolean => {
  if (wish.preferenceFor(day, DAY_OFF_WISH) === "want") return true;
  const wishes = wish.wishesOn(day);
  return Object.keys(wishes).some((k) => isDayOffWish(k) && wishes[k] === "want");
};

/**
 * そのセルが「休み希望によって無効になっている」か（＝斜線を引くか）。
 * 無効セルもクリックは受け付ける（押せば休みが外れて×が入る＝後勝ち）。
 */
export const isBlockedByDayOff = (
  wish: StaffPeriodShiftWish,
  day: WorkingDay,
  key: string
): boolean => isWorkWish(key) && isDayOffChosen(wish, day);

/**
 * その日「入れる勤務帯が1つも残っていない」なら、休みたい日と同じこと。
 * ×をすべて消して休みに畳んだ新しい希望を返す（そうでなければそのまま）。
 */
const foldAllAvoidedIntoDayOff = (
  wish: StaffPeriodShiftWish,
  day: WorkingDay,
  optionKeys: string[]
): StaffPeriodShiftWish => {
  const workKeys = optionKeys.filter((k) => k !== DAY_OFF_WISH);
  if (workKeys.length === 0) return wish;
  if (!workKeys.every((k) => wish.preferenceFor(day, k) === "avoid")) return wish;

  const cleared = workKeys.reduce((w, k) => w.setPreference(day, k, null), wish);
  return cleared.setPreference(day, DAY_OFF_WISH, "want");
};

/**
 * 入力表のセルを1回押したときの新しい希望を返す。不変。
 *
 *   - そのセルの希望を一巡させる（{@link nextWishPreference}）
 *       休み列   : 空欄 → 休 → 空欄
 *       勤務帯列 : 空欄 → × → ○ → 空欄
 *   - 希望を入れるときは、同じ日の排他相手を消す
 *       休みを入れる       → その日の勤務帯の希望（×も○も）をすべて消す
 *       勤務帯に×か○を入れる → その日の休みを消す
 *   - その結果すべての勤務帯が×になったら、休みに畳む（入れる帯が無い＝休みたい）
 *
 * optionKeys はその入力表に並ぶ全オプション（休み＋各勤務帯）。「全帯が×か」を
 * 判定するのに要る。
 */
export function toggleWishInput(
  wish: StaffPeriodShiftWish,
  day: WorkingDay,
  key: string,
  optionKeys: string[]
): StaffPeriodShiftWish {
  const next = nextWishPreference(key, wish.preferenceFor(day, key));

  // 空欄に戻すだけなら排他は動かさない
  if (next === null) return wish.setPreference(day, key, null);

  // 入れる：先に排他相手を消してから、そのオプションを立てる
  const conflicting =
    key === DAY_OFF_WISH
      ? Object.keys(wish.wishesOn(day)).filter((k) => k !== DAY_OFF_WISH)
      : [DAY_OFF_WISH];
  const cleared = conflicting.reduce(
    (w, k) => w.setPreference(day, k, null),
    wish
  );
  return foldAllAvoidedIntoDayOff(
    cleared.setPreference(day, key, next),
    day,
    optionKeys
  );
}
