/**
 * ShiftImportConverter — パース結果をドメインオブジェクトに変換する
 *
 * GovernmentShiftParser が返す構造化データ（GovernmentShiftImportData）を、
 * シフトントンのドメインオブジェクト群に変換する。
 *
 * 生成するもの:
 *   - StaffPeriodShiftWish[]: 各スタッフの希望（年休・勤務帯の希望）
 *   - 確定休みの割当情報: 休暇・週休・祝日を DAY_OFF として埋めるためのデータ
 *   - スタッフ名の一覧: WorkingStaffGroup を作るための素材
 *
 * このモジュールは SchedulingTable や WorkingStaffGroup を直接作らない。
 * それらの生成は feature 層が担う（ID の採番やスコープの管理が必要なため）。
 * ここでは feature 層に渡す「素材」を用意する。
 *
 * 純粋関数。React も Redux も import しない。
 */

import { ShiftVocabulary } from "../attendance/ShiftVocabulary.js";
import { WorkingDay } from "../period/WorkingDay.js";
import {
  StaffPeriodShiftWish,
  type ShiftWishPreference,
} from "../scheduling/schedule/StaffPeriodShiftWish.js";
import type { SchedulePeriod } from "../period/SchedulePeriod.js";
import type {
  GovernmentShiftImportData,
  StaffEntry,
  LegendSection,
} from "./GovernmentShiftParser.js";
import type { SymbolMapping, ConfirmedDayOffReason } from "./SymbolMapping.js";
import type { WorkShiftSet } from "../attendance/WorkShiftSet.js";

// ========== 変換結果 ==========

/** スタッフ1人ぶんの変換結果 */
export type StaffImportResult = {
  /** スタッフ名 */
  name: string;
  /** 行番号（表示用） */
  rowNumber: number | undefined;
  /** グループ内番号（会計年度任用の番号） */
  subNumber: number | undefined;
  /** シフト希望（期が確定していれば生成される） */
  wish: StaffPeriodShiftWish | undefined;
  /** 確定休みの一覧（日 → 理由）。feature 層が ShiftAssignment に変換する */
  confirmedDaysOff: ReadonlyMap<string, ConfirmedDayOffReason>;
  /** 解釈できなかった記号（日 → 記号。ログや警告表示用） */
  unknownSymbols: ReadonlyMap<string, string>;
};

/** インポート全体の変換結果 */
export type ShiftImportResult = {
  /** タイトル */
  title: string;
  /** 期間 */
  period: SchedulePeriod | undefined;
  /** 稼働日の一覧 */
  days: WorkingDay[];
  /** スタッフごとの変換結果 */
  staffResults: StaffImportResult[];
  /** テンプレートの凡例セクション（正規職員 / 会計年度任用） */
  legendSections: LegendSection[];
  /** 月間休暇日数（AI4セルの値）。休日制約の入り口 */
  holidayCount: number | undefined;
};

// ========== 変換関数 ==========

/**
 * パース結果をドメインの素材に変換する。
 *
 * @param data - GovernmentShiftParser の出力
 * @param mapping - 記号の変換テーブル（形態が持つ）
 * @param staffIdOf - スタッフ名 → staffId の対応（feature 層が既存のスタッフとの突合に使う）
 */
export function convertImportData(
  data: GovernmentShiftImportData,
  mapping: SymbolMapping,
  staffIdOf: (name: string, index: number) => string,
): ShiftImportResult {
  const staffResults = data.staffEntries.map((entry, index) =>
    convertStaffEntry(entry, data, mapping, staffIdOf(entry.name, index)),
  );

  return {
    title: data.title,
    period: data.period,
    days: data.days,
    staffResults,
    legendSections: data.legendSections,
    holidayCount: data.holidayCount,
  };
}

function convertStaffEntry(
  entry: StaffEntry,
  data: GovernmentShiftImportData,
  mapping: SymbolMapping,
  staffId: string,
): StaffImportResult {
  const confirmedDaysOff = new Map<string, ConfirmedDayOffReason>();
  const unknownSymbols = new Map<string, string>();
  const byDay: Record<string, Record<string, ShiftWishPreference>> = {};

  for (const day of data.days) {
    const symbol = entry.cellsByDay.get(day.key);
    if (!symbol || mapping.isEmpty(symbol)) continue;

    const interpretation = mapping.interpret(symbol);
    if (!interpretation) {
      unknownSymbols.set(day.key, symbol);
      continue;
    }

    switch (interpretation.kind) {
      case "confirmed-day-off":
        confirmedDaysOff.set(day.key, interpretation.reason);
        break;
      case "wish": {
        const dayMap: Record<string, ShiftWishPreference> = {};
        for (const opt of interpretation.options) {
          dayMap[opt.optionKey] = opt.preference;
        }
        byDay[day.key] = dayMap;
        break;
      }
    }
  }

  let wish: StaffPeriodShiftWish | undefined;
  if (data.period) {
    wish = new StaffPeriodShiftWish({
      staffId,
      period: data.period,
      byDay,
      submittedAt: null,
    });
  }

  return {
    name: entry.name,
    rowNumber: entry.rowNumber,
    subNumber: entry.subNumber,
    wish,
    confirmedDaysOff,
    unknownSymbols,
  };
}

// ========== 凡例 → 可能勤務帯ID ==========

/** 全角英数を半角に変換する */
function normalizeFullWidth(text: string): string {
  return text.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  );
}

/**
 * 凡例セクションのシンボルから、対応する勤務帯IDの配列を返す。
 *
 * 凡例のシンボル（全角 "Ａ" 等）→ 半角化 → SymbolMapping で解釈 →
 * optionKey "work:<勤務帯の id>" から id を取り出し →
 * WorkShiftSet にその勤務帯があれば採用（古い記号表の略号も ShiftVocabulary が id に読み替える）
 */
export function legendToShiftIds(
  section: LegendSection,
  mapping: SymbolMapping,
  shiftSet: WorkShiftSet,
): string[] {
  const vocabulary = ShiftVocabulary.of(shiftSet.shifts);
  const ids: string[] = [];
  for (const symbol of section.symbols) {
    const normalized = normalizeFullWidth(symbol);
    const interp = mapping.interpret(normalized);
    if (interp?.kind !== "wish") continue;
    for (const opt of interp.options) {
      const m = opt.optionKey.match(/^work:(.+)$/);
      if (!m) continue;
      const shiftId = vocabulary.shiftIdOf(m[1]);
      if (shiftSet.shifts.some((s) => s.id === shiftId)) ids.push(shiftId);
    }
  }
  return ids;
}
