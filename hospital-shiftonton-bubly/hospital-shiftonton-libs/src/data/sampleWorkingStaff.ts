import {
  WorkingStaffGroup,
  WorkingStaffMember,
} from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルの可能勤務帯（スタッフが入れる勤務帯）。人によってばらけさせる。
 * 勤務帯ID: 早番 early / 中番 middle / 遅番 late。
 *
 * 能力（入れる帯）は人の属性なので、どの月の勤務表でも同じ割り当てを使う。
 *   - 佐藤・鈴木 : 全帯OK（鈴木は遅番に積極的＝希望にも遅番を入れている）
 *   - 高橋・伊藤 : 早番・中番のみ（遅番＝夜は入れない）
 *   - 田中       : 中番・遅番のみ（朝が苦手で早番に入れない）
 *   - 土屋・中村 : 夜番責任者（夜責）。遅番に入れる（中村は全帯OK）
 *   - 山本・小林 : 早番責任者（早責）。早番に入れる（早番を担えるよう早番可）
 */
export const ALLOWED_SHIFT_IDS_BY_STAFF: Record<string, string[]> = {
  "staff-tsuchiya": ["middle", "late"], // 夜責: 中番・遅番（夜＝遅番を担う）
  "staff-1": ["early", "middle", "late"],
  "staff-2": ["early", "middle", "late"],
  "staff-3": ["early", "middle"],
  "staff-4": ["early", "middle", "late"], // 予責（予約責任者）なので早番にも入れる
  "staff-5": ["early", "middle"],
  "staff-6": ["early", "middle", "late"], // 夜責: 全帯OK（フロント）
  "staff-7": ["early", "middle"], // 早責: 早番・中番（会計）
  "staff-8": ["early", "middle"], // 早責: 早番・中番（早番を担えるよう早番可）
};

/**
 * サンプルの勤務スタッフ群。名簿の全員が働き、可能勤務帯は人ごとにばらける。
 * 臨時スタッフは入れない（アプリ上で足して試す用に空けておく）。
 */
export function createSampleWorkingStaffGroupFor(
  staffGroupId: string,
  staffIds: readonly string[]
): WorkingStaffGroup {
  return new WorkingStaffGroup({
    id: staffGroupId,
    members: staffIds.map(
      (staffId) =>
        new WorkingStaffMember({
          staffId,
          allowedShiftIds: ALLOWED_SHIFT_IDS_BY_STAFF[staffId]
            ? [...ALLOWED_SHIFT_IDS_BY_STAFF[staffId]]
            : undefined,
        })
    ),
  });
}
