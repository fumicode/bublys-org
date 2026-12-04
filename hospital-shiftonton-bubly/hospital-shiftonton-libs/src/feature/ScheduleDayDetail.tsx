'use client';

import { FC, useMemo } from "react";
import styled from "styled-components";
import {
  WorkShift,
  DutyTypeSet,
  MonthlyStaffSchedule,
  ConstraintSet,
  StaffMonthlyShiftWish,
  WorkingDay,
  type ShiftCell,
} from "@bublys-org/hospital-shiftonton-model";
import { useAppStore } from "@bublys-org/state-management";
import { ScheduleDayView, dayHeadingLabel } from "../ui/ScheduleDayView.js";
import { DAY_NOTE_COLOR } from "../ui/schedule-grid/cellSymbols.js";
import { rokuyoNoteOf } from "./rokuyoNote.js";
import { useScheduleCandidates } from "./candidates/index.js";
import { useObjects, useObject } from "../objects/repository.js";
import { recordSetCell } from "./recordScheduleEdit.js";
import {
  DUTY_TYPE_SET_TYPE,
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  STAFF_SHIFT_WISH_TYPE,
} from "../objects/hospitalObjects.js";
import { ScheduleWorld } from "./ScheduleWorld.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { useWorkingStaff } from "./workingStaff.js";
import { staffProfileResolver } from "./staffProfile.js";

type ScheduleDayDetailProps = {
  scheduleId?: string;
  /** 稼働日キー（"2026-06-01"） */
  dayKey: string;
  /**
   * 候補集合 worker を作る（app 層から注入）。省略すると main thread で同期計算する。
   * 勤務表グリッドと同じ計算を通すので、ここで見える候補はグリッドの候補と一致する。
   */
  createCandidatesWorker?: () => Worker;
};

/**
 * 稼働日 1 日ぶんの詳細バブル。
 * 勤務表グリッドの日付ヘッダをクリックして開く（その日だけを切り出したビュー）。
 * セル編集は recordSetCell 経由で、この勤務表の世界線に記録する。
 */
const ScheduleDayDetailBody: FC<ScheduleDayDetailProps> = ({
  scheduleId,
  dayKey,
  createCandidatesWorker,
}) => {
  const store = useAppStore();
  const { staffList, group: staffGroup } = useWorkingStaff(scheduleId);
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, scheduleId);
  const workShifts = useMemo(
    () => (dutyTypeSet?.presentTypes() ?? []).map((dt) => new WorkShift({
      id: dt.id, name: dt.name, startMinute: dt.startMinute ?? 0, shortName: dt.shortName,
    })),
    [dutyTypeSet],
  );
  const schedule = useObject<MonthlyStaffSchedule>(SCHEDULE_TYPE, scheduleId);

  // 責任者ルール（早責/夜責）は勤務表ごとの制約オブジェクトから読む。名前横のバッジに使う
  const constraints = useObject<ConstraintSet>(
    CONSTRAINT_SET_TYPE,
    scheduleId
  );
  const leaderRules = useMemo(() => constraints?.leaderRules ?? [], [constraints]);
  const compositionRules = useMemo(() => constraints?.compositionRules ?? [], [constraints]);

  // この勤務表と同じ年月のシフト希望を staffId 別に引けるようにする（本人の希望表示用）
  const allWishes = useObjects<StaffMonthlyShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const wishByStaff = useMemo(
    () =>
      schedule
        ? wishesOfPeriod(allWishes, schedule.period)
        : new Map<string, StaffMonthlyShiftWish>(),
    [allWishes, schedule]
  );

  // まだ決まっていないセルに入れられる値（候補集合）。勤務表グリッドと同じフックを通すので、
  // ここで見える候補はグリッドの候補と一致する（計算対象も盤面全体で揃える）。
  const staffIds = useMemo(() => staffList.map((s) => s.id), [staffList]);
  const { candidates, computing } = useScheduleCandidates({
    schedule,
    constraints,
    checkShiftWish: constraints?.checkShiftWish ?? true,
    wishByStaff,
    workShifts,
    staffIds,
    staffGroup,
    excludeGenericDayOff: !!dutyTypeSet,
    dutyTypes: dutyTypeSet?.types,
    createWorker: createCandidatesWorker,
  });

  // 名前の横の記号（スタッフプロファイル）。勤務表グリッドと同じ引き方で読む
  const profileOf = useMemo(
    () =>
      staffProfileResolver({
        staffList,
        leaderRules,
      }),
    [staffList, leaderRules]
  );

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>勤務表を読み込み中…</div>;
  }

  const day = WorkingDay.fromKey(dayKey);

  // この勤務表で使える勤務帯（DutyTypeSet から生成。開始時刻昇順）
  const shiftOptions = workShifts;

  const rokuyo = rokuyoNoteOf(day);

  const handleChangeCell = (staffId: string, to: ShiftCell) => {
    recordSetCell(store, { schedule, staffId, day, to });
  };

  return (
    <StyledContainer>
      <div className="e-header">
        <h3>
          {dayHeadingLabel(day)}
          {/* 六曜（#235）。日別のバブルは開いたときに読むものなので、範囲内なら常に添える */}
          {rokuyo && (
            <span
              className="e-day-note"
              title={rokuyo.title}
              style={rokuyo.tone ? { color: DAY_NOTE_COLOR[rokuyo.tone] } : undefined}
            >
              {rokuyo.label}
            </span>
          )}
        </h3>
      </div>
      <ScheduleDayView
        day={day}
        schedule={schedule}
        staffList={staffList}
        workShifts={shiftOptions}
        leaderRules={leaderRules}
        compositionRules={compositionRules}
        dutyTypes={dutyTypeSet?.types}
        profileOf={profileOf}
        wishByStaff={wishByStaff}
        // 再計算中は前回の（古いかもしれない）候補を出さない（グリッドと同じ扱い）
        candidates={computing ? undefined : candidates}
        onChangeCell={handleChangeCell}
      />
    </StyledContainer>
  );
};

const StyledContainer = styled.div`
  padding: 8px;

  .e-header {
    margin-bottom: 8px;
    h3 {
      margin: 0;
    }
    /* 六曜。色はシンボル辞書（DAY_NOTE_COLOR）がインラインで付ける */
    .e-day-note {
      margin-left: 8px;
      font-size: 0.7em;
      font-weight: normal;
      color: #999;
    }
  }
`;

/**
 * この勤務表の世界に入ってから中身を描く。
 * 中の useObjects / useObject は、型の membership に従ってこの世界かグローバルかを選ぶ。
 */
export const ScheduleDayDetail: FC<ScheduleDayDetailProps> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <ScheduleDayDetailBody {...props} />
  </ScheduleWorld>
);
