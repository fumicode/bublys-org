/**
 * シフト表Excelエクスポートのオーケストレーション
 *
 * ドメインオブジェクト → Formatter → string[][] → .xlsx
 *
 * application 層に置く。
 */

import { tallyCategories, hasTotalColumn } from "@bublys-org/shiftonton-model";
import { formatGovernmentShift, type FormatInput } from "./GovernmentShiftFormatter.js";
import { formatHospitalShift, type HospitalFormatInput } from "./HospitalShiftFormatter.js";
import { GOVERNMENT_SYMBOL_MAPPING, HOSPITAL_SYMBOL_MAPPING, type SymbolMapping } from "./SymbolMapping.js";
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
  const { mapping = GOVERNMENT_SYMBOL_MAPPING } = options;
  const grid = formatGovernmentShift(input, mapping);

  const columnWidths = buildGovernmentColumnWidths(input.days.length);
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

  const cats = tallyCategories(input.attendanceKinds);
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

function buildGovernmentColumnWidths(dayCount: number): number[] {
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
