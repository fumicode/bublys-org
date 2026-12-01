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
  WorkShift,
  MonthlyStaffSchedule,
  StaffMonthlyShiftWish,
  ConstraintSet,
  DutyTypeSet,
} from "@bublys-org/hospital-shiftonton-model";
import { ConstraintViolationView } from "../ui/ConstraintViolationView.js";
import { useObject, useObjects } from "../objects/repository.js";
import {
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  STAFF_SHIFT_WISH_TYPE,
  DUTY_TYPE_SET_TYPE,
} from "../objects/hospitalObjects.js";
import { scheduleConstraintsOf } from "./scheduleConstraints.js";
import { ScheduleWorld } from "./ScheduleWorld.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { useWorkingStaff } from "./workingStaff.js";

type Props = {
  scheduleId: string;
  /** グリッドの赤線から渡される ConstraintViolation.key */
  violationKey: string;
};

const ScheduleViolationViewBody: FC<Props> = ({ scheduleId, violationKey }) => {
  const schedule = useObject<MonthlyStaffSchedule>(SCHEDULE_TYPE, scheduleId);
  const { staffList, group: staffGroup } = useWorkingStaff(scheduleId);
  const allWishes = useObjects<StaffMonthlyShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const constraints = useObject<ConstraintSet>(
    CONSTRAINT_SET_TYPE,
    scheduleId
  );
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, scheduleId);
  const dutyTypes = useMemo(() => dutyTypeSet?.types, [dutyTypeSet]);
  const workShifts = useMemo(
    () => (dutyTypeSet?.presentTypes() ?? []).map((dt) => new WorkShift({
      id: dt.id, name: dt.name, startMinute: dt.startMinute ?? 0, shortName: dt.shortName,
    })),
    [dutyTypeSet],
  );

  // グリッドと同じ制約セット（連勤＋責任者＋シフト希望＋可能勤務帯）で再計算して、key で該当違反を引く。
  // 集約から解決するので、責任者の日単位違反も同じ key で復元できる。
  const violation = useMemo(() => {
    if (!schedule) return undefined;
    const wishByStaff = wishesOfPeriod(allWishes, schedule.period);
    return schedule
      .checkConstraints(
        scheduleConstraintsOf({ constraintSet: constraints, workShifts, wishByStaff, staffGroup, dutyTypes })
      )
      .find((v) => v.key === violationKey);
  }, [schedule, allWishes, workShifts, constraints, staffGroup, dutyTypes, violationKey]);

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
