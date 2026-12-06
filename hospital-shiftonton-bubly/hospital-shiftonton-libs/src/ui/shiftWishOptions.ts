/**
 * シフト希望のオプションキー定義（編集UI・グリッド表示で共有）。
 *
 * StaffMonthlyShiftWish は「日→オプションキー→希望」の統一形でモデル化されていて、
 * オプションキーの意味（休暇区分／各勤務帯）はこの上位層が決める。ここでキーと表示ラベルを
 * 一元管理する。
 *   - 休暇区分: "day-off:<DutyType名>"  （例: "day-off:年休"）
 *   - 勤務帯  : "work:<勤務帯名>"
 */

import type {
  ShiftWishPreference,
  StaffMonthlyShiftWish,
  WorkingDay,
} from "../domain/index.js";

/** 希望との食い違いの違反種別（ShiftWishConstraint の type）。グリッドが希望の円で描き分けるのに使う */
export const SHIFT_WISH_MISMATCH = "shift-wish-mismatch";

export const workWishKey = (shiftName: string): string => `work:${shiftName}`;
export const isWorkWish = (key: string): boolean => key.startsWith("work:");
export const workWishName = (key: string): string => key.slice("work:".length);

export const dayOffWishKey = (reason: string): string => `day-off:${reason}`;
export const isDayOffWish = (key: string): boolean => key.startsWith("day-off:");
export const dayOffWishReason = (key: string): string | undefined =>
  key.startsWith("day-off:") ? key.slice("day-off:".length) : undefined;

/** オプションキー → 表示ラベル */
export const wishOptionLabel = (key: string): string => {
  const reason = dayOffWishReason(key);
  if (reason) return reason;
  return workWishName(key);
};

/**
 * 編集UI・凡例の列順。休暇区分 + 勤務帯名。
 *
 * 休暇区分（leaveNames）は不在の DutyType の名前。希望キーは "day-off:<名前>" になる。
 * 同じ日には休暇区分か勤務帯の希望のどちらか一方だけ（排他）。
 * 重複名は1つにまとめる（名前が同じなら同一勤務帯）。
 */
export function buildWishOptions(
  shiftNames: string[],
  leaveNames?: string[],
): { key: string; label: string }[] {
  const options: { key: string; label: string }[] = [];
  const seen = new Set<string>();
  if (leaveNames) {
    for (const name of leaveNames) {
      if (!seen.has(name)) {
        seen.add(name);
        options.push({ key: dayOffWishKey(name), label: name });
      }
    }
  }
  for (const name of shiftNames) {
    if (!seen.has(name)) {
      seen.add(name);
      options.push({ key: workWishKey(name), label: name });
    }
  }
  return options;
}

/**
 * 入力ルール: 1日の希望は「休暇区分」か「勤務帯ごとの×／○」のどちらか一方。
 *
 *   - 休暇区分列 : 「休」＝その日にこの休暇を取りたい （モデル上は day-off:<名前> を want）
 *   - 勤務帯列   : 「×」＝この帯には入れない          （モデル上は work:<名前> を avoid）
 *                  「○」＝この帯に入りたい            （モデル上は work:<名前> を want）
 *
 * セルはクリックのたびに決まった順番で一巡する（{@link nextWishPreference}）:
 *   - 休暇区分列 : 空欄 → 休(want) → 空欄
 *   - 勤務帯列   : 空欄 → ×(avoid) → ○(want) → 空欄
 *
 * 休暇区分と勤務帯の希望は同じ日に共存しない。後から入れた方が勝ち、反対側は自動で消える
 * （＝入力を止めるのではなく、常に矛盾のない状態に落ちる）。
 * 休暇区分同士も排他（1日に1種類）。
 * モデル（StaffMonthlyShiftWish）は want/avoid の汎用形のままで、この排他ルールは
 * ここだけが知っている。
 */

/**
 * そのセルを1回押したときの次の希望（null＝空欄に戻す）。入力の一巡はここだけが決める。
 *   - 休暇区分列 : 空欄 → 休(want) → 空欄
 *   - 勤務帯列   : 空欄 → ×(avoid) → ○(want) → 空欄
 */
export const nextWishPreference = (
  key: string,
  current: ShiftWishPreference | undefined
): ShiftWishPreference | null => {
  if (isDayOffWish(key)) return current === "want" ? null : "want";
  if (current === undefined) return "avoid";
  return current === "avoid" ? "want" : null;
};

/** 入力表に出す1文字（休み系→「休」／勤務帯→ ×＝入れない・○＝入りたい） */
export const wishMarkOf = (key: string, pref: ShiftWishPreference): string => {
  if (isDayOffWish(key)) return pref === "want" ? "休" : "×";
  return pref === "want" ? "○" : "×";
};

/** そのセルの今の意味（tooltip や説明に出す言葉）。空欄は「希望なし」 */
export const wishMeaningOf = (
  key: string,
  pref: ShiftWishPreference | null | undefined
): string => {
  if (!pref) return "希望なし";
  const reason = dayOffWishReason(key);
  if (reason)
    return pref === "want" ? `この日は${reason}を取りたい` : `${reason}は取りたくない`;
  return pref === "want" ? "この帯に入りたい" : "この帯には入れない";
};

/** その日は休暇区分が選ばれているか */
export const isDayOffChosen = (
  wish: StaffMonthlyShiftWish,
  day: WorkingDay
): boolean => {
  const wishes = wish.wishesOn(day);
  return Object.keys(wishes).some((k) => isDayOffWish(k) && wishes[k] === "want");
};

/**
 * そのセルが「休み希望によって無効になっている」か（＝斜線を引くか）。
 * 無効セルもクリックは受け付ける（押せば休みが外れて×が入る＝後勝ち）。
 */
export const isBlockedByDayOff = (
  wish: StaffMonthlyShiftWish,
  day: WorkingDay,
  key: string
): boolean => {
  if (!isDayOffChosen(wish, day)) return false;
  if (isWorkWish(key)) return true;
  if (isDayOffWish(key) && wish.preferenceFor(day, key) !== "want") return true;
  return false;
};

/**
 * 入力表のセルを1回押したときの新しい希望を返す。不変。
 *
 *   - そのセルの希望を一巡させる（{@link nextWishPreference}）
 *       休暇区分列 : 空欄 → 休 → 空欄
 *       勤務帯列   : 空欄 → × → ○ → 空欄
 *   - 希望を入れるときは、同じ日の排他相手を消す
 *       休暇区分を入れる     → その日の勤務帯の希望（×も○も）と他の休暇区分をすべて消す
 *       勤務帯に×か○を入れる → その日の休暇区分を消す
 *
 * optionKeys はその入力表に並ぶ全オプション（休暇区分＋各勤務帯）。
 */
export function toggleWishInput(
  wish: StaffMonthlyShiftWish,
  day: WorkingDay,
  key: string,
  _optionKeys: string[]
): StaffMonthlyShiftWish {
  const next = nextWishPreference(key, wish.preferenceFor(day, key));

  // 空欄に戻すだけなら排他は動かさない
  if (next === null) return wish.setPreference(day, key, null);

  // 入れる：先に排他相手を消してから、そのオプションを立てる
  // 休暇区分と勤務帯は排他。休暇区分同士も排他（1日に1種類）。
  const conflicting = isDayOffWish(key)
    ? Object.keys(wish.wishesOn(day)).filter((k) => k !== key)
    : Object.keys(wish.wishesOn(day)).filter((k) => isDayOffWish(k));
  const cleared = conflicting.reduce(
    (w, k) => w.setPreference(day, k, null),
    wish
  );
  return cleared.setPreference(day, key, next);
}
