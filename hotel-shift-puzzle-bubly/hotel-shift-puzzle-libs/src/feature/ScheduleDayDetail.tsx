'use client';

import { useAbsenceNamingDictionary, useWorkShiftSet } from "../objects/attendanceDictionary.js";
import { type CSSProperties, FC, useMemo } from "react";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import styled from "styled-components";
import {
  SchedulingTable,
  ConstraintSet,
  StaffPeriodShiftWish,
  WorkingDay,
  type AttendanceSlot,
  ShiftVocabulary,
} from "@bublys-org/hotel-shift-puzzle-model";
import { useAppStore } from "@bublys-org/state-management";
import { ScheduleDayView, dayHeadingLabel } from "../ui/ScheduleDayView.js";
import { DAY_NOTE_COLOR } from "../ui/schedule-grid/cellSymbols.js";
import { dayNotesOf } from "./rokuyoNote.js";
import { useKoyomi } from "./KoyomiContext.js";
import { useScheduleCandidates } from "./candidates/index.js";
import { useObjects, useObject } from "../objects/repository.js";
import { recordSetCell } from "./recordScheduleEdit.js";
import {
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  STAFF_SHIFT_WISH_TYPE,
} from "../objects/hotelObjects.js";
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
  /** スタッフ詳細バブルの URL（app 層から注入）。名前から開く */
  staffBubbleUrl?: (staffId: string) => string;
  /** 責任者ルールの図バブルの URL（app 層から注入）。役割の札から開く */
  leaderRuleUrl?: (ruleKey: string) => string;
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
  staffBubbleUrl,
  leaderRuleUrl,
}) => {
  const store = useAppStore();
  const { staffList, group: staffGroup } = useWorkingStaff(scheduleId);
  const workShiftSet = useWorkShiftSet(scheduleId);
  const workShifts = useMemo(() => workShiftSet?.shifts ?? [], [workShiftSet]);
  const attendanceKindSet = useAbsenceNamingDictionary(scheduleId);
  const attendanceKinds = useMemo(() => attendanceKindSet?.kinds, [attendanceKindSet]);
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);

  // 責任者ルール（早責/夜責）は勤務表ごとの制約オブジェクトから読む。名前横のバッジに使う
  const constraints = useObject<ConstraintSet>(
    CONSTRAINT_SET_TYPE,
    scheduleId
  );
  const leaderRules = useMemo(() => constraints?.leaderRules ?? [], [constraints]);

  // この勤務表と同じ年月のシフト希望を staffId 別に引けるようにする（本人の希望表示用）
  const allWishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const wishByStaff = useMemo(
    () =>
      schedule
        ? wishesOfPeriod(allWishes, schedule.period, ShiftVocabulary.of(workShifts))
        : new Map<string, StaffPeriodShiftWish>(),
    [allWishes, schedule, workShifts]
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
    staffList,
    attendanceKinds,
    createWorker: createCandidatesWorker,
  });

  // 名前の横の記号（スタッフプロファイル）。勤務表グリッドと同じ引き方で読む
  const profileOf = useMemo(
    () =>
      staffProfileResolver({
        staffList,
        staffGroup,
        leaderRules,
        workShifts,
      }),
    [staffList, staffGroup, leaderRules, workShifts]
  );

  const koyomi = useKoyomi();

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>勤務表を読み込み中…</div>;
  }

  const day = WorkingDay.fromKey(dayKey);

  // この勤務表で使える勤務帯（勤務表の WorkShiftSet。開始時刻昇順）
  const shiftOptions = workShifts;

  const notes = dayNotesOf(day, koyomi);

  const handleChangeCell = (staffId: string, to: AttendanceSlot) => {
    recordSetCell(store, { schedule, staffId, day, to });
  };

  return (
    <StyledContainer>
      <div className="e-header">
        <BubbleHeader
          title={
            <>
              {dayHeadingLabel(day)}
              {/* 六曜（#235）ほか日付の注記。日別のバブルは開いたときに読むものなので、範囲内なら常に添える */}
              {notes.map((note, i) => (
                <span
                  key={i}
                  title={note.title}
                  style={{ ...DAY_NOTE_STYLE, ...(note.tone && { color: DAY_NOTE_COLOR[note.tone] }) }}
                >
                  {note.label}
                </span>
              ))}
            </>
          }
        />
      </div>
      <ScheduleDayView
        day={day}
        schedule={schedule}
        staffList={staffList}
        workShifts={shiftOptions}
        leaderRules={leaderRules}
        profileOf={profileOf}
        wishByStaff={wishByStaff}
        // 再計算中は前回の（古いかもしれない）候補を出さない（グリッドと同じ扱い）
        candidates={computing ? undefined : candidates}
        onChangeCell={handleChangeCell}
        staffBubbleUrl={staffBubbleUrl}
        leaderRuleUrl={leaderRuleUrl}
      />
    </StyledContainer>
  );
};

/**
 * 六曜の添え字。題名ごとバブルのヘッダーへ portal で描かれ、この中身の styled-components の
 * 外に出るので、見た目はインラインで持つ（色はシンボル辞書 DAY_NOTE_COLOR が上書きする）
 */
const DAY_NOTE_STYLE: CSSProperties = { marginLeft: 8, fontSize: "0.7em", fontWeight: "normal", color: "#999" };

const StyledContainer = styled.div`
  /* 余白は器（バブル）が持つ（曼荼羅UI 決まり35）。中身は余白を持たない */

  .e-header {
    margin-bottom: 8px;
    h3 {
      margin: 0;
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
