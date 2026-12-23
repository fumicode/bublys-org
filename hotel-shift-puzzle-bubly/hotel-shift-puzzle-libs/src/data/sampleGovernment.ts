/**
 * 行政版の例データ。
 *
 * **出所は、組み込みの Excel テンプレート（`governmentTemplateData.ts`）1つ。** 期（2026/10/25〜11/21 の
 * 4週）・スタッフ（イニシャル。正規12人＋会計年度7人）・希望・可能勤務帯・月間休暇日数を、
 * 画面の Excel 取り込みと同じ道（`importShiftFromExcel`）で読む。手で写した表は持たない。
 *
 * 勤務表そのものは空（全部未定）。希望が入っているので、自動シフトと候補をここから試せる。
 */
import {
  AttendanceKindSet,
  ConstraintSet,
  RequiredStaffing,
  SchedulingTable,
  Staff,
  WorkingStaffGroup,
  buildSymbolMappingFromAttendanceKindSet,
  createGovernmentAttendanceKindSet,
  constraintVocabularyOf,
  legendToShiftIds,
  type SchedulePeriod,
  type StaffPeriodShiftWish,
} from "@bublys-org/hotel-shift-puzzle-model";
import { GOVERNMENT_TEMPLATE_BASE64 } from "../feature/governmentTemplateData.js";
import { importShiftFromExcel } from "../feature/shiftExcelImport.js";

export const GOVERNMENT_SAMPLE_STORE_ID = "gov-store-1";
export const GOVERNMENT_SAMPLE_SCHEDULE_ID = "gov-sched-2026-10-25";

/** 平日に要る人数（テンプレートの「下限人数」は空欄なので、試すための仮の値） */
const WEEKDAY_REQUIRED = { "A勤務": 3, "B勤務": 3 } as const;

export type GovernmentSample = {
  period: SchedulePeriod;
  staffList: Staff[];
  schedule: SchedulingTable;
  attendanceKindSet: AttendanceKindSet;
  staffGroup: WorkingStaffGroup;
  constraintSet: ConstraintSet;
  wishes: StaffPeriodShiftWish[];
};

const staffIdAt = (index: number) => `gov-staff-${String(index + 1).padStart(2, "0")}`;

function bytesOf(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export function createGovernmentSample(): GovernmentSample {
  const id = GOVERNMENT_SAMPLE_SCHEDULE_ID;
  const fullSet = createGovernmentAttendanceKindSet(id);
  const mapping = buildSymbolMappingFromAttendanceKindSet(fullSet);
  // 同じイニシャルの人がいるので、名前ではなく行の並びで人を決める
  const { converted } = importShiftFromExcel(
    bytesOf(GOVERNMENT_TEMPLATE_BASE64),
    (_name, index) => staffIdAt(index),
    mapping,
  );
  const { period, staffResults, legendSections, holidayCount } = converted;
  if (!period) throw new Error("行政版テンプレートから期を読めませんでした");

  const staffList = staffResults.map((r, i) => new Staff({ id: staffIdAt(i), name: r.name }));

  // 凡例の1つ目が正規、2つ目が会計年度。番号（subNumber）を持つ人が会計年度
  const [regularShiftIds = [], fiscalShiftIds = []] = legendSections.map((section) =>
    legendToShiftIds(section, mapping, fullSet.workShiftSet()),
  );
  let staffGroup = WorkingStaffGroup.ofRoster(id, staffList.map((s) => s.id));
  staffResults.forEach((r, i) => {
    const isFiscal = r.subNumber !== undefined;
    staffGroup = staffGroup
      .setSubNumber(staffIdAt(i), r.subNumber)
      .setAllowedShifts(staffIdAt(i), isFiscal ? fiscalShiftIds : regularShiftIds);
  });

  // 凡例に無い勤務は、この課では使わない
  const used = new Set([...regularShiftIds, ...fiscalShiftIds]);
  const attendanceKindSet = AttendanceKindSet.of(
    id,
    fullSet.kinds.filter((k) => k.category !== "work" || used.has(k.id)),
  );

  // 全員が「祝」の日は、平日でも必要人数を置かない
  const holidayKeys = new Set(
    period.days()
      .filter((day) => staffResults.every((r) => r.wish?.wishesOn(day)["day-off:holiday"] !== undefined))
      .map((day) => day.key),
  );
  const weekdays = period.days().filter(
    (day) => day.weekday !== 0 && day.weekday !== 6 && !holidayKeys.has(day.key),
  );
  let requiredStaffing = RequiredStaffing.empty();
  for (const [shiftName, count] of Object.entries(WEEKDAY_REQUIRED)) {
    requiredStaffing = requiredStaffing.setRequiredForDays(weekdays, shiftName, count);
  }

  const schedule = SchedulingTable.create({
    id,
    storeId: GOVERNMENT_SAMPLE_STORE_ID,
    period,
    requiredStaffing,
  });

  const emptySet = ConstraintSet.empty(schedule.constraintSetId, constraintVocabularyOf("government"));
  const constraintSet = holidayCount === undefined ? emptySet : emptySet.withMinMonthlyDayOff(holidayCount);

  return {
    period,
    staffList,
    schedule,
    attendanceKindSet,
    staffGroup,
    constraintSet,
    wishes: staffResults.flatMap((r) => (r.wish && !r.wish.isEmpty ? [r.wish] : [])),
  };
}
