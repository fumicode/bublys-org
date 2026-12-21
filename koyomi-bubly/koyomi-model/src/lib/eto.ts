/**
 * 日の干支（六十干支）。
 *
 * 干支は60日周期で巡る。基準日（元期）からの日数を60で割った余りが干支の番号。
 * 十干（甲乙丙丁…）は10周期、十二支（子丑寅卯…）は12周期。
 */
import type { CalendarDate } from "./kyureki.js";

/** 十干 */
export const JIKKAN = [
  "甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸",
] as const;
export type Jikkan = (typeof JIKKAN)[number];

/** 十二支 */
export const JUNISHI = [
  "子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥",
] as const;
export type Junishi = (typeof JUNISHI)[number];

export type Eto = {
  /** 六十干支の番号（0〜59） */
  index: number;
  /** 十干の番号（0〜9） */
  kanIndex: number;
  /** 十二支の番号（0〜11） */
  shiIndex: number;
  /** 十干 */
  kan: Jikkan;
  /** 十二支 */
  shi: Junishi;
  /** "甲子" のような干支の名前 */
  label: string;
};

const DAY_MS = 86_400_000;

/**
 * 基準日: 2000-01-07 は甲子（干支番号 0）。
 * UTC のミリ秒で持つ。
 */
const EPOCH_MS = Date.UTC(2000, 0, 7); // 2000-01-07 甲子

/** その日の干支 */
export function etoOf(date: CalendarDate): Eto {
  const ms = Date.UTC(date.year, date.month - 1, date.day);
  const days = Math.round((ms - EPOCH_MS) / DAY_MS);
  // JS の % は負も返すので、正にする
  const index = ((days % 60) + 60) % 60;
  const kanIndex = index % 10;
  const shiIndex = index % 12;
  return {
    index,
    kanIndex,
    shiIndex,
    kan: JIKKAN[kanIndex],
    shi: JUNISHI[shiIndex],
    label: `${JIKKAN[kanIndex]}${JUNISHI[shiIndex]}`,
  };
}
