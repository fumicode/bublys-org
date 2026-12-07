import { SHIFT_BG, SHIFT_FG } from "./constants.js";

/**
 * shiftSymbol — 勤務帯の記号（勤務表のセルに出る「文字＋色」）を決める1か所。
 *
 * ルール: **勤務帯を記号で出すときは、どこでも勤務表のセルと同じ文字・同じ色で出す。**
 * 文字と色の決め方はここにしか書かない。勤務表のセル（CellFace）も、セルの外で記号を出す
 * 部品（ui/ShiftSymbol）も、ここを引く。使う側で `shortName ?? startHour` や SHIFT_BG を
 * 書き写すと、場所ごとに文字や色が食い違う（日別バブルだけ「時」で出ていた、など）。
 */

/** 記号の出どころ。WorkShift も DutyType もそのまま渡せる形。 */
export type ShiftSymbolSource = {
  id: string;
  name?: string;
  /** セルに出す短い名前（"A" "準" "週"）。あればこれが記号の文字 */
  shortName?: string;
  /** 開始時刻の「時」。shortName が無い勤務帯の文字 */
  startHour?: number;
  /** 職場にいるか（DutyType）。false＝休みの区分。省略＝勤務帯 */
  present?: boolean;
};

/** 記号の姿（文字と色）。 */
export type ShiftSymbolFace = { text: string; bg: string; fg: string };

/** 色が決まっていない勤務帯の色 */
const UNKNOWN_SHIFT_COLOR = { bg: "#eee", fg: "#333" };
/** 休みの色（勤務表のセルの .e-off と同じグレー） */
export const DAY_OFF_SYMBOL_COLOR = { bg: "#f5f5f5", fg: "#9e9e9e" };

/** 記号の文字。短い名前 → 開始時刻の「時」 → id の順に、最初にあるもの。 */
export const shiftSymbolText = (source: ShiftSymbolSource): string =>
  source.shortName ?? (source.startHour != null ? String(source.startHour) : source.id);

/**
 * 勤務帯（または休みの区分）の記号の姿を返す。
 * source が引けなかったとき（消えた勤務帯を指している等）は、fallbackId を文字にして
 * 色の決まっていない勤務帯として描く。
 */
export function shiftSymbolOf(
  source: ShiftSymbolSource | undefined,
  fallbackId = "?"
): ShiftSymbolFace {
  if (!source) {
    return {
      text: fallbackId,
      bg: SHIFT_BG[fallbackId] ?? UNKNOWN_SHIFT_COLOR.bg,
      fg: SHIFT_FG[fallbackId] ?? UNKNOWN_SHIFT_COLOR.fg,
    };
  }
  const text = shiftSymbolText(source);
  if (source.present === false) return { text, ...DAY_OFF_SYMBOL_COLOR };
  return {
    text,
    bg: SHIFT_BG[source.id] ?? UNKNOWN_SHIFT_COLOR.bg,
    fg: SHIFT_FG[source.id] ?? UNKNOWN_SHIFT_COLOR.fg,
  };
}

/** 区分を問わない「休み」の記号（勤務表の休みのセルと同じ「休」）。 */
export const DAY_OFF_SYMBOL: ShiftSymbolSource = {
  id: "day-off",
  name: "休み",
  shortName: "休",
  present: false,
};

/**
 * 勤務帯の並びから「名前または id → 記号の出どころ」を作る。
 * ルール（責任者・勤務間インターバル・必須の並び）は勤務帯を**名前**で、構成ルールは **id** で
 * 指すので、どちらでも引けるようにする。同じ名前が複数あるときは先頭が代表。
 */
export const shiftSymbolLookup = (
  sources: readonly ShiftSymbolSource[]
): ((nameOrId: string) => ShiftSymbolSource | undefined) => {
  const byName = new Map<string, ShiftSymbolSource>();
  const byId = new Map<string, ShiftSymbolSource>();
  for (const s of sources) {
    if (s.name !== undefined && !byName.has(s.name)) byName.set(s.name, s);
    if (!byId.has(s.id)) byId.set(s.id, s);
  }
  return (nameOrId) => byName.get(nameOrId) ?? byId.get(nameOrId);
};
