/**
 * 画面上の「もの」としてのオブジェクト型名。
 *
 * ここに置くのは、世界線に保存される集約（`objects/shiftontonObjects.tsx` の SHIFTONTON_OBJECTS）
 * ではないが、**画面の上ではひとつの「もの」として振る舞う**もの。
 * ObjectView の約束（オブジェクトを表し、ドラッグでき、ダブルクリックでバブルが開く）を
 * 満たすには型名が要るので、ここで名前を付ける。
 *
 * 集約と違うのは、単独では保存されないこと。勤務日は勤務表の中の1日だし、責任者ルールは
 * 制約オブジェクトの中の1件で、どちらも親の集約に属している。だから CAS の記述子は持たず、
 * ドラッグ種別とアイコンだけを登録する（`object-type-registration.ts`）。
 *
 * URL は app 層から注入される（型に固定の id が無く、どの勤務表の何日か・どの月か・
 * 誰の分か、で決まるため `registerObjectUrl` の id → url が使えない）。
 */

/** 勤務表の稼働日（グリッドの日付ヘッダ） */
export const SCHEDULE_DAY_VIEW_TYPE = "ScheduleDay";

/** 責任者ルール（早責・予責・夜責 …の制約アイコン） */
export const SCHEDULE_LEADER_RULE_VIEW_TYPE = "ScheduleLeaderRule";

/** 世界線ビュー（この勤務表のこれまでの分岐） */
export const SCHEDULE_WORLD_LINE_VIEW_TYPE = "ScheduleWorldLine";

/** キセキの木ビュー（世界線を木で描いた読み取り専用ビュー） */
export const SCHEDULE_WORLD_LINE_TREE_VIEW_TYPE = "ScheduleWorldLineTree";

/** 数と真偽で言い切れる制約1つ（連勤・休日・休み上限・希望）。バブルで開いて直す */
export const CONSTRAINT_LIMIT_VIEW_TYPE = "ConstraintLimit";

/** 人ごとに値を上書きできる制約1つ（休みの形など）。バブルで開いて直す */
export const PERSONAL_CONSTRAINT_VIEW_TYPE = "PersonalConstraint";

/** 勤務間インターバルのルール1つ。バブルで開いて図を見る */
export const SHIFT_INTERVAL_RULE_VIEW_TYPE = "ShiftIntervalRule";

/** 構成ルール1つ（準夜帯構成などのベン図）。バブルで開いて図を見る */
export const COMPOSITION_RULE_VIEW_TYPE = "constraint-composition-rule";

/** ペアリングルール1つ（準夜→深夜などの必須シーケンス）。バブルで開いて図を見る */
export const SHIFT_PAIRING_RULE_VIEW_TYPE = "constraint-shift-pairing-rule";
/** その月のシフト希望（スタッフ全員 × 回収状況の一覧） */
export const SHIFT_WISH_MONTH_VIEW_TYPE = "ShiftWishMonth";

/**
 * ひとりぶんの希望入力表（スタッフ×月）。
 *
 * 集約 StaffPeriodShiftWish そのものではなく「その人のその月の入力表」という画面上の
 * もの。まだ一度も入力していない月は集約が存在しないが、入力表は開けるので型名は要る。
 */
export const STAFF_SHIFT_WISH_SHEET_VIEW_TYPE = "StaffShiftWishSheet";

/** Excel入出力（勤務表のインポート・エクスポート） */
export const SHIFT_EXCEL_VIEW_TYPE = "ShiftExcel";

/** 勤務表に効く制約の一覧（稼働日ごと・人ごと・全体のアイコン帯） */
export const SCHEDULE_CONSTRAINTS_VIEW_TYPE = "ScheduleConstraints";

/** 相性制約の一覧（斥力ペア）。制約の帯の「相性」アイコン（ScheduleConstraintsBar） */
export const AFFINITY_RULES_VIEW_TYPE = "constraint-affinity-rules";

/** 勤務表に打つシフトコマンド（希望を叶える・解決案生成・必要人数を埋める） */
export const SHIFT_COMMANDS_VIEW_TYPE = "ShiftCommands";

/**
 * ひとりぶんのおやすみ財布（年休・代休の残高）。
 *
 * 集約 LeaveWallet の登録名（`LEAVE_WALLET_TYPE`）はこの文字列をそのまま使う。
 * まだ一度も付与していない人は集約が存在しないが、財布は開けるので、ここでも名前を持つ。
 */
export const LEAVE_WALLET_VIEW_TYPE = "LeaveWallet";

/** ひとりぶんのおやすみ財布の世界線（残高の変わった経緯） */
export const LEAVE_WALLET_WORLD_LINE_VIEW_TYPE = "LeaveWalletWorldLine";
