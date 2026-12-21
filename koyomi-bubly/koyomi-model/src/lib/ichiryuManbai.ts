/**
 * 一粒万倍日の判定。
 *
 * 一粒の籾が万倍に実る日。旧暦の月と日の十二支の組み合わせで決まる。
 * 月に4〜6日ある。
 *
 * 判定表（旧暦の月 → その月で一粒万倍日になる十二支の番号）:
 *   1月・7月: 丑(1)・午(6)
 *   2月・8月: 酉(9)・寅(2)
 *   3月・9月: 子(0)・卯(3) ※ 3月は子・未、9月は子・酉 とする資料もあるが、
 *             ここでは広く使われる「3月: 子・卯、9月: 酉・午」を採用
 *   4月・10月: 巳(5)・午(6)
 *   5月・11月: 酉(9)・寅(2) ※ 5月は寅・酉、11月は酉・巳 とする資料もある
 *   6月・12月: 子(0)・酉(9) ※ 6月は酉・巳 とする資料もある
 *
 * ★ 一粒万倍日の基準表は文献によって微妙に異なる。ここでは暦注計算の標準的な表を採る。
 */
import type { CalendarDate } from "./kyureki.js";
import { kyurekiOf } from "./kyureki.js";
import { etoOf } from "./eto.js";

/**
 * 旧暦の月（1〜12）→ 一粒万倍日になる十二支の番号の配列。
 * 十二支番号: 子=0, 丑=1, 寅=2, 卯=3, 辰=4, 巳=5, 午=6, 未=7, 申=8, 酉=9, 戌=10, 亥=11
 */
const TABLE: ReadonlyMap<number, readonly number[]> = new Map([
  [1, [1, 6]],   // 丑・午
  [2, [9, 2]],   // 酉・寅
  [3, [0, 7]],   // 子・未
  [4, [5, 6]],   // 巳・午
  [5, [9, 2]],   // 酉・寅
  [6, [5, 9]],   // 巳・酉
  [7, [1, 6]],   // 丑・午
  [8, [9, 2]],   // 酉・寅
  [9, [0, 9]],   // 子・酉
  [10, [5, 6]],  // 巳・午
  [11, [9, 2]],  // 酉・寅
  [12, [0, 5]],  // 子・巳
]);

/** その日が一粒万倍日か。旧暦の範囲外なら false */
export function isIchiryuManbai(date: CalendarDate): boolean {
  const kyureki = kyurekiOf(date);
  if (!kyureki) return false;
  const eto = etoOf(date);
  const qualifying = TABLE.get(kyureki.month);
  return qualifying !== undefined && qualifying.includes(eto.shiIndex);
}
