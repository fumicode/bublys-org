/**
 * storeFormats — このデプロイで選べる形態・区切り方
 *
 * 形態（ホテル・行政…）は店舗のデータが決める。デプロイが決めるのは
 * **既定の形態と、選べる形態**だけ。
 *
 * 決定の優先順位:
 *   1. URLクエリパラメータ `?format=government` （開発時の即時切り替え用）
 *   2. 環境変数 `VITE_SHIFT_FORMATS`            （本番デプロイ用）
 *   3. 既定値 `hotel`
 *
 * 値の書き方はどちらも同じ（カンマ区切り、先頭が既定）:
 *   hotel              … ホテル版
 *   government         … 行政版
 *   hospital           … 病院版
 *   hotel,government   … 両方（先頭のホテルが既定）
 *
 * 選べる区切り方は、選べる形態から決める。ホテルは暦月だけ（今のターゲットは暦月なので、
 * 4週はホテル版には出さない）。行政は4週と暦月（区切り方は店舗の設定）。
 *
 * 例データもここで決まる形態に合わせる（`useSampleWhenEmpty` / `WorldFilePanel` に渡す）。
 */
import {
  Format,
  type PeriodRuleKind,
  type FormatId,
} from "@bublys-org/shiftonton-model";

/** URLクエリパラメータ `?format=` を読む（なければ undefined） */
const formatFromUrl: string | undefined =
  typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("format") ?? undefined
    : undefined;

/** このデプロイで選べる形態（先頭が既定）。URL > .env > hotel の優先順 */
export const availableStoreFormats: readonly Format[] = Format.listOf(
  formatFromUrl ?? import.meta.env.VITE_SHIFT_FORMATS
);

/** 形態ごとに選べる区切り方 */
const RULE_KINDS_BY_FORMAT: Record<FormatId, readonly PeriodRuleKind[]> = {
  hotel: ["calendar-month"],
  government: ["four-week", "calendar-month"],
  hospital: ["calendar-month"],
};

/** このデプロイで選べる区切り方（選べる形態のぶんを合わせる） */
export const availablePeriodRuleKinds: readonly PeriodRuleKind[] = [
  ...new Set(availableStoreFormats.flatMap((f) => RULE_KINDS_BY_FORMAT[f.id])),
];
