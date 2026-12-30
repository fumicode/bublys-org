'use client';

import { FC, useMemo, useCallback } from "react";
import {
  SchedulingTable,
  Staff,
  WorkingStaffGroup,
  computeNightShiftHours,
  HOSPITAL_TALLY,
} from "@bublys-org/shiftonton-model";
import { NightShiftHoursView } from "../ui/NightShiftHoursView.js";
import { useObject, useObjects } from "../objects/repository.js";
import {
  SCHEDULE_TYPE,
  STAFF_TYPE,
  WORKING_STAFF_GROUP_TYPE,
} from "../objects/shiftontonObjects.js";
import { useAttendanceDictionary } from "../objects/attendanceDictionary.js";
import { ScheduleWorld } from "./ScheduleWorld.js";

const NIGHT_CATEGORIES = [HOSPITAL_TALLY.P_NIGHT, HOSPITAL_TALLY.D_NIGHT];
const DEFAULT_LIMIT_HOURS = 72;

type Props = {
  scheduleId: string;
};

const NightShiftHoursPanelBody: FC<Props> = ({ scheduleId }) => {
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);
  const dictionary = useAttendanceDictionary(scheduleId);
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

  const attendanceKinds = useMemo(
    () => dictionary?.kinds ?? [],
    [dictionary],
  );

  const staffHours = useMemo(() => {
    if (!schedule) return [];
    return computeNightShiftHours(schedule, staffIds, attendanceKinds, NIGHT_CATEGORIES);
  }, [schedule, staffIds, attendanceKinds]);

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
