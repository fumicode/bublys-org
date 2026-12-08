/**
 * ★ **海は曼荼羅**（`bubble-mandara`）。どの泡も 3×3 の 9 マスを持ち、中心が自分の中身、周りが開いたもの。
 *   旧い層の海は `?ui=layers` を付ければ今も開ける（見比べ・切り戻し用）。
 */
export const USE_MANDARA =
  typeof window === "undefined" || new URLSearchParams(window.location.search).get("ui") !== "layers";
