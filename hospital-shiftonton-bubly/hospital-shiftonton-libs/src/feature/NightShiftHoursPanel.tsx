'use client';

import { FC, useMemo, useCallback } from "react";
import {
  MonthlyStaffSchedule,
  DutyTypeSet,
  Staff,
  WorkingStaffGroup,
  computeNightShiftHours,
  HOSPITAL_TALLY,
} from "@bublys-org/hospital-shiftonton-model";
import { NightShiftHoursView } from "../ui/NightShiftHoursView.js";
import { useObject, useObjects } from "../objects/repository.js";
import {
  SCHEDULE_TYPE,
  DUTY_TYPE_SET_TYPE,
  STAFF_TYPE,
  WORKING_STAFF_GROUP_TYPE,
} from "../objects/hospitalObjects.js";
import { ScheduleWorld } from "./ScheduleWorld.js";

const NIGHT_CATEGORIES = [HOSPITAL_TALLY.P_NIGHT, HOSPITAL_TALLY.D_NIGHT];
const DEFAULT_LIMIT_HOURS = 72;

type Props = {
  scheduleId: string;
};

const NightShiftHoursPanelBody: FC<Props> = ({ scheduleId }) => {
  const schedule = useObject<MonthlyStaffSchedule>(SCHEDULE_TYPE, scheduleId);
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, scheduleId);
  const roster = useObjects<Staff>(STAFF_TYPE);
  const group = useObject<WorkingStaffGroup>(
    WORKING_STAFF_GROUP_TYPE,
    schedule?.workingStaffGroupId,
  );

  const staffList = useMemo(
    () => (group ? group.resolve(roster) : roster),
    [group, roster],
  );

  const staffIds = useMemo(() => staffList.map((s) => s.id), [staffList]);

  const dutyTypes = useMemo(
    () => dutyTypeSet?.types ?? [],
    [dutyTypeSet],
  );

  const staffHours = useMemo(() => {
    if (!schedule) return [];
    return computeNightShiftHours(schedule, staffIds, dutyTypes, NIGHT_CATEGORIES);
  }, [schedule, staffIds, dutyTypes]);

  const staffById = useMemo(
    () => new Map(staffList.map((s) => [s.id, s])),
    [staffList],
  );

  const staffNameOf = useCallback(
    (staffId: string) => staffById.get(staffId)?.name ?? staffId,
    [staffById],
  );

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>読み込み中…</div>;
  }

  return (
    <NightShiftHoursView
      staffHours={staffHours}
      staffNameOf={staffNameOf}
      limitHours={DEFAULT_LIMIT_HOURS}
    />
  );
};

export const NightShiftHoursPanel: FC<Props> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <NightShiftHoursPanelBody {...props} />
  </ScheduleWorld>
);
