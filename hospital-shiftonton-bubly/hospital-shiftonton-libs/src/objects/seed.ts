/**
 * 例データ（デバッグ用のデータパターン）の組み立て。
 *
 * 以前はバブルのマウント時に自動投入していたが、今は投入しない。
 * ファイルバブルの「例データ読み込み」から明示的に呼ばれるだけ。
 *
 * 自動投入をやめたことで「まだ無いものだけ足す」という差分ロジックも要らなくなった。
 * あれは毎回のマウントで走っても壊れないようにするためのもので、ボタン 1 回の操作なら
 * 「この一式をそのまま入れる」で足りる（呼び出し側が先に世界を空にする）。
 *
 * ここは組み立てるだけで、どこにどう書き込むかは知らない（React も store も触らない）。
 */
import {
  createSampleStaffList,
  createSampleSchedules,
  createSampleWorkingStaffGroupFor,
  createGlobalConstraintSet,
  createScheduleConstraintSet,
  createSampleWishes,
} from "../data/index.js";
import {
  HOSPITAL_FORMAT,
  PeriodRule,
  Store,
  createHospitalDutyTypeSet,
  type StoreFormat,
} from "@bublys-org/hospital-shiftonton-model";
import type { BundleItem } from "./commit.js";
import {
  STORE_TYPE,
  STAFF_TYPE,
  WORKING_STAFF_GROUP_TYPE,
  DUTY_TYPE_SET_TYPE,
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  GLOBAL_CONSTRAINT_SET_ID,
  globalDutyTypeSetId,
  STAFF_SHIFT_WISH_TYPE,
} from "./hospitalObjects.js";

/**
 * 例データ一式を「世界線へ書き込める形」で組み立てる。
 *
 * 中身:
 *   - スタッフ 5 人、グローバルの勤務区分セット・制約セット（テンプレート）
 *   - 勤務表 1 つ（2026年7月・空）
 *   - 勤務表ごとの勤務区分セット・勤務スタッフ群・制約
 */
export function buildSampleItems(): BundleItem[] {
  const items: BundleItem[] = [];

  // 店舗（病棟）
  items.push({
    type: STORE_TYPE,
    obj: new Store({
      id: "store-1",
      name: "サンプル病棟",
      format: HOSPITAL_FORMAT,
      periodRule: PeriodRule.calendarMonth(),
    }),
  });

  // スタッフ
  const staffList = createSampleStaffList();
  for (const staff of staffList) {
    items.push({ type: STAFF_TYPE, obj: staff });
  }

  // グローバルの勤務区分セット（テンプレート）
  items.push({
    type: DUTY_TYPE_SET_TYPE,
    obj: createHospitalDutyTypeSet(globalDutyTypeSetId("hospital")),
  });

  // グローバルの制約セット（テンプレート）。リーダールールの定義だけ持つ（候補者は勤務表ごと）。
  items.push({
    type: CONSTRAINT_SET_TYPE,
    obj: createGlobalConstraintSet(GLOBAL_CONSTRAINT_SET_ID),
  });

  const staffIds = staffList.map((s) => s.id);
  const sampleSchedules = createSampleSchedules();

  for (const schedule of sampleSchedules) {
    items.push({ type: SCHEDULE_TYPE, obj: schedule });
    // 勤務表ごとの勤務区分セット（グローバルのコピー。id=scheduleId）
    items.push({
      type: DUTY_TYPE_SET_TYPE,
      obj: createHospitalDutyTypeSet(schedule.id),
    });
    // その勤務表で働く人たち
    items.push({
      type: WORKING_STAFF_GROUP_TYPE,
      obj: createSampleWorkingStaffGroupFor(
        schedule.workingStaffGroupId,
        staffIds
      ),
    });
    // 制約セット（リーダールールの候補者をスタッフ一覧から解決）
    items.push({
      type: CONSTRAINT_SET_TYPE,
      obj: createScheduleConstraintSet(schedule.constraintSetId, staffList),
    });
  }

  // スタッフのシフト希望（external なのでグローバルに置く）
  for (const wish of createSampleWishes()) {
    items.push({ type: STAFF_SHIFT_WISH_TYPE, obj: wish });
  }

  return items;
}

/**
 * そのデプロイで選べる形態の例データ。例データを持つ形態が1つも無ければ undefined。
 */
export function sampleItemsFor(formats: readonly StoreFormat[]): BundleItem[] | undefined {
  return hasSampleFor(formats) ? buildSampleItems() : undefined;
}

/** そのデプロイの形態に例データがあるか（例データを組み立てずに分かる） */
export function hasSampleFor(formats: readonly StoreFormat[]): boolean {
  return formats.some((f) => f.id === HOSPITAL_FORMAT.id);
}
