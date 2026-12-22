/**
 * 行政版の例データ。
 *
 * 12/20〜2027/1/16 の4週期、スタッフ19人（正規11人＋会計年度8人）、
 * 勤務帯は行政の勤怠区分と同様。希望は含まない（Excelから読み込む前提）。
 */
import {
  Staff,
  SchedulingTable,
  RequiredStaffing,
  WorkingDay,
  FourWeekPeriod,
  WorkShiftSet,
  AttendanceKindSet,
  ConstraintSet,
  WorkingStaffGroup,
  createGovernmentWorkShiftSet,
  createGovernmentAttendanceKindSet,
  type ConstraintConfigDeserializer,
} from "@bublys-org/hotel-shift-puzzle-model";

const GOV_STORE_ID = "gov-store-1";
const GOV_SCHEDULE_ID = "gov-sched-2026-12-20";

const REGULAR_STAFF = [
  { id: "gov-staff-01", name: "山田 太郎" },
  { id: "gov-staff-02", name: "佐藤 次郎" },
  { id: "gov-staff-03", name: "鈴木 三郎" },
  { id: "gov-staff-04", name: "田中 四郎" },
  { id: "gov-staff-05", name: "高橋 五郎" },
  { id: "gov-staff-06", name: "伊藤 六郎" },
  { id: "gov-staff-07", name: "渡辺 七郎" },
  { id: "gov-staff-08", name: "中村 八郎" },
  { id: "gov-staff-09", name: "小林 九郎" },
  { id: "gov-staff-10", name: "加藤 十郎" },
  { id: "gov-staff-11", name: "吉田 十一" },
] as const;

const FISCAL_STAFF = [
  { id: "gov-staff-12", name: "松本 花子" },
  { id: "gov-staff-13", name: "井上 美咲" },
  { id: "gov-staff-14", name: "木村 優子" },
  { id: "gov-staff-15", name: "林 和子" },
  { id: "gov-staff-16", name: "清水 恵子" },
  { id: "gov-staff-17", name: "山口 幸子" },
  { id: "gov-staff-18", name: "森 由美" },
  { id: "gov-staff-19", name: "池田 明美" },
] as const;

export function createGovernmentSampleStaffList(): Staff[] {
  return [
    ...REGULAR_STAFF.map((s) => new Staff({ id: s.id, name: s.name })),
    ...FISCAL_STAFF.map((s) => new Staff({ id: s.id, name: s.name })),
  ];
}

export function createGovernmentSampleSchedule(): SchedulingTable {
  const period = new FourWeekPeriod({
    start: WorkingDay.of(2026, 12, 20),
  });

  const days = period.days();
  let requiredStaffing = RequiredStaffing.empty();
  for (const day of days) {
    const isWeekend = day.weekday === 0 || day.weekday === 6;
    if (!isWeekend) {
      requiredStaffing = requiredStaffing
        .setRequired(day, "A勤務", 3)
        .setRequired(day, "B勤務", 3)
        .setRequired(day, "E勤務", 2);
    }
  }

  return SchedulingTable.create({
    id: GOV_SCHEDULE_ID,
    storeId: GOV_STORE_ID,
    period,
    requiredStaffing,
  });
}

export function createGovernmentSampleWorkShiftSet(): WorkShiftSet {
  return createGovernmentWorkShiftSet(GOV_SCHEDULE_ID);
}

export function createGovernmentSampleAttendanceKindSet(): AttendanceKindSet {
  return createGovernmentAttendanceKindSet(GOV_SCHEDULE_ID);
}

export function createGovernmentSampleConstraintSet(
  deserializer?: ConstraintConfigDeserializer,
): ConstraintSet {
  return ConstraintSet.empty(GOV_SCHEDULE_ID, deserializer);
}

export function createGovernmentSampleWorkingStaffGroup(): WorkingStaffGroup {
  const staffIds = createGovernmentSampleStaffList().map((s) => s.id);
  const group = WorkingStaffGroup.ofRoster(GOV_SCHEDULE_ID, staffIds);

  let updated = group;
  for (const fiscal of FISCAL_STAFF) {
    updated = updated.setSubNumber(fiscal.id, FISCAL_STAFF.indexOf(fiscal) + 1);
  }

  return updated;
}

export const GOV_STORE_ID_EXPORT = GOV_STORE_ID;
export const GOV_SCHEDULE_ID_EXPORT = GOV_SCHEDULE_ID;
