/**
 * シフト表Excelエクスポートのオーケストレーション
 *
 * ドメインオブジェクト → Formatter → string[][] → .xlsx
 *
 * feature 層に置く。
 */

import {
  formatGovernmentShift,
  formatHospitalShift,
  HOSPITAL_SYMBOL_MAPPING,
  tallyCategories,
  hasTotalColumn,
  type FormatInput,
  type HospitalFormatInput,
  type SymbolMapping,
} from "@bublys-org/hospital-shiftonton-model";
import { writeGridToExcel, downloadExcel } from "./excelIO.js";

export type ExcelExportOptions = {
  mapping?: SymbolMapping;
  filename?: string;
};

/**
 * FormatInput（行政版）からExcelファイル（ArrayBuffer）を生成する。
 */
export function exportShiftToExcel(
  input: FormatInput,
  options: ExcelExportOptions = {},
): ArrayBuffer {
  const { mapping = HOSPITAL_SYMBOL_MAPPING } = options;
  const grid = formatGovernmentShift(input, mapping);

  const columnWidths = buildColumnWidths(input.days.length);
  return writeGridToExcel(grid, {
    sheetName: "シフト",
    columnWidths,
  });
}

/**
 * FormatInput（行政版）からExcelを生成し、ブラウザでダウンロードする。
 */
export function downloadShiftExcel(
  input: FormatInput,
  options: ExcelExportOptions = {},
): void {
  const buffer = exportShiftToExcel(input, options);
  const filename =
    options.filename ?? buildDefaultFilename(input.title);
  downloadExcel(buffer, filename);
}

/**
 * HospitalFormatInput（病院版）からExcelファイル（ArrayBuffer）を生成する。
 */
export function exportHospitalShiftToExcel(
  input: HospitalFormatInput,
  options: ExcelExportOptions = {},
): ArrayBuffer {
  const { mapping = HOSPITAL_SYMBOL_MAPPING } = options;
  const grid = formatHospitalShift(input, mapping);

  const cats = tallyCategories(input.dutyTypes);
  const tallyCols = cats.length + (hasTotalColumn(cats) ? 1 : 0);
  const columnWidths = buildHospitalColumnWidths(input.days.length, tallyCols);
  return writeGridToExcel(grid, {
    sheetName: "勤務表",
    columnWidths,
  });
}

/**
 * HospitalFormatInput（病院版）からExcelを生成し、ブラウザでダウンロードする。
 */
export function downloadHospitalShiftExcel(
  input: HospitalFormatInput,
  options: ExcelExportOptions = {},
): void {
  const buffer = exportHospitalShiftToExcel(input, options);
  const filename =
    options.filename ?? buildDefaultFilename(input.title);
  downloadExcel(buffer, filename);
}

function buildColumnWidths(dayCount: number): number[] {
  return [
    3,  // 列0: 空
    4,  // 列1: 番号
    3,  // 列2: サブ番号
    10, // 列3: 名前
    ...new Array(dayCount).fill(4), // 日ごとのセル
  ];
}

function buildHospitalColumnWidths(dayCount: number, tallyCols: number): number[] {
  return [
    4,  // 列0: 番号
    3,  // 列1: サブ番号
    10, // 列2: 名前
    ...new Array(dayCount).fill(4),
    ...new Array(tallyCols).fill(5),
  ];
}

function buildDefaultFilename(title: string): string {
  const safe = title
    .replace(/[\\/:*?"<>|]/g, "_")
    .slice(0, 60);
  return `${safe}.xlsx`;
}
