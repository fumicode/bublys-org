/**
 * ★ **海は曼荼羅**（`bubble-mandara`）。どの泡も 3×3 の 9 マスを持ち、中心が自分の中身、周りが開いたもの。
 *   旧い層の海は `?ui=layers` を付ければ今も開ける（見比べ・切り戻し用）。
 *
 * バブルの中身も、どちらの海かで少し変わる（勤務表は、曼荼羅なら制約・シフトコマンドを
 * まわりの泡に出す）ので、app とバブルルートの両方がここを見る。
 */
export const USE_MANDARA =
  typeof window === "undefined" || new URLSearchParams(window.location.search).get("ui") !== "layers";

/**
 * いまの海が曼荼羅か。バブルルートはこれを見る（`USE_MANDARA` を直接見ない）。
 * 同じバブルルートは OS の海（曼荼羅ではない）にも載るので、曼荼羅を敷く所（単体起動の app）だけが立てる。
 */
export const seaMode = { mandara: false };
