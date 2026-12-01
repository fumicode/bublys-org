// 勤務帯ごとの色（背景・文字）。セル表示と集計行で共有する。
export const SHIFT_BG: Record<string, string> = {
  early: "#e3f2fd",
  middle: "#fff8e1",
  late: "#f3e5f5",
  // 行政：正規職員
  "shift-A": "#e3f2fd",
  "shift-B": "#e8f5e9",
  "shift-E": "#fff8e1",
  "shift-H": "#fce4ec",
  "shift-h": "#f3e5f5",
  // 行政：会計年度任用
  "shift-①": "#e0f7fa",
  "shift-②": "#fff3e0",
  "shift-③": "#f1f8e9",
  "shift-④": "#ede7f6",
  "shift-⑤": "#fbe9e7",
  "shift-⑥": "#e8eaf6",
  "shift-⑦": "#efebe9",
};
export const SHIFT_FG: Record<string, string> = {
  early: "#1565c0",
  middle: "#ef6c00",
  late: "#6a1b9a",
  // 行政：正規職員
  "shift-A": "#1565c0",
  "shift-B": "#2e7d32",
  "shift-E": "#ef6c00",
  "shift-H": "#c62828",
  "shift-h": "#6a1b9a",
  // 行政：会計年度任用
  "shift-①": "#00838f",
  "shift-②": "#e65100",
  "shift-③": "#558b2f",
  "shift-④": "#4527a0",
  "shift-⑤": "#bf360c",
  "shift-⑥": "#283593",
  "shift-⑦": "#4e342e",
};

// グリッドの列幅
export const STAFF_COL_WIDTH = 168;
/** 狭い表示（スマホなど）のスタッフ列。名前だけを出して、日の列に幅を回す */
export const STAFF_COL_WIDTH_COMPACT = 88;
export const DAY_COL_WIDTH = 40;
/** 前月の末尾の列（読み取り専用・参考なので今月の列より細く） */
export const PREV_COL_WIDTH = 28;
export const OFF_COL_WIDTH = 40; // 右端付近「休（合計）」列
export const EARLY_COL_WIDTH = 40; // 一番右「早番日数」列
export const TALLY_COL_WIDTH = 40; // 勤務区分ベースの集計列（行政用）

/** 早番日数の集計対象にする勤務帯名（同名の複数 ID を合算する） */
export const EARLY_SHIFT_NAME = "早番";

/**
 * 人数不足セル（集計行の shiftId×day）の data-cell-key 接頭辞。
 * スタッフ×日セルの "staffId:dayKey" と衝突しないよう分けておく（ScheduleGridView の
 * ホバー判定と SummaryRow のセル描画の両方がこれを参照する）。
 */
export const DEMAND_CELL_KEY_PREFIX = "demand:";

/** 人数不足セルの data-cell-key を組み立てる。 */
export const demandCellKey = (shiftId: string, dayKey: string): string =>
  `${DEMAND_CELL_KEY_PREFIX}${shiftId}:${dayKey}`;

/**
 * 必要人数のセル（と行の見出し）の data-required-key を組み立てる。
 * キーボードのカーソルで選ばれたセルを DOM から引く（メニューのアンカー）のに使う。
 * dayKey が null なら行の見出し（全日まとめて）。
 */
export const requiredCellKey = (shiftName: string, dayKey: string | null): string =>
  `required:${shiftName}:${dayKey ?? "all"}`;

/** 曜日の表示（0=日 … 6=土）。WorkingDay.weekday の添字で引く。 */
export const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
