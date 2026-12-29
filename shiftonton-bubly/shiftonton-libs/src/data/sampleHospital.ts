/**
 * 病院版の例データ。
 *
 * 一般的な急性期病棟（三交代ベース）を想定した15人の看護師と、
 * 構成ルール（準夜帯・深夜帯の人数構成）・ペアリングルール（準夜→深夜のセット勤務）を含む。
 *
 * ホテル版・行政版と同じ形式で、seed.ts から呼ばれて例データ一式を返す。
 */
import {
  AttendanceKindSet,
  CalendarMonthPeriod,
  ConstraintSet,
  Department,
  RequiredStaffing,
  SchedulingTable,
  ShiftCompositionConfig,
  ShiftCompositionRule,
  ShiftIntervalConfig,
  ShiftIntervalRule,
  ShiftLeaderRule,
  ShiftPairingConfig,
  ShiftPairingRule,
  Staff,
  WorkingStaffGroup,
  constraintVocabularyOf,
  createHospitalAttendanceKindSet,
  type SchedulePeriod,
} from "@bublys-org/shiftonton-model";

export const HOSPITAL_SAMPLE_STORE_ID = "hospital-store-1";
export const HOSPITAL_SAMPLE_SCHEDULE_ID = "hospital-sched-2027-01";

const DEPT = Department.create({ id: "hospital-ward-1", name: "3階東病棟" });

const staffIdAt = (index: number) => `hospital-staff-${String(index + 1).padStart(2, "0")}`;

/**
 * 看護師15人。ベテランから若手まで。
 *
 *  0-2:  リーダー可のベテラン（三交代すべて可）
 *  3-6:  中堅（三交代すべて可）
 *  7-10: 若手（三交代すべて可、リーダーは付かない）
 * 11-12: 育短・部分休業（日勤のみ）
 * 13-14: 新人（日勤＋早出のみ、夜勤なし）
 */
const STAFF_NAMES = [
  "佐藤 美咲", "鈴木 由紀", "高橋 恵子",    // ベテラン
  "田中 裕美", "渡辺 真理", "伊藤 香織", "山本 千秋", // 中堅
  "中村 あゆみ", "小林 彩", "加藤 麻衣", "吉田 さくら", // 若手
  "松本 優花", "井上 望",                    // 育短・部分休業
  "木村 葵", "林 ひかり",                    // 新人
];


// ── 構成ルール ──

/** 準夜帯の構成: 三交代1人以上・変則二交代1人以上・リーダーちょうど1人、合計3人以上 */
const P_NIGHT_COMPOSITION = new ShiftCompositionRule({
  key: "p-night-composition",
  label: "準夜帯構成",
  totalMin: 3,
  roles: [
    { role: "三交代", minCount: 1 },
    { role: "変則二交代", minCount: 1 },
    { role: "リーダー", minCount: 1, exact: true },
  ],
  placements: [
    { attendanceKindId: "p-night", roles: ["三交代"] },
    { attendanceKindId: "p-night-leader", roles: ["三交代", "リーダー"] },
    { attendanceKindId: "p-night-irregular", roles: ["変則二交代"] },
    { attendanceKindId: "p-night-irregular-leader", roles: ["変則二交代", "リーダー"] },
  ],
});

/** 深夜帯の構成: 三交代1人以上・変則二交代1人以上・リーダーちょうど1人、合計3人以上 */
const D_NIGHT_COMPOSITION = new ShiftCompositionRule({
  key: "d-night-composition",
  label: "深夜帯構成",
  totalMin: 3,
  roles: [
    { role: "三交代", minCount: 1 },
    { role: "変則二交代", minCount: 1 },
    { role: "リーダー", minCount: 1, exact: true },
  ],
  placements: [
    { attendanceKindId: "d-night", roles: ["三交代"] },
    { attendanceKindId: "d-night-leader", roles: ["三交代", "リーダー"] },
    { attendanceKindId: "d-night-irregular", roles: ["変則二交代"] },
    { attendanceKindId: "d-night-irregular-leader", roles: ["変則二交代", "リーダー"] },
  ],
});

// ── ペアリングルール ──

/** 準夜→深夜: 準夜に入ったら翌日は深夜（リーダー・変則もそれぞれ対応） */
const NIGHT_PAIRING = new ShiftPairingRule({
  key: "night-pairing",
  label: "準夜→深夜",
  pairs: [
    { from: "準夜", to: "深夜" },
    { from: "準夜リーダー", to: "深夜リーダー" },
    { from: "準夜変則3", to: "深夜変則3" },
    { from: "準夜変則3リーダー", to: "深夜変則3リーダー" },
  ],
});

// ── 勤務間インターバルルール ──

/**
 * 深夜明けの制限: 深夜（変則含む）の翌日は日勤系に入れない。
 * fromShiftNames に深夜系4勤務をまとめ、1ルールで表現する。
 */
const FORBIDDEN_AFTER_D_NIGHT = [
  "日勤", "リーダー", "代理", "早出", "早出半休", "早出半日", "中間勤務",
  "当直", "当直明", "AM", "PM", "部分休業1",
  "育短1", "育短2", "育短4", "育短5",
];
const D_NIGHT_INTERVAL_RULE = {
  key: "d-night",
  fromShiftNames: ["深夜", "深夜リーダー", "深夜変則3", "深夜変則3リーダー"],
  forbiddenNextShiftNames: FORBIDDEN_AFTER_D_NIGHT,
  minRestHours: 8,
};

// ── 責任者ルール ──

const LEADER_RULES = [
  new ShiftLeaderRule({
    key: "hospital-day-leader",
    label: "日勤リーダー",
    shiftId: "leader",
    leaderStaffIds: [0, 1, 2].map(staffIdAt),
    minCount: 1,
  }),
];

/** 平日の必要人数 */
const WEEKDAY_REQUIRED: Record<string, number> = {
  "日勤": 4,
  "リーダー": 1,
  "早出": 1,
  "準夜": 1,
  "準夜リーダー": 1,
  "準夜変則3": 1,
  "深夜": 1,
  "深夜リーダー": 1,
  "深夜変則3": 1,
};

/** 土日の必要人数（日勤が1人少ない） */
const WEEKEND_REQUIRED: Record<string, number> = {
  "日勤": 3,
  "リーダー": 1,
  "準夜": 1,
  "準夜リーダー": 1,
  "準夜変則3": 1,
  "深夜": 1,
  "深夜リーダー": 1,
  "深夜変則3": 1,
};

export type HospitalSample = {
  period: SchedulePeriod;
  departments: Department[];
  staffList: Staff[];
  schedule: SchedulingTable;
  attendanceKindSet: AttendanceKindSet;
  staffGroup: WorkingStaffGroup;
  constraintSet: ConstraintSet;
};

export function createHospitalSample(): HospitalSample {
  const id = HOSPITAL_SAMPLE_SCHEDULE_ID;
  const period = CalendarMonthPeriod.of(2027, 1);

  const staffList = STAFF_NAMES.map(
    (name, i) => new Staff({ id: staffIdAt(i), name, departmentId: DEPT.id }),
  );

  const attendanceKindSet = createHospitalAttendanceKindSet(id);

  // 勤務スタッフ群（可能勤務帯は絞らない — 原病院版と同じく全員どの勤務区分にも入れる）
  const staffGroup = WorkingStaffGroup.ofRoster(id, staffList.map((s) => s.id));

  // 必要人数
  let requiredStaffing = RequiredStaffing.empty();
  for (const day of period.days()) {
    const isWeekend = day.weekday === 0 || day.weekday === 6;
    const required = isWeekend ? WEEKEND_REQUIRED : WEEKDAY_REQUIRED;
    for (const [name, count] of Object.entries(required)) {
      requiredStaffing = requiredStaffing.setRequired(day, name, count);
    }
  }

  const schedule = SchedulingTable.create({
    id,
    storeId: HOSPITAL_SAMPLE_STORE_ID,
    period,
    requiredStaffing,
  });

  // 制約セット
  let constraintSet = ConstraintSet.empty(
    schedule.constraintSetId,
    constraintVocabularyOf("hospital"),
  );
  for (const rule of LEADER_RULES) {
    constraintSet = constraintSet.addRule(rule);
  }

  // 構成ルールを設定
  constraintSet = constraintSet.updateConfig<ShiftCompositionConfig>(
    ShiftCompositionConfig.KEY,
    (c) => c.withState({ rules: [P_NIGHT_COMPOSITION, D_NIGHT_COMPOSITION] }),
  );

  // ペアリングルールを設定
  constraintSet = constraintSet.updateConfig<ShiftPairingConfig>(
    ShiftPairingConfig.KEY,
    (c) => c.withState({ rules: [NIGHT_PAIRING] }),
  );

  // 勤務間インターバルルールを病院用に差し替え（深夜明け＝変則含む4種）
  constraintSet = constraintSet.updateConfig<ShiftIntervalConfig>(
    ShiftIntervalConfig.KEY,
    (c) => c.withState({ rules: [new ShiftIntervalRule(D_NIGHT_INTERVAL_RULE)] }),
  );

  return {
    period,
    departments: [DEPT],
    staffList,
    schedule,
    attendanceKindSet,
    staffGroup,
    constraintSet,
  };
}
