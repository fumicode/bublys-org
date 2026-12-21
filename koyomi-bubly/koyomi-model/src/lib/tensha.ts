/**
 * 天赦日の判定。
 *
 * 天が万物の罪を赦す日。年に5〜6回しかない最上の吉日。
 * 季節（節切り）と日の干支の組み合わせで決まる:
 *   春（立春〜立夏の前日）: 戊寅（干支番号 14）
 *   夏（立夏〜立秋の前日）: 甲午（干支番号 30）
 *   秋（立秋〜立冬の前日）: 戊申（干支番号 44）
 *   冬（立冬〜立春の前日）: 甲子（干支番号  0）
 *
 * 季節は二十四節気の「節」で区切る（節切り）。
 * 二十四節気の正確な日時は天文計算で決まるが、2020〜2032年の範囲では
 * 四立（立春・立夏・立秋・立冬）の日付テーブルで十分。
 */
import type { CalendarDate } from "./kyureki.js";
import { etoOf } from "./eto.js";

type Season = "spring" | "summer" | "autumn" | "winter";

/** 季節ごとの天赦日の干支番号 */
const TENSHA_ETO: Record<Season, number> = {
  spring: 14, // 戊寅
  summer: 30, // 甲午
  autumn: 44, // 戊申
  winter: 0,  // 甲子
};

/**
 * 四立の日付テーブル（日本時間）。年 → [立春, 立夏, 立秋, 立冬] の月日。
 * 国立天文台の暦要項に基づく。
 */
const SHIRITSU: Record<number, readonly [md: [number, number], md: [number, number], md: [number, number], md: [number, number]]> = {
  2020: [[2, 4], [5, 5], [8, 7], [11, 7]],
  2021: [[2, 3], [5, 5], [8, 7], [11, 7]],
  2022: [[2, 4], [5, 5], [8, 7], [11, 7]],
  2023: [[2, 4], [5, 6], [8, 8], [11, 8]],
  2024: [[2, 4], [5, 5], [8, 7], [11, 7]],
  2025: [[2, 3], [5, 5], [8, 7], [11, 7]],
  2026: [[2, 4], [5, 5], [8, 7], [11, 7]],
  2027: [[2, 4], [5, 6], [8, 7], [11, 7]],
  2028: [[2, 4], [5, 5], [8, 7], [11, 7]],
  2029: [[2, 3], [5, 5], [8, 7], [11, 7]],
  2030: [[2, 4], [5, 5], [8, 7], [11, 7]],
  2031: [[2, 4], [5, 6], [8, 7], [11, 7]],
  2032: [[2, 4], [5, 5], [8, 7], [11, 7]],
};

function toMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

/** その日の季節（節切り）。テーブルの範囲外なら undefined */
function seasonOf(date: CalendarDate): Season | undefined {
  const y = date.year;
  const s = SHIRITSU[y];
  if (!s) return undefined;

  const ms = toMs(date.year, date.month, date.day);

  // 立春より前 → 前年の冬
  const risshun = toMs(y, s[0][0], s[0][1]);
  if (ms < risshun) {
    // 前年の立冬以降が冬
    const prevS = SHIRITSU[y - 1];
    return prevS ? "winter" : undefined;
  }

  const rikka = toMs(y, s[1][0], s[1][1]);
  if (ms < rikka) return "spring";

  const risshuu = toMs(y, s[2][0], s[2][1]);
  if (ms < risshuu) return "summer";

  const rittou = toMs(y, s[3][0], s[3][1]);
  if (ms < rittou) return "autumn";

  return "winter";
}

/** その日が天赦日か。テーブルの範囲外なら false */
export function isTensha(date: CalendarDate): boolean {
  const season = seasonOf(date);
  if (!season) return false;
  const eto = etoOf(date);
  return eto.index === TENSHA_ETO[season];
}
