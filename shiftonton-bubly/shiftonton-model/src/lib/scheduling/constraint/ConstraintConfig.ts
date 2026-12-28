import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { StaffPeriodShiftWish } from "../schedule/StaffPeriodShiftWish.js";
import type { WorkingStaffGroup } from "../../staff/WorkingStaffGroup.js";
import type { AttendanceKind } from "../../attendance/AttendanceKind.js";
import type { ShiftVocabulary } from "../../attendance/ShiftVocabulary.js";
import type { DayOffStyle } from "../../staff/DayOffStyle.js";

/**
 * allConstraints / build に渡す外のデータ。
 * 制約の生成に必要なものを1つにまとめ、渡し方を統一する。
 */
export type ConstraintSources = {
  /** 勤務帯名 → 勤務帯ID群（担当勤務帯名の解決に使う） */
  shiftIdsOf: (shiftName: string) => string[];
  /** 勤務帯ID → 勤務帯名 */
  shiftNameById: Map<string, string>;
  /** 勤務表の言葉（勤務帯と勤怠区分）。古い記録の読み替えと、メッセージの呼び名に使う */
  vocabulary?: ShiftVocabulary;
  /** スタッフごとの希望（希望チェックに使う。省略時は希望チェックしない） */
  wishByStaff?: Map<string, StaffPeriodShiftWish>;
  /** 勤務スタッフ群（可能勤務帯チェックに使う。省略時は可能勤務帯チェックしない） */
  staffGroup?: WorkingStaffGroup;
  /** スタッフID → 表示名（違反メッセージに名前を入れる制約が使う） */
  staffNameById?: ReadonlyMap<string, string>;
  /** 勤怠区分（行政版。月最低休日の集計に使う） */
  attendanceKinds?: readonly AttendanceKind[];
  /** スタッフごとの休みの形（休み配置制約に使う。省略時はチェックしない） */
  dayOffStyleOf?: (staffId: string) => DayOffStyle;
};

/**
 * ConstraintConfig — 制約のレシピ
 *
 * 1つの制約の「設定（state）」と「設定 → ScheduleConstraint への変換（build）」を
 * ペアで持つ。ConstraintSet はこの ConstraintConfig の Map を保持し、
 * allConstraints() で全 Config に build を頼むだけで済む。
 *
 * 新しい制約を足すときは:
 *   1. ScheduleConstraint（check ロジック）を作る
 *   2. ConstraintConfig（レシピ: state + build）を作る
 *   3. StoreFormat のテンプレートに足す
 * ConstraintSet.ts は触らない。
 */
export interface ConstraintConfig<S = unknown> {
  /** 制約の識別キー。保存形のキーにもなる */
  readonly key: string;
  /** この制約の設定 */
  readonly state: S;
  /** 設定から ScheduleConstraint を組み立てる */
  build(sources: ConstraintSources): ScheduleConstraint[];
  /** state を差し替えた新しい Config を返す（不変性） */
  withState(state: S): ConstraintConfig<S>;
  /** シリアライズ用: state を plain な値として返す */
  statePlain(): unknown;
}

/** ConstraintConfig の保存形（1エントリ） */
export type ConstraintConfigPlain = {
  readonly key: string;
  readonly state: unknown;
};

/**
 * key → ConstraintConfig の復元関数。
 * fromPlain で key から正しい Config クラスを復元するために使う。
 */
export type ConstraintConfigDeserializer = (
  key: string,
  state: unknown,
) => ConstraintConfig | undefined;
