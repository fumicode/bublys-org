/**
 * buildScheduleConstraints の後方互換実装。
 * candidateRequest（worker 用 plain 経路）と ExtractedSchedule がまだ使っている。
 * ConstraintSet.allConstraints への移行が済んだら削除する。
 * @deprecated
 */
import {
  AllowedShiftConstraint,
  ShiftWishConstraint,
  type ScheduleConstraint,
  type StaffMonthlyShiftWish,
  type WorkingStaffGroup,
} from "@bublys-org/hotel-shift-puzzle-model";

export type BuildScheduleConstraintsArgs = {
  modelConstraints?: ScheduleConstraint[];
  wish?: {
    wishByStaff: Map<string, StaffMonthlyShiftWish>;
    shiftNameById: Map<string, string>;
  };
  allowedShift?: {
    staffGroup: WorkingStaffGroup;
    shiftNameById: Map<string, string>;
  };
};

export const buildScheduleConstraints = (
  args: BuildScheduleConstraintsArgs = {}
): ScheduleConstraint[] => {
  const constraints: ScheduleConstraint[] = [...(args.modelConstraints ?? [])];
  if (args.wish) constraints.push(new ShiftWishConstraint(args.wish));
  if (args.allowedShift) {
    constraints.push(
      new AllowedShiftConstraint(args.allowedShift.staffGroup, args.allowedShift.shiftNameById)
    );
  }
  return constraints;
};
