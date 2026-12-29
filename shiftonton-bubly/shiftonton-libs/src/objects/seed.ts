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
  createSampleDepartments,
  createSampleAttendanceKindSet,
  createSampleSchedules,
  createSampleShiftWishes,
  createSampleWorkingStaffGroupFor,
  createSampleConstraintSetFor,
  createEndgameSchedule,
  createMidMonthSchedule,
  ENDGAME_MAX_DAY_OFF_PER_DAY,
  ENDGAME_SCHEDULE_ID,
  ALLOWED_SHIFT_IDS_BY_STAFF,
  MID_MONTH_SCHEDULE_ID,
  createGovernmentSample,
  GOVERNMENT_SAMPLE_STORE_ID,
  GOVERNMENT_SAMPLE_SCHEDULE_ID,
  createHospitalSample,
  HOSPITAL_SAMPLE_STORE_ID,
  HOSPITAL_SAMPLE_SCHEDULE_ID,
} from "../data/index.js";
import {
  GOVERNMENT_FORMAT,
  HOSPITAL_FORMAT,
  HOTEL_FORMAT,
  PeriodRule,
  Store,
  type Format,
  type FormatId,
} from "@bublys-org/shiftonton-model";
import type { BundleItem } from "./commit.js";
import {
  STORE_TYPE,
  DEPARTMENT_TYPE,
  STAFF_TYPE,
  WORKING_STAFF_GROUP_TYPE,
  ATTENDANCE_KIND_SET_TYPE,
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  GLOBAL_CONSTRAINT_SET_ID,
  STAFF_SHIFT_WISH_TYPE,
} from "./shiftontonObjects.js";

/**
 * 例データ一式を「世界線へ書き込める形」で組み立てる。
 *
 * 中身:
 *   - スタッフ 9 人、グローバルの勤務帯セット・制約セット（テンプレート）、全員の希望（6〜9月）
 *   - 勤務表 4 つ
 *       空の勤務表（6月・7月） … 自動シフトを一から動かす用
 *       作成途中（8月）       … 候補集合・確定提案を見る用（実際に人が触る状態）
 *       終盤・詰みあり（9月）  … 埋められないセルがある状態
 *   - 勤務表ごとの勤務帯セット・勤務スタッフ群（＝誰が働くか＋可能勤務帯）・制約
 */
export function buildSampleItems(): BundleItem[] {
  const items: BundleItem[] = [];

  // 例データの勤務表が指す店舗（ホテル・暦月）。記録が無くても store-1 はホテル・暦月で
  // 読めるが、店舗の一覧に出して名前を付けておく
  items.push({
    type: STORE_TYPE,
    obj: new Store({
      id: "store-1",
      name: "サンプルホテル",
      format: HOTEL_FORMAT,
      periodRule: PeriodRule.calendarMonth(),
    }),
  });

  // 部署（スタッフが id で指す）
  for (const department of createSampleDepartments()) {
    items.push({ type: DEPARTMENT_TYPE, obj: department });
  }

  for (const staff of createSampleStaffList()) {
    items.push({ type: STAFF_TYPE, obj: staff });
  }

  // テンプレートの辞書（勤怠区分セット）。勤務表作成時にこれをコピーする。
  items.push({ type: ATTENDANCE_KIND_SET_TYPE, obj: createSampleAttendanceKindSet() });

  // グローバルの制約セット（テンプレート）。これも勤務表作成時にコピーされる。
  items.push({
    type: CONSTRAINT_SET_TYPE,
    obj: createSampleConstraintSetFor(GLOBAL_CONSTRAINT_SET_ID),
  });

  const scenarioParams = {
    staffIds: createSampleStaffList().map((s) => s.id),
    allowedShiftIds: ALLOWED_SHIFT_IDS_BY_STAFF,
    wishes: createSampleShiftWishes(),
    maxConsecutive: 5,
  };
  const sampleSchedules = [
    ...createSampleSchedules(),
    createMidMonthSchedule(scenarioParams),
    createEndgameSchedule(scenarioParams),
  ];

  for (const schedule of sampleSchedules) {
    items.push({ type: SCHEDULE_TYPE, obj: schedule });
    // 勤務表ごとの辞書（テンプレートのコピー。id=scheduleId）
    items.push({
      type: ATTENDANCE_KIND_SET_TYPE,
      obj: createSampleAttendanceKindSet().withId(schedule.id),
    });
    // その勤務表で働く人たち。例データではどの勤務表も名簿の全員（臨時は入れていない）。
    // 可能勤務帯もこの群が持つ（人によってばらける。早番・中番のみ／早番不可 など）
    items.push({
      type: WORKING_STAFF_GROUP_TYPE,
      obj: createSampleWorkingStaffGroupFor(
        schedule.workingStaffGroupId,
        scenarioParams.staffIds
      ),
    });
    // 制約セット（責任者ルール＋上限）。グローバルのコピー相当を勤務表ごとに投入。
    // 終盤シナリオだけは「その日に休める枠がもう残っていない」状況を作るため、
    // 1日の休み上限を需要から決まる人数ちょうどまで絞る。
    items.push({
      type: CONSTRAINT_SET_TYPE,
      obj: createSampleConstraintSetFor(
        schedule.constraintSetId,
        schedule.id === ENDGAME_SCHEDULE_ID
          ? { maxDayOffPerDay: ENDGAME_MAX_DAY_OFF_PER_DAY }
          : {}
      ),
    });
  }

  for (const wish of createSampleShiftWishes()) {
    items.push({ type: STAFF_SHIFT_WISH_TYPE, obj: wish });
  }

  return items;
}

/**
 * 行政版の例データ一式を「世界線へ書き込める形」で組み立てる。
 *
 * 中身: 課 1 つ、A・B のグループ、スタッフ 19 人、空の勤務表 1 つ（4週）とその辞書・勤務スタッフ群・制約。
 * グループと必要人数のほかは、組み込みの Excel テンプレートから読む（`sampleGovernment.ts`）。
 */
export function buildGovernmentSampleItems(): BundleItem[] {
  const sample = createGovernmentSample();
  return [
    {
      type: STORE_TYPE,
      obj: new Store({
        id: GOVERNMENT_SAMPLE_STORE_ID,
        name: "サンプル課",
        format: GOVERNMENT_FORMAT,
        periodRule: PeriodRule.fourWeek(sample.period.days()[0]),
      }),
    },
    ...sample.departments.map((obj) => ({ type: DEPARTMENT_TYPE, obj })),
    ...sample.staffList.map((obj) => ({ type: STAFF_TYPE, obj })),
    { type: SCHEDULE_TYPE, obj: sample.schedule },
    { type: ATTENDANCE_KIND_SET_TYPE, obj: sample.attendanceKindSet },
    { type: WORKING_STAFF_GROUP_TYPE, obj: sample.staffGroup },
    { type: CONSTRAINT_SET_TYPE, obj: sample.constraintSet },
    ...sample.wishes.map((obj) => ({ type: STAFF_SHIFT_WISH_TYPE, obj })),
  ];
}

/**
 * 病院版の例データ一式を「世界線へ書き込める形」で組み立てる。
 *
 * 中身: 病棟 1 つ、看護師 15 人、空の勤務表 1 つ（暦月）とその辞書・勤務スタッフ群・制約。
 * 制約には構成ルール（準夜帯・深夜帯）とペアリングルール（準夜→深夜）が入っている。
 */
export function buildHospitalSampleItems(): BundleItem[] {
  const sample = createHospitalSample();
  return [
    {
      type: STORE_TYPE,
      obj: new Store({
        id: HOSPITAL_SAMPLE_STORE_ID,
        name: "サンプル病棟",
        format: HOSPITAL_FORMAT,
        periodRule: PeriodRule.calendarMonth(),
      }),
    },
    ...sample.departments.map((obj) => ({ type: DEPARTMENT_TYPE, obj })),
    ...sample.staffList.map((obj) => ({ type: STAFF_TYPE, obj })),
    { type: SCHEDULE_TYPE, obj: sample.schedule },
    { type: ATTENDANCE_KIND_SET_TYPE, obj: sample.attendanceKindSet },
    { type: WORKING_STAFF_GROUP_TYPE, obj: sample.staffGroup },
    { type: CONSTRAINT_SET_TYPE, obj: sample.constraintSet },
  ];
}

/** 形態ごとの例データ：一式の組み立てと、開いた瞬間に見せる勤務表 */
type FormatSample = { build: () => BundleItem[]; scheduleId: string };
const SAMPLES: Partial<Record<FormatId, FormatSample>> = {
  [HOTEL_FORMAT.id]: { build: buildSampleItems, scheduleId: MID_MONTH_SCHEDULE_ID },
  [GOVERNMENT_FORMAT.id]: { build: buildGovernmentSampleItems, scheduleId: GOVERNMENT_SAMPLE_SCHEDULE_ID },
  [HOSPITAL_FORMAT.id]: { build: buildHospitalSampleItems, scheduleId: HOSPITAL_SAMPLE_SCHEDULE_ID },
};

/**
 * **例データはデプロイの既定の形態に合わせる。** 選べる形態は先頭が既定なので、
 * 並びの順に見て、例データを持つ最初の形態のものを使う。
 */
const sampleOf = (formats: readonly Format[]): FormatSample | undefined =>
  formats.map((f) => SAMPLES[f.id]).find((s) => s !== undefined);

/**
 * そのデプロイの例データ。例データを持つ形態が1つも無ければ undefined。
 * 起動時の自動投入（`useSampleWhenEmpty`）とファイルのバブルの「例データ読み込み」は、どちらもここを通る。
 */
export function sampleItemsFor(formats: readonly Format[]): BundleItem[] | undefined {
  return sampleOf(formats)?.build();
}

/** 例データのうち、開いた瞬間に見せる勤務表の id。例データが無ければ undefined（組み立てずに分かる） */
export function sampleScheduleIdFor(formats: readonly Format[]): string | undefined {
  return sampleOf(formats)?.scheduleId;
}
