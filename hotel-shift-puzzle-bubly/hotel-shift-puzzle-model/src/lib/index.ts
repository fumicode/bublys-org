/**
 * ドメイン層エクスポート
 */

// 店舗（勤務表の外のデータ：名前・形態・期の決め方。勤務表を作るときに読むだけ）
export * from './store/PeriodRule.js';
export * from './store/StoreFormat.js';
export * from './store/Store.js';

// Staff（スタッフ）
export * from './staff/Department.js';
export * from './staff/Staff.js';
export * from './staff/DayOffStyle.js';
export * from './staff/EmojiTag.js';
// 病院のチームと役割のプリセット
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
// 勤務時間（全体＋休憩／勤務の時間帯）
export * from './schedule/workHours/TimeRange.js';
export * from './schedule/workHours/WorkHours.js';
export * from './schedule/workHours/timeRangeLines.js';
// 期（勤務表の区切り。暦月の期・4週の期。起点日で見分け、月には換算しない）
export * from './schedule/SchedulePeriod.js';
export * from './schedule/WorkShift.js';
export * from './schedule/WorkShiftSet.js';
// 勤怠区分（勤務帯・休日・休暇を統一的に表す。category: work/dayOff/leave で分類）
export * from './schedule/AttendanceKind.js';
export * from './schedule/AttendanceKindSet.js';
// 勤怠区分ベースの休み集計（カテゴリ別寄与量の合算）
export * from './schedule/attendanceTally.js';
export * from './schedule/AttendanceSlot.js';
// 勤務表の年休 → おやすみ財布の使用
export * from './schedule/annualLeaveUse.js';
export * from './schedule/ShiftAssignment.js';
export * from './schedule/resolveShiftInput.js';
// セルのコピー・貼り付け（値のみ＝位置で / オブジェクトとして＝人と日で）
export * from './schedule/cellClipboard.js';
export * from './schedule/RequiredStaffing.js';
export * from './schedule/StaffPeriodShiftWish.js';
export * from './schedule/SchedulingTable.js';
export * from './schedule/PrecedingPeriodTail.js';
// 稼働日ごとの予約状況（宿泊人数・部屋数）。勤務表に紐づく姉妹集約。店ごとに付け替える想定。
export * from './schedule/DailyReservationInfo.js';
export * from './schedule/ConfirmedSchedule.js';
// 1つの手で制約違反がどう増減したか（候補集合・詰みの解消案で使う）
export * from './schedule/ConstraintDelta.js';

// 責任者の宣言的ルール（集合のうち最低 minCount 人が勤務帯Xに入る ＝ ORルール）
export * from './schedule/ShiftLeaderRule.js';
// 責任者ルールを違反を出す制約として扱うアダプタ（未充足日を日単位の違反に）
export * from './schedule/ShiftLeaderConstraint.js';
// 勤務間インターバルの宣言的ルール（「遅番の翌日は早番・中番に入れない」）とその制約アダプタ
export * from './schedule/ShiftIntervalRule.js';
export * from './schedule/ShiftIntervalConstraint.js';
// 制約レシピ（ConstraintConfig インターフェースと ConstraintSources）
export * from './schedule/ConstraintConfig.js';
// 制約セット（勤務表が満たすべき制約をひとまとめ。グローバルのテンプレートと勤務表ごとの独自セット）
export * from './schedule/ConstraintSet.js';
// 個別の制約レシピ（各 Config クラス）
export * from './schedule/configs/index.js';

// 勤務表の計算文脈（候補集合と自動シフトが共有する入力型）
export * from './schedule/ScheduleContext.js';
// 段階的な自動シフト（ステップ＝コマンド。共通型 AutoShiftStep に揃える）
export * from './schedule/autoShiftStep.js';
// そのセルにその値を置くと、勤務表の制約に新しい違反が出るか（自動シフトの置き場所の判定）
export * from './schedule/placementCheck.js';
export * from './schedule/fulfillWishesStep.js';
export * from './schedule/fillDemandStep.js';
export * from './schedule/fillDemandBalancedStep.js';
export * from './schedule/satisfyLeaderRulesStep.js';
export * from './schedule/resolveAmbiguousLeaderSlotsStep.js';
export * from './schedule/minDayOffStep.js';
export * from './schedule/dayOffReason.js';
export * from './schedule/restPressure.js';
export * from './schedule/autoShiftSteps.js';

// 希望キーのエンコード／デコード規約（"work:early", "day-off:annual-leave" 等）
export * from './schedule/wishKey.js';
// 勤務表の言葉（勤務帯と勤怠区分）と、その指し方の決まり（指すのは id）
export * from './schedule/ShiftVocabulary.js';

// 制約（シフト表が満たすべきルール）
export * from './schedule/ConstraintViolation.js';
export * from './schedule/ScheduleConstraint.js';
export * from './schedule/MaxConsecutiveWorkdaysConstraint.js';
export * from './schedule/MinMonthlyDayOffConstraint.js';
export * from './schedule/MaxDayOffPerDayConstraint.js';
export * from './schedule/RequiredStaffingConstraint.js';
export * from './schedule/AllowedShiftConstraint.js';
// 希望違反の制約（希望キー規約を使ってチェックする）
export * from './schedule/ShiftWishConstraint.js';
export * from './schedule/StaffAffinityConstraint.js';
export * from './schedule/AffinityRule.js';
// 休みの配置制約（分散型は連休が違反、連休型は孤立が違反）
export * from './schedule/DayOffPlacementConstraint.js';

// 候補集合（まだ決まっていないセルに入れられる値を、制約から絞り込んで持つ）
export * from './schedule/cellCandidates.js';
export * from './schedule/affectedCells.js';
export * from './schedule/ScheduleCandidates.js';
export * from './schedule/computeCandidates.js';
export * from './schedule/repairDeadCell.js';

// インポート/エクスポート（行政版シフトCSV/Excelの読み書き）
export * from './import-export/index.js';
