/**
 * HospitalShiftFormatter — 病院版シフト表のエクスポート
 *
 * 勤務表グリッドとほぼ同じ体裁の2次元文字列配列に変換する。
 *   - 行: スタッフ（行番号・名前）
 *   - 列: 日付
 *   - 行の右端: カテゴリ別集計（深夜・準夜・日勤）＋計
 *   - 下部の集計行: 日ごとのカテゴリ別合計（深夜計・準夜計・日勤計）
 *
 * 純粋関数。React も Redux も import しない。
 */

import { WorkingDay } from "../schedule/WorkingDay.js";
import { DAY_OFF, type ShiftValue } from "../schedule/ShiftAssignment.js";
import type { SchedulePeriod } from "../schedule/SchedulePeriod.js";
import type { DutyType } from "../schedule/DutyType.js";
import {
  computeDutyTally,
  tallyCategories,
  hasTotalColumn,
  formatTallyValue,
  type TallyCategory,
} from "../schedule/dutyTally.js";
import type { MonthlyStaffSchedule } from "../schedule/MonthlyStaffSchedule.js";
import { type SymbolMapping, dutyWishKey } from "./SymbolMapping.js";
import type { StaffRow } from "./GovernmentShiftFormatter.js";

// ========== 曜日 ==========

const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"] as const;

// ========== 入力型 ==========

export type HospitalFormatInput = {
  title: string;
  period: SchedulePeriod;
  days: WorkingDay[];
  staffRows: StaffRow[];
  schedule: MonthlyStaffSchedule;
  dutyTypes: readonly DutyType[];
  shiftValueOf: (staffId: string, dayKey: string) => ShiftValue;
  dayOffReasonOf: (staffId: string, dayKey: string) => string | undefined;
};

// ========== フォーマッタ ==========

export function formatHospitalShift(
  input: HospitalFormatInput,
  mapping: SymbolMapping,
): string[][] {
  const { days, staffRows, schedule, dutyTypes } = input;
  const cats = tallyCategories(dutyTypes);
  const showTotal = hasTotalColumn(cats);
  const tallyCols = cats.length + (showTotal ? 1 : 0);

  const grid: string[][] = [];

  // 行0: タイトル行
  grid.push(buildTitleRow(input.title, days.length, tallyCols));

  // 行1: 日付行
  grid.push(buildDayRow(input.period, days, cats, showTotal));

  // 行2: 曜日行
  grid.push(buildWeekdayRow(days, cats, showTotal));

  // スタッフ行
  const staffIds = staffRows.map((s) => s.staffId);
  const tallies = computeDutyTally(schedule, staffIds, dutyTypes, cats);
  const tallyMap = new Map(tallies.map((t) => [t.staffId, t]));

  for (const staff of staffRows) {
    grid.push(
      buildStaffRow(staff, days, input, mapping, cats, showTotal, tallyMap),
    );
  }

  // 集計行: カテゴリごとの日別合計（深夜計・準夜計・日勤計）
  grid.push(...buildCategorySummaryRows(input, days, mapping, dutyTypes, cats));

  return grid;
}

// ========== ヘッダー列 ==========

const HEADER_COLS = 3; // 番号, サブ番号, 名前

function rowWidth(dayCount: number, tallyCols: number): number {
  return HEADER_COLS + dayCount + tallyCols;
}

function buildTitleRow(
  title: string,
  dayCount: number,
  tallyCols: number,
): string[] {
  const row = new Array(rowWidth(dayCount, tallyCols)).fill("");
  row[0] = title;
  return row;
}

function buildDayRow(
  period: SchedulePeriod,
  days: WorkingDay[],
  cats: TallyCategory[],
  showTotal: boolean,
): string[] {
  const tallyCols = cats.length + (showTotal ? 1 : 0);
  const row = new Array(rowWidth(days.length, tallyCols)).fill("");

  // 月ラベル
  const startMonth = days[0].month;
  const endMonth = days[days.length - 1].month;
  row[0] = startMonth === endMonth
    ? `${startMonth}月`
    : `${startMonth}-${endMonth}月`;

  for (let i = 0; i < days.length; i++) {
    row[HEADER_COLS + i] = String(days[i].day);
  }

  // 集計列のヘッダ
  const tallyStart = HEADER_COLS + days.length;
  for (let i = 0; i < cats.length; i++) {
    row[tallyStart + i] = cats[i].name;
  }
  if (showTotal) {
    row[tallyStart + cats.length] = "計";
  }
  return row;
}

function buildWeekdayRow(
  days: WorkingDay[],
  cats: TallyCategory[],
  showTotal: boolean,
): string[] {
  const tallyCols = cats.length + (showTotal ? 1 : 0);
  const row = new Array(rowWidth(days.length, tallyCols)).fill("");
  for (let i = 0; i < days.length; i++) {
    row[HEADER_COLS + i] = WEEKDAY_LABELS[days[i].weekday];
  }
  return row;
}

// ========== スタッフ行 ==========

function buildStaffRow(
  staff: StaffRow,
  days: WorkingDay[],
  input: HospitalFormatInput,
  mapping: SymbolMapping,
  cats: TallyCategory[],
  showTotal: boolean,
  tallyMap: Map<string, { byCategory: ReadonlyMap<string, number>; total: number }>,
): string[] {
  const tallyCols = cats.length + (showTotal ? 1 : 0);
  const row = new Array(rowWidth(days.length, tallyCols)).fill("");

  // ヘッダー列
  if (staff.rowNumber !== undefined) row[0] = String(staff.rowNumber);
  if (staff.subNumber !== undefined) row[1] = String(staff.subNumber);
  row[2] = staff.name;

  // セル値
  for (let i = 0; i < days.length; i++) {
    row[HEADER_COLS + i] = cellValueFor(
      staff.staffId,
      days[i].key,
      input,
      mapping,
    );
  }

  // 集計列
  const tally = tallyMap.get(staff.staffId);
  const tallyStart = HEADER_COLS + days.length;
  for (let i = 0; i < cats.length; i++) {
    const val = tally?.byCategory.get(cats[i].name) ?? 0;
    row[tallyStart + i] = val > 0 ? formatTallyValue(val) : "";
  }
  if (showTotal) {
    const total = tally?.total ?? 0;
    row[tallyStart + cats.length] = total > 0 ? formatTallyValue(total) : "";
  }

  return row;
}

function cellValueFor(
  staffId: string,
  dayKey: string,
  input: HospitalFormatInput,
  mapping: SymbolMapping,
): string {
  const shiftValue = input.shiftValueOf(staffId, dayKey);

  if (shiftValue === DAY_OFF) {
    const reason = input.dayOffReasonOf(staffId, dayKey);
    if (reason) {
      return mapping.symbolForDutyName(reason) ?? mapping.symbolForWish(dutyWishKey(reason)) ?? reason;
    }
    return "";
  }

  if (shiftValue !== null) {
    return mapping.symbolForWish(dutyWishKey(shiftValue)) ?? shiftValue;
  }

  const dayOffReason = input.dayOffReasonOf(staffId, dayKey);
  if (dayOffReason) {
    return mapping.symbolForDutyName(dayOffReason) ?? mapping.symbolForWish(dutyWishKey(dayOffReason)) ?? dayOffReason;
  }

  return "";
}

// ========== カテゴリ集計行（日ごと） ==========

/**
 * 日ごとの深夜計・準夜計・日勤計を集計行として追加する。
 * summaryModel.ts の CATEGORY_GROUPS と同じロジック。
 */
function buildCategorySummaryRows(
  input: HospitalFormatInput,
  days: WorkingDay[],
  mapping: SymbolMapping,
  dutyTypes: readonly DutyType[],
  cats: TallyCategory[],
): string[][] {
  const tallyCols = cats.length + 1; // showTotal は集計行では不要だが幅を揃える
  const summaryCategories = ["深夜", "準夜", "日勤"];
  const rows: string[][] = [];

  // mid は日勤計から除外（summaryModel.ts に揃える）
  const excludeFromDayShift = new Set(["mid"]);

  for (const catName of summaryCategories) {
    const catDutyTypeIds: string[] = [];
    for (const dt of dutyTypes) {
      if (!dt.present) continue;
      if (catName === "日勤" && excludeFromDayShift.has(dt.id)) continue;
      if (dt.tallyContributions.some((c) => c.category === catName)) {
        catDutyTypeIds.push(dt.id);
      }
    }

    const row = new Array(rowWidth(days.length, tallyCols)).fill("");
    row[2] = `${catName}計`;

    for (let i = 0; i < days.length; i++) {
      let count = 0;
      for (const staff of input.staffRows) {
        const shiftValue = input.shiftValueOf(staff.staffId, days[i].key);
        if (shiftValue !== null && shiftValue !== DAY_OFF) {
          if (catDutyTypeIds.includes(shiftValue)) {
            count++;
          }
        }
      }
      row[HEADER_COLS + i] = count > 0 ? String(count) : "";
    }

    rows.push(row);
  }

  return rows;
}
