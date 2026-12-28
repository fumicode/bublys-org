/**
 * ドメイン層エクスポート
 */

// ── 組織（境界づけられたコンテキスト） ──────────────────────
// 組織（ルート集約。業界＝形態と 1:1。店舗を束ねる）
export * from './organization/Organization.js';
// 形態（ホテル・行政・…。コードで定義。言葉を決める）
export * from './organization/Format.js';
// 店舗（名前・期の決め方を持つ。勤務表を作るときに読むだけ）
export * from './organization/Store.js';
// 期のルール（店舗が直接持つ値オブジェクト）
export * from './organization/PeriodRule.js';

// ── 期（共有カーネル。将来 toki-model に統一の可能性） ──────
// 期（勤務表の区切り。暦月の期・4週の期。起点日で見分け、月には換算しない）
export * from './period/SchedulePeriod.js';
export * from './period/WorkingDay.js';

// ── 勤怠（境界づけられたコンテキスト） ──────────────────────
// 勤怠区分（勤務帯・休日・休暇を統一的に表す。category: work/dayOff/leave で分類）
export * from './attendance/AttendanceKind.js';
export * from './attendance/AttendanceKindSet.js';
// 勤怠区分ベースの休み集計（カテゴリ別寄与量の合算）
export * from './attendance/attendanceTally.js';
// 休み理由（自動配置で使用）
export * from './attendance/dayOffReason.js';
// ⚠ 廃止予定: WorkShift / WorkShiftSet（AttendanceKind 系に統一）
export * from './attendance/WorkShift.js';
export * from './attendance/WorkShiftSet.js';

// ── スタッフ（境界づけられたコンテキスト） ──────────────────
export * from './staff/Staff.js';
export * from './staff/DayOffStyle.js';
export * from './staff/EmojiTag.js';
// スタッフプロファイル（絵文字タグ＋組み込みの表示を束ねる）
export * from './staff/StaffProfile.js';
// 勤務スタッフ群（勤務表とスタッフの間の入れ物。名簿から来た人と臨時の人を区別する）
export * from './staff/WorkingStaffMember.js';
export * from './staff/WorkingStaffGroup.js';

// ── スケジューリング（境界づけられたコンテキスト） ──────────

// ─ schedule: 勤務表の中核集約群 ─
export * from './scheduling/schedule/ShiftAssignment.js';
export * from './scheduling/schedule/resolveShiftInput.js';
// セルのコピー・貼り付け（値のみ＝位置で / オブジェクトとして＝人と日で）
export * from './scheduling/schedule/cellClipboard.js';
export * from './scheduling/schedule/RequiredStaffing.js';
export * from './scheduling/schedule/StaffPeriodShiftWish.js';
export * from './scheduling/schedule/SchedulingTable.js';
export * from './scheduling/schedule/PrecedingPeriodTail.js';
// 稼働日ごとの予約状況（宿泊人数・部屋数）。勤務表に紐づく姉妹集約
export * from './scheduling/schedule/DailyReservationInfo.js';
export * from './scheduling/schedule/ConfirmedSchedule.js';
// 希望キーのエンコード／デコード規約（"work:早番", "day-off:年" 等）
export * from './scheduling/schedule/wishKey.js';
// 候補集合（まだ決まっていないセルに入れられる値を、制約から絞り込んで持つ）
export * from './scheduling/schedule/cellCandidates.js';
export * from './scheduling/schedule/affectedCells.js';
export * from './scheduling/schedule/ScheduleCandidates.js';
export * from './scheduling/schedule/computeCandidates.js';

// ─ constraint: 制約サブドメイン ─
// 1つの手で制約違反がどう増減したか（候補集合・詰みの解消案で使う）
export * from './scheduling/constraint/ConstraintDelta.js';
// 制約（シフト表が満たすべきルール）
export * from './scheduling/constraint/ConstraintViolation.js';
export * from './scheduling/constraint/ScheduleConstraint.js';
export * from './scheduling/constraint/MaxConsecutiveWorkdaysConstraint.js';
export * from './scheduling/constraint/MinMonthlyDayOffConstraint.js';
export * from './scheduling/constraint/MaxDayOffPerDayConstraint.js';
export * from './scheduling/constraint/RequiredStaffingConstraint.js';
export * from './scheduling/constraint/AllowedShiftConstraint.js';
// 希望違反の制約（希望キー規約を使ってチェックする）
export * from './scheduling/constraint/ShiftWishConstraint.js';
export * from './scheduling/constraint/StaffAffinityConstraint.js';
export * from './scheduling/constraint/AffinityRule.js';
// 責任者の宣言的ルール（集合のうち最低 minCount 人が勤務帯Xに入る ＝ ORルール）
export * from './scheduling/constraint/ShiftLeaderRule.js';
// 責任者ルールを違反を出す制約として扱うアダプタ（未充足日を日単位の違反に）
export * from './scheduling/constraint/ShiftLeaderConstraint.js';
// 勤務間インターバルの宣言的ルール（「遅番の翌日は早番・中番に入れない」）とその制約アダプタ
export * from './scheduling/constraint/ShiftIntervalRule.js';
export * from './scheduling/constraint/ShiftIntervalConstraint.js';
// 制約レシピ（ConstraintConfig インターフェースと ConstraintSources）
export * from './scheduling/constraint/ConstraintConfig.js';
// 制約セット（勤務表が満たすべき制約をひとまとめ。グローバルのテンプレートと勤務表ごとの独自セット）
export * from './scheduling/constraint/ConstraintSet.js';
// 個別の制約レシピ（各 Config クラス）
export * from './scheduling/constraint/configs/index.js';
// 配置チェック（そのセルにその値を置くと制約に新しい違反が出るか）
export * from './scheduling/constraint/placementCheck.js';
// 休息圧力
export * from './scheduling/constraint/restPressure.js';

// ─ auto-shift: 自動配置サブドメイン ─
// 勤務表の計算文脈（候補集合と自動シフトが共有する入力型）
export * from './scheduling/auto-shift/ScheduleContext.js';
// 段階的な自動シフト（ステップ＝コマンド。共通型 AutoShiftStep に揃える）
export * from './scheduling/auto-shift/autoShiftStep.js';
export * from './scheduling/auto-shift/fulfillWishesStep.js';
export * from './scheduling/auto-shift/fillDemandStep.js';
export * from './scheduling/auto-shift/fillDemandBalancedStep.js';
export * from './scheduling/auto-shift/satisfyLeaderRulesStep.js';
export * from './scheduling/auto-shift/resolveAmbiguousLeaderSlotsStep.js';
export * from './scheduling/auto-shift/minDayOffStep.js';
export * from './scheduling/auto-shift/autoShiftSteps.js';
// 詰みセルの修復
export * from './scheduling/auto-shift/repairDeadCell.js';

// ── インポート/エクスポート（将来アプリケーション層へ移動） ──
export * from './import-export/index.js';
