/**
 * 行政版の例データ。
 *
 * **出所は、組み込みの Excel テンプレート（`governmentTemplateData.ts`）1つ。** 期（2026/10/25〜11/21 の
 * 4週）・スタッフ（架空の名前。正規11人＋会計年度8人）・可能勤務帯・月間休暇日数を、
 * 画面の Excel 取り込みと同じ道（`importShiftFromExcel`）で読む。手で写した表は持たない。
 *
 * テンプレートはまっさらなので、勤務表は空（全部未定）から始まる。テンプレートに無いものは
 * ここで足す：平日の必要人数、A・B のグループ（部署）、グループごとのリーダー、相性、
 * スタッフの希望（`sampleGovernmentWishes.ts`）。
 */
import {
  AffinityRule,
  AttendanceKindSet,
  ConstraintSet,
  Department,
  RequiredStaffing,
  SchedulingTable,
  ShiftLeaderRule,
  Staff,
  WorkingStaffGroup,
  createGovernmentAttendanceKindSet,
  constraintVocabularyOf,
  type SchedulePeriod,
  type StaffPeriodShiftWish,
} from "@bublys-org/shiftonton-model";
import {
  buildSymbolMappingFromAttendanceKindSet,
  legendToShiftIds,
  GOVERNMENT_TEMPLATE_BASE64,
} from "../application/import-export/index.js";
import { isNationalHoliday } from "../feature/rokuyoNote.js";
import { importShiftFromExcel } from "../application/import-export/index.js";
import { createGovernmentSampleWishes } from "./sampleGovernmentWishes.js";

export const GOVERNMENT_SAMPLE_STORE_ID = "gov-store-1";
export const GOVERNMENT_SAMPLE_SCHEDULE_ID = "gov-sched-2026-10-25";

/** 平日に要る人数（テンプレートの「下限人数」は空欄なので、試すための仮の値） */
const WEEKDAY_REQUIRED = { "A勤務": 3, "B勤務": 3 } as const;

/** 名簿の前半が A、後半が B（奇数なら A が 1 人多い） */
const GROUP_A = Department.create({ id: "gov-group-a", name: "Aグループ" });
const GROUP_B = Department.create({ id: "gov-group-b", name: "Bグループ" });

const staffIdAt = (index: number) => `gov-staff-${String(index + 1).padStart(2, "0")}`;

/**
 * グループごとのリーダー。人の要る日には、そのうち 2 人が必ず入る。
 * ルールは勤務帯を1つ指すので、各グループの主な勤務（A は A勤務、会計年度の多い B は ①勤務）に置く。
 */
const LEADER_RULES = [
  new ShiftLeaderRule({
    key: "gov-leader-a",
    label: "Aリーダー",
    shiftId: "shift-A",
    leaderStaffIds: [0, 1, 2, 3].map(staffIdAt),
    minCount: 2,
    dayTypeFilter: "staffed",
  }),
  new ShiftLeaderRule({
    key: "gov-leader-b",
    label: "Bリーダー",
    shiftId: "shift-①",
    leaderStaffIds: [11, 12, 13, 14].map(staffIdAt),
    minCount: 2,
    dayTypeFilter: "staffed",
  }),
];

/** 相性：同じ日の同じ勤務に入れない 2 人（A から 1 組、B から 1 組） */
const AFFINITY_RULES = [
  new AffinityRule({ staffIdA: staffIdAt(4), staffIdB: staffIdAt(5), reason: "性格の不一致" }),
  new AffinityRule({ staffIdA: staffIdAt(15), staffIdB: staffIdAt(16), reason: "仕事の進め方が合わない" }),
];

export type GovernmentSample = {
  period: SchedulePeriod;
  departments: Department[];
  staffList: Staff[];
  schedule: SchedulingTable;
  attendanceKindSet: AttendanceKindSet;
  staffGroup: WorkingStaffGroup;
  constraintSet: ConstraintSet;
  wishes: StaffPeriodShiftWish[];
};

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
  // 同じ名前の人がいてもよいように、名前ではなく行の並びで人を決める
  const { converted } = importShiftFromExcel(
    bytesOf(GOVERNMENT_TEMPLATE_BASE64),
    (_name, index) => staffIdAt(index),
    mapping,
  );
  const { period, staffResults, legendSections, holidayCount } = converted;
  if (!period) throw new Error("行政版テンプレートから期を読めませんでした");

  const half = Math.ceil(staffResults.length / 2);
  const staffList = staffResults.map(
    (r, i) => new Staff({ id: staffIdAt(i), name: r.name, departmentId: (i < half ? GROUP_A : GROUP_B).id }),
  );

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

  // 祝日は、平日でも必要人数を置かない
  const weekdays = period.days().filter(
    (day) => day.weekday !== 0 && day.weekday !== 6 && !isNationalHoliday(day),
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
  let constraintSet = holidayCount === undefined ? emptySet : emptySet.withMinMonthlyDayOff(holidayCount);
  for (const rule of LEADER_RULES) constraintSet = constraintSet.addRule(rule);
  for (const rule of AFFINITY_RULES) constraintSet = constraintSet.addAffinityRule(rule);

  return {
    period,
    departments: [GROUP_A, GROUP_B],
    staffList,
    schedule,
    attendanceKindSet,
    staffGroup,
    constraintSet,
    wishes: createGovernmentSampleWishes(period, staffIdAt),
  };
}
