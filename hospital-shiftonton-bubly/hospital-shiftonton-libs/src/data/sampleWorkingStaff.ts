import {
  WorkingStaffGroup,
  WorkingStaffMember,
} from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルの勤務スタッフ群（病院版）。
 *
 * 可能勤務帯（allowedShiftIds）は絞らない（病院版では DutyType ベースで、
 * 可能な勤務区分の制限は今後の Phase で扱う）。
 */
export function createSampleWorkingStaffGroupFor(
  staffGroupId: string,
  staffIds: readonly string[]
): WorkingStaffGroup {
  return new WorkingStaffGroup({
    id: staffGroupId,
    members: staffIds.map(
      (staffId) => new WorkingStaffMember({ staffId })
    ),
  });
}
