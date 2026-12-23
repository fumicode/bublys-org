/**
 * ドメイン層エクスポート
 */

// 店舗（勤務表の外のデータ：名前・形態・期の決め方。勤務表を作るときに読むだけ）
export * from './store/PeriodRule.js';
export * from './store/StoreFormat.js';
export * from './store/Store.js';

// Staff（スタッフ）
export * from './staff/Staff.js';
export * from './staff/EmojiTag.js';
// 病院固有のチーム・役割プリセット
export * from './staff/HospitalStaffPresets.js';
// スタッフプロファイル（絵文字タグ＋組み込みの表示を束ねる。#236）
export * from './staff/StaffProfile.js';
// 勤務スタッフ群（勤務表とスタッフの間の入れ物。名簿から来た人と臨時の人を区別する）
export * from './staff/WorkingStaffMember.js';
export * from './staff/WorkingStaffGroup.js';

// おやすみ財布（スタッフごとの年休・代休の付与と残高。日付と長さは toki-model）
export * from './leave/DayHourAmount.js';
export * from './leave/LeaveMovement.js';
export * from './leave/LeaveGrant.js';
export * from './leave/LeaveUsage.js';
export * from './leave/LeaveHolding.js';
export * from './leave/LeaveBalance.js';
export * from './leave/LeaveWallet.js';

// 月間スタッフ勤務表（シフト表）
export * from './schedule/WorkingDay.js';
// 期（勤務表の区切り。暦月の期・4週の期。起点日で見分け、月には換算しない）
export * from './schedule/SchedulePeriod.js';
export * from './schedule/WorkShift.js';
// 勤務区分（行政版の統一モデル。勤務帯も休暇も不在勤務もすべて DutyType で表す）
export * from './schedule/DutyType.js';
export * from './schedule/DutyTypeSet.js';
// 勤務時間の詳細（仮置き。ToBe 案の WorkHours）
export * from './schedule/workHours/TimeRange.js';
export * from './schedule/workHours/WorkHours.js';
export * from './schedule/workHours/timeRangeLines.js';
// 勤務区分ベースの休み集計（カテゴリ別寄与量の合算）
export * from './schedule/dutyTally.js';
export * from './schedule/annualLeaveUse.js';
// 夜勤時間の集計（72時間ルールの参考値）
export * from './schedule/nightShiftHours.js';
export * from './schedule/ShiftAssignment.js';
export * from './schedule/resolveShiftInput.js';
// セルのコピー・貼り付け（値のみ＝位置で / オブジェクトとして＝人と日で）
export * from './schedule/cellClipboard.js';
export * from './schedule/RequiredStaffing.js';
export * from './schedule/StaffMonthlyShiftWish.js';
export * from './schedule/MonthlyStaffSchedule.js';
export * from './schedule/PrecedingMonthTail.js';
// 稼働日ごとの予約状況（宿泊人数・部屋数）。勤務表に紐づく姉妹集約。店ごとに付け替える想定。
export * from './schedule/DailyReservationInfo.js';
export * from './schedule/ConfirmedSchedule.js';
// 1つの手で制約違反がどう増減したか（候補集合・詰みの解消案で使う）
export * from './schedule/ConstraintDelta.js';

// 責任者の宣言的ルール（集合のうち最低 minCount 人が勤務帯Xに入る ＝ ORルール）
export * from './schedule/ShiftLeaderRule.js';
// 責任者ルールを違反を出す制約として扱うアダプタ（未充足日を日単位の違反に）
export * from './schedule/ShiftLeaderConstraint.js';
// 勤務間インターバルの宣言的ルール（「深夜の翌日は準夜か休みのみ」）とその制約アダプタ
export * from './schedule/ShiftIntervalRule.js';
export * from './schedule/ShiftIntervalConstraint.js';
// 必須シーケンスの宣言的ルール（「準夜の翌日は深夜」）とその制約アダプタ
export * from './schedule/ShiftPairingRule.js';
export * from './schedule/ShiftPairingConstraint.js';
// 勤務帯構成ルール（「準夜帯にリーダーが1人以上」等、カテゴリ×タグの内訳制約）
export * from './schedule/ShiftCompositionRule.js';
// 勤務帯構成ルールを違反を出す制約として扱うアダプタ
export * from './schedule/ShiftCompositionConstraint.js';
// 制約セット（勤務表が満たすべき制約をひとまとめ。グローバルのテンプレートと勤務表ごとの独自セット）
export * from './schedule/ConstraintSet.js';

// 段階的な自動シフト（ステップ＝コマンド。共通型 AutoShiftStep に揃える）
export * from './schedule/autoShiftStep.js';
// そのセルにその値を置くと、勤務表の制約に新しい違反が出るか（自動シフトの置き場所の判定）
export * from './schedule/placementCheck.js';
export * from './schedule/fulfillWishesStep.js';
export * from './schedule/fillDemandStep.js';
export * from './schedule/fillDemandBalancedStep.js';
export * from './schedule/satisfyLeaderRulesStep.js';
export * from './schedule/satisfyCompositionRulesStep.js';
export * from './schedule/resolveAmbiguousLeaderSlotsStep.js';
export * from './schedule/restPressure.js';
export * from './schedule/autoShiftSteps.js';

// 制約（シフト表が満たすべきルール）
export * from './schedule/ConstraintViolation.js';
export * from './schedule/ScheduleConstraint.js';
export * from './schedule/MaxConsecutiveWorkdaysConstraint.js';
export * from './schedule/MinMonthlyDayOffConstraint.js';
export * from './schedule/MaxDayOffPerDayConstraint.js';
export * from './schedule/RequiredStaffingConstraint.js';
export * from './schedule/AllowedShiftConstraint.js';

// 候補集合（まだ決まっていないセルに入れられる値を、制約から絞り込んで持つ）
export * from './schedule/cellCandidates.js';
export * from './schedule/affectedCells.js';
export * from './schedule/ScheduleCandidates.js';
export * from './schedule/computeCandidates.js';
export * from './schedule/repairDeadCell.js';

// インポート/エクスポート（行政版シフトCSV/Excelの読み書き）
export * from './import-export/index.js';
