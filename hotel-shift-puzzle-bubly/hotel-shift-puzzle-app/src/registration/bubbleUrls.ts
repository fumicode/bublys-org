/**
 * bubbleUrls — このバブリの「バブル URL スキーム」を app 層で一元管理する。
 *
 * バブル URL（どの URL でどのバブルを開くか）は app（ルーティング）の関心事なので、
 * libs（domain/ui/feature）には一切持たせない。ここで:
 *   - オブジェクトの正規 URL（Staff / Schedule）を registerObjectUrl で登録する
 *     （ObjectView に object を渡すだけで開ける／ドラッグできるための「アドレス」）
 *   - ルート/サブビューの URL ビルダー（稼働日詳細・違反）を export し、bubbleRoutes や
 *     ScheduleGrid へ渡す
 *
 * ルートの pattern（bubbleRoutes.tsx）と URL の作り方（ここ）は対なので、同じ app 層に
 * 並べてズレないようにする。
 */
import { registerObjectUrl } from "@bublys-org/bubbles-ui";
import {
  CalendarMonthPeriod,
  SchedulePeriod,
} from "@bublys-org/hotel-shift-puzzle-model";
import {
  STAFF_TYPE,
  SCHEDULE_TYPE,
  LEAVE_WALLET_TYPE,
} from "@bublys-org/hotel-shift-puzzle-libs";

/** 店舗一覧バブル（名前・形態・区切り方・起算日） */
export const storeListUrl = (): string => `hotel-shift-puzzle/stores`;

/** 部署と所属のバブル（部署を作る・名前を直す、スタッフの所属を選ぶ） */
export const departmentBoardUrl = (): string => `hotel-shift-puzzle/departments`;

/** スタッフ詳細バブル */
export const staffUrl = (staffId: string): string =>
  `hotel-shift-puzzle/staffs/${staffId}`;

/** 全員のおやすみ財布の一覧バブル */
export const leaveWalletListUrl = (): string => `hotel-shift-puzzle/leave-wallets`;

/** スタッフのおやすみ財布バブル（年休・代休の付与と使用）。財布の id はスタッフの id */
export const leaveWalletUrl = (staffId: string): string =>
  `hotel-shift-puzzle/staffs/${staffId}/leave-wallet`;

/** おやすみ財布の世界線バブル（残高の変わった経緯） */
export const leaveWalletWorldLineUrl = (staffId: string): string =>
  `${leaveWalletUrl(staffId)}/world-line`;

/**
 * 勤務表から開いたスタッフ詳細バブル。どの勤務表から開いたかを URL で持つので、
 * 詳細にその勤務表の前月の振り返りが出る（スタッフ一覧から開く staffUrl には出ない）。
 * 最後の区切りが staffId なので、ここからドラッグしてもスタッフとして落とせる。
 */
export const scheduleStaffDetailUrl = (scheduleId: string, staffId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/staffs/${staffId}`;

/** シフト希望の入口。希望を集める期（＝勤務表がある期）が並ぶ一覧 */
export const shiftWishListUrl = (): string => `hotel-shift-puzzle/shift-wishes`;

/**
 * その期のシフト希望一覧バブル（スタッフ全員 × 回収状況）。期はキーで載せる
 * （"2026-06" / "four-week:2026-06-07"）。
 */
export const shiftWishPeriodUrl = (period: SchedulePeriod): string =>
  `hotel-shift-puzzle/shift-wishes/${period.key}`;

/** スタッフの期ごとのシフト希望の入力表バブル */
export const staffShiftWishUrl = (staffId: string, period: SchedulePeriod): string =>
  `hotel-shift-puzzle/staffs/${staffId}/shift-wish/${period.key}`;

/**
 * 希望のバブルの URL のパラメータから期を読む。期のキー（:periodKey）と、期を入れる前の
 * 年月（:year/:month。保存済みのバブル配置に残っている）のどちらでも読む。読めなければ undefined。
 */
export const periodOfWishParams = (params: Record<string, string>): SchedulePeriod | undefined => {
  if (params.periodKey !== undefined) return SchedulePeriod.fromKey(params.periodKey);
  const year = Number(params.year);
  const month = Number(params.month);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return undefined;
  }
  return CalendarMonthPeriod.of(year, month);
};

/** 振り返りバブル（確定版の振り返りを独立したバブルで開く） */
export const scheduleReviewUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/review`;

/** 月間勤務表バブル */
export const scheduleUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}`;

/** グローバルの制約セット（テンプレート）バブル。勤務表作成時にここからコピーされる */
export const constraintSetUrl = (): string => `hotel-shift-puzzle/constraints`;

/** 勤務スタッフ群バブル（誰が働くか・並び順・可能勤務帯・勤務帯の列をここで全部） */
export const scheduleStaffUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/staff`;

/** 予約状況（宿泊人数・部屋数）編集バブル（勤務表の予約行から開く） */
export const scheduleReservationInfoUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/reservation-info`;

/**
 * 世界線ビューバブル。`/history` で終わると bubbles-ui 側で画面下部ストリップ展開に
 * 特別扱いされるため、通常の bubble-side popChild にしたいこのバブルは別名（world-line）にする。
 */
export const scheduleWorldLineUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/world-line`;

/** キセキの木ビューバブル（SVG版・読み取り専用） */
export const scheduleWorldLineTreeUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/tree`;

/**
 * 抽出勤務表バブル（選択スタッフだけの勤務表）。
 * 選択スタッフID群をカンマ連結して URL に乗せる。同じ URL を抽出ボタンの data-url にも使う
 * ので、選択順ではなく安定した順（呼び出し側で勤務表の並び順）で渡す前提。
 */
export const scheduleExtractUrl = (scheduleId: string, staffIds: string[]): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/extract/${staffIds.join(",")}`;

/**
 * 勤務表の 1 セル（スタッフ×日）の URL。開くバブルは無く、**名乗るだけ**の住所
 * （右クリックでコメントを付ける・Excel に書き出すときにセルのコメントへ写す）。
 */
export const scheduleCellUrl = (scheduleId: string, staffId: string, dayKey: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/staffs/${staffId}/days/${dayKey}`;

/**
 * このバブリの URL の頭。勤務表ファイルには、ここから始まる URL のコメントだけを入れる
 * （同じ OS に載っているほかのバブリのコメントは、その書類のものではない）。
 */
export const HOTEL_URL_PREFIX = "hotel-shift-puzzle/";

/** 稼働日詳細バブル（勤務表の日付ヘッダから開く） */
export const scheduleDayUrl = (scheduleId: string, dayKey: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/days/${dayKey}`;

/**
 * 制約1つぶんのバブル URL。
 *
 * 主語は**制約セットID**（"global" か scheduleId）。開いているのは「勤務表の一部」ではなく
 * 「制約セットの中の1制約」なので、住所も制約セットで言う。おかげでグローバルの
 * テンプレートからも勤務表からも、同じ1本の pattern で開ける。
 */
export const constraintBubbleUrlOf = (
  constraintSetId: string,
  kind: "leaderRule" | "shiftInterval" | "limit" | "affinity" | "personal",
  key: string
): string => {
  const path =
    kind === "leaderRule"
      ? "leader-rules"
      : kind === "shiftInterval"
        ? "shift-interval-rules"
        : kind === "affinity"
          ? "affinity-rules"
          : kind === "personal"
            ? "personal"
            : "limits";
  if (kind === "affinity" && !key) {
    return `hotel-shift-puzzle/constraints/${constraintSetId}/${path}`;
  }
  return `hotel-shift-puzzle/constraints/${constraintSetId}/${path}/${key}`;
};

/** 制約違反バブル（赤帯・⊿マーカーから開く） */
export const scheduleViolationUrl = (
  scheduleId: string,
  violationKey: string
): string => `hotel-shift-puzzle/schedules/${scheduleId}/violations/${violationKey}`;

/** Excel入出力バブル（勤務表のインポート・エクスポート） */
export const shiftExcelUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/excel`;

/** 勤務表に効く制約の泡（曼荼羅UIで勤務表のまわりに座る） */
export const scheduleConstraintsUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/constraints`;

/** 勤務表の日ごとの集計の泡（曼荼羅UIで勤務表の下に座る。人数・責任者が居るか） */
export const scheduleDaySummaryUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/day-summary`;

/** 勤務表の人ごとの集計の泡（曼荼羅UIで勤務表の右に座る。休み・早番の日数） */
export const scheduleStaffTallyUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/staff-tally`;

/** 勤務表に打つシフトコマンドの泡（曼荼羅UIで勤務表のまわりに座る） */
export const scheduleCommandsUrl = (scheduleId: string): string =>
  `hotel-shift-puzzle/schedules/${scheduleId}/commands`;

/**
 * 勤務表ファイルバブル（ローカルファイルへの保存・読み込み）。
 * 特定の勤務表ではなく世界全体を扱うので、勤務表の下ではなくトップレベルに置く。
 */
export const worldFileUrl = (): string => `hotel-shift-puzzle/file`;

/**
 * 世界線インスペクタ（デバッグ用）。
 * メモリ（Redux の CAS）と IndexedDB に何が入っているかを覗く。
 * 特定の勤務表ではなく世界線の仕組みそのものを見るので、トップレベルに置く。
 */
export const worldLineInspectorUrl = (): string =>
  `hotel-shift-puzzle/world-line-inspector`;

/** 世界線を3Dで覗くビュー（デバッグ用） */
export const worldLine3DUrl = (): string => `hotel-shift-puzzle/world-line-3d`;

/** モデルのクラス図 */
export const modelClassDiagramUrl = (): string => `hotel-shift-puzzle/model-class-diagram`;

// オブジェクトの正規 URL を registry に登録（副作用）。libs の記述子からは url を外したので、
// ObjectView(object=...) の url 解決はこの登録が担う。このモジュールは bubbleRoutes から
// import されるため、ルート登録と同じタイミングで一度だけ走る。
registerObjectUrl(STAFF_TYPE, staffUrl);
registerObjectUrl(SCHEDULE_TYPE, scheduleUrl);
registerObjectUrl(LEAVE_WALLET_TYPE, leaveWalletUrl);
