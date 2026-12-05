'use client';

/**
 * ScheduleViolationView — 制約違反バブルの中身
 *
 * グリッドの赤線から渡された違反 key を元に、勤務表を制約で再チェックして該当する
 * 違反を引き当てて表示する。違反は永続化しないので、常に最新の勤務表から計算する。
 * （勤務表が変わって違反が解消されていれば、その旨を表示する）
 */
import { FC, useMemo } from "react";
import {
  WorkShiftSet,
  SchedulingTable,
  StaffPeriodShiftWish,
  ConstraintSet,
  DutyTypeSet,
} from "@bublys-org/hotel-shift-puzzle-model";
import { ConstraintViolationView } from "../ui/ConstraintViolationView.js";
import { useObject, useObjects } from "../objects/repository.js";
import {
  WORKSHIFT_SET_TYPE,
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  STAFF_SHIFT_WISH_TYPE,
  DUTY_TYPE_SET_TYPE,
} from "../objects/hotelObjects.js";
import { scheduleConstraintsOf } from "./scheduleConstraints.js";
import { ScheduleWorld } from "./ScheduleWorld.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { useWorkingStaff } from "./workingStaff.js";
import { useGlobalStaffById } from "./staffProfile.js";

type Props = {
  scheduleId: string;
  /** グリッドの赤線から渡される ConstraintViolation.key */
  violationKey: string;
};

const ScheduleViolationViewBody: FC<Props> = ({ scheduleId, violationKey }) => {
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);
  const { staffList, group: staffGroup } = useWorkingStaff(scheduleId);
  const workShiftSet = useObject<WorkShiftSet>(WORKSHIFT_SET_TYPE, scheduleId);
  const workShifts = useMemo(() => workShiftSet?.shifts ?? [], [workShiftSet]);
  const allWishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const constraints = useObject<ConstraintSet>(
    CONSTRAINT_SET_TYPE,
    scheduleId
  );
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, scheduleId);
  const dutyTypes = useMemo(() => dutyTypeSet?.types, [dutyTypeSet]);

  const globalStaffById = useGlobalStaffById();
  const staffNameById = useMemo(
    () => new Map(staffList.map((s) => [s.id, s.name])),
    [staffList]
  );

  // グリッドと同じ制約セット（連勤＋責任者＋シフト希望＋可能勤務帯＋相性）で再計算して、key で該当違反を引く。
  // 集約から解決するので、責任者の日単位違反も同じ key で復元できる。
  const violation = useMemo(() => {
    if (!schedule) return undefined;
    const wishByStaff = wishesOfPeriod(allWishes, schedule.period);
    return schedule
      .checkConstraints(
        scheduleConstraintsOf({ constraintSet: constraints, workShifts, wishByStaff, staffGroup, dutyTypes, globalStaffById, staffNameById })
      )
      .find((v) => v.key === violationKey);
  }, [schedule, allWishes, workShifts, constraints, staffGroup, dutyTypes, globalStaffById, staffNameById, violationKey]);

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>勤務表を読み込み中…</div>;
  }

  if (!violation) {
    return (
      <div style={{ padding: 16, color: "#2e7d32" }}>
        この違反は解消されました。
      </div>
    );
  }

  const staffName = staffList.find((s) => s.id === violation.staffId)?.name;

  return <ConstraintViolationView violation={violation} staffName={staffName} />;
};

/**
 * この勤務表の世界に入ってから中身を描く。
 * 中の useObjects / useObject は、型の membership に従ってこの世界かグローバルかを選ぶ。
 */
export const ScheduleViolationView: FC<Props> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <ScheduleViolationViewBody {...props} />
  </ScheduleWorld>
);
