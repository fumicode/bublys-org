/**
 * **時間の値と、泡の url・型名の対応。**
 *
 * 時間の値は不変で、同じ値なら同じ正準表記（`notation`）になる。だから
 * **url はその表記そのもの**（`toki/<表記>`）── id を振る台帳は要らない。
 * 掴んで別の泡・別のバブリへ運んでも、url 1 本で同じ値に戻る。
 */
import {
  type TemporalKind, type TemporalObject, tryParseTemporal,
} from "@bublys-org/toki-model";

/** 値の種類 → 登録簿に名乗る型名（掴んで運ぶときの型は `type/day` のようになる） */
export const TOKI_TYPE_NAME: Record<TemporalKind, string> = {
  century: "Century",
  decade: "Decade",
  year: "Year",
  quarter: "Quarter",
  month: "Month",
  week: "Week",
  day: "Day",
  hour: "Hour",
  minute: "Minute",
  second: "Second",
  millisecond: "Millisecond",
  instant: "Instant",
  "time-range": "TimeRange",
  duration: "Duration",
  "time-of-day": "TimeOfDay",
  "time-of-day-range": "TimeOfDayRange",
  approximate: "Approximate",
  uncertain: "Uncertain",
};

export const TOKI_URL_PREFIX = "toki/";

/**
 * 表記 → url。
 * ★ 表記には `@`（一点の印）が入る。泡の url では `@` が世界線の節を指す印なので、
 *   そのままだと取り違えられる。**url の中で別の意味を持つ字だけ**をエンコードして載せる
 *   （全部エンコードすると、泡のヘッダーに `T05%2B1d` のような読めない url が出る）。
 */
export const tokiUrlOfNotation = (notation: string): string =>
  `${TOKI_URL_PREFIX}${notation.replace(/[%@/?#]/g, encodeURIComponent)}`;

export const tokiUrl = (value: TemporalObject): string => tokiUrlOfNotation(value.notation);

/** url → 値。時間の値の url でなければ undefined */
export const temporalFromUrl = (url: string): TemporalObject | undefined => {
  if (!url.startsWith(TOKI_URL_PREFIX)) return undefined;
  const segment = url.slice(TOKI_URL_PREFIX.length);
  if (!segment || segment.includes("/")) return undefined;
  try {
    return tryParseTemporal(decodeURIComponent(segment));
  } catch {
    return undefined; // 壊れたエンコード
  }
};
