'use client';

import { FC, useMemo, useState } from "react";
import styled from "styled-components";
import {
  WorkShiftSet,
  AttendanceKindSet,
  SchedulingTable,
  StaffPeriodShiftWish,
  ConstraintSet,
  ConfirmedSchedule,
  MaxConsecutiveWorkdaysConstraint,
  ShiftWishConstraint,
  AllowedShiftConstraint,
  fulfillWishesStep,
  makeSatisfyLeaderRulesStep,
  makeResolveAmbiguousLeaderSlotsStep,
  makeMinDayOffStep,
  defaultWeeklyRestReason,
  type AutoShiftStep,
  ShiftVocabulary,
} from "@bublys-org/hotel-shift-puzzle-model";
import { useAppStore } from "@bublys-org/state-management";
import { ScheduleGridView } from "../ui/ScheduleGridView.js";
import type { CellChange } from "../ui/schedule-grid/types.js";
import { useCellClipboard } from "./cellClipboard/useCellClipboard.js";
import { useObjects, useObject } from "../objects/repository.js";
import { commitCandidates, localScopeId } from "../objects/commit.js";
import {
  scheduleConstraintsOf,
  resolvedDayOffStyleOf,
  DAY_OFF_CANDIDATE_COUNT,
} from "./scheduleConstraints.js";
import { autoShiftLimitsOf, runAutoShiftStep } from "./autoShift.js";
import { inheritedScoresOf, precedingConfirmedOf } from "./precedingMonth.js";
import { prioritizeStaffByStars } from "./starPriority.js";
import { recordSetCells, recordScheduleMutation } from "./recordScheduleEdit.js";
import {
  WORKSHIFT_SET_TYPE,
  ATTENDANCE_KIND_SET_TYPE,
  SCHEDULE_TYPE,
  CONSTRAINT_SET_TYPE,
  CONFIRMED_SCHEDULE_TYPE,
  STAFF_SHIFT_WISH_TYPE,
} from "../objects/hotelObjects.js";
import { ScheduleWorld } from "./ScheduleWorld.js";
import { wishesOfPeriod } from "./shiftWishMonths.js";
import { useWorkingStaff } from "./workingStaff.js";
import { staffProfileResolver } from "./staffProfile.js";

type ExtractedScheduleProps = {
  scheduleId?: string;
  /** 抽出対象のスタッフID（元の勤務表で選択した人たち） */
  staffIds: string[];
  /** スタッフ名から開くスタッフ詳細バブルの URL（ScheduleGrid と同じ。app 層から注入） */
  staffBubbleUrl?: (staffId: string) => string;
};

/**
 * 抽出勤務表バブル。
 * 元の勤務表（同じ SchedulingTable 集約）を、選択したスタッフだけに絞って表示・編集する
 * ビュー。セル編集・自動シフトは recordSetCell / recordScheduleMutation 経由で同じ集約へ
 * 保存されるため、元のグリッドにも即反映される。
 *
 * 「その選択スタッフだけ」を対象に自動シフトのコマンドを実行できる:
 *   - 希望を叶える（既存ステップ。対象スタッフだけに限定）
 *   - 解決案生成（責任者ルールを満たす完成案を複数、世界線に書く）
 * 対象スタッフ＝抽出した subset を staffList として渡すことで、各ステップが自然に subset 限定になる。
 */
const ExtractedScheduleBody: FC<ExtractedScheduleProps> = ({
  scheduleId,
  staffIds,
  staffBubbleUrl,
}) => {
  const [autoMessage, setAutoMessage] = useState<string | null>(null);
  const store = useAppStore();

  const { staffList: allStaff, group: staffGroup } = useWorkingStaff(scheduleId);
  const workShiftSet = useObject<WorkShiftSet>(WORKSHIFT_SET_TYPE, scheduleId);
  const workShifts = useMemo(() => workShiftSet?.shifts ?? [], [workShiftSet]);
  const attendanceKindSet = useObject<AttendanceKindSet>(ATTENDANCE_KIND_SET_TYPE, scheduleId);
  const attendanceKinds = useMemo(() => attendanceKindSet?.kinds, [attendanceKindSet]);
  const allWishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const schedule = useObject<SchedulingTable>(SCHEDULE_TYPE, scheduleId);

  // 抽出対象（元の並び順を保つ）
  const idSet = useMemo(() => new Set(staffIds), [staffIds]);
  const subset = useMemo(() => allStaff.filter((s) => idSet.has(s.id)), [allStaff, idSet]);

  // 責任者ルールは勤務表ごとの制約オブジェクトから読む。
  // 抽出ビューで「対象」とするのは、メンバー全員が抽出 subset に含まれるルールだけ。
  // （例: 早責3人を抽出 → 早責は対象。予責は山本が兼務でも田中が subset 外なので対象外
  //   ＝ subset 外の人を動かさない。予責は予責メンバーを抽出したとき別途満たす。）
  const constraints = useObject<ConstraintSet>(
    CONSTRAINT_SET_TYPE,
    scheduleId
  );
  // 前月の確定版から引き継いだ★（勤務表に焼き付いている）。
  // 自動シフトの実行前に staffList をこれで優先度づけする（詳しくは starPriority.ts）。
  const allReports = useObjects<ConfirmedSchedule>(CONFIRMED_SCHEDULE_TYPE);
  const precedingConfirmed = useMemo(
    () => (schedule ? precedingConfirmedOf(allReports, schedule) : undefined),
    [allReports, schedule]
  );
  // ★は、スイッチ（ConstraintSet.useStarPriority）がオンのときだけ優先度に使う
  const priorityStars = constraints?.useStarPriority
    ? inheritedScoresOf(schedule?.precedingTail, precedingConfirmed)
    : undefined;
  // 自動シフトが置く休みの目標（月◯日・1日◯人まで）。自動シフトを呼ぶところは必ず丸ごと渡す。
  const limits = useMemo(() => autoShiftLimitsOf(constraints), [constraints]);
  const { minDayOff, maxDayOffPerDay: maxPerDay } = limits;
  const allLeaderRules = useMemo(() => constraints?.leaderRules ?? [], [constraints]);
  const relevantRules = useMemo(
    () =>
      allLeaderRules.filter(
        (r) => r.leaderStaffIds.length > 0 && r.leaderStaffIds.every((id) => idSet.has(id))
      ),
    [allLeaderRules, idSet]
  );
  // その人の休みの形（解決済み）。ConstraintSet の個人オーバーライド → Staff 既定 → 全体デフォルト。
  const dayOffStyleOf = useMemo(
    () => resolvedDayOffStyleOf(constraints, allStaff),
    [constraints, allStaff]
  );

  // 名前の横の記号（スタッフプロファイル）。責任者は抽出に関係するルールだけを出す
  const profileOf = useMemo(
    () =>
      staffProfileResolver({
        staffList: allStaff,
        staffGroup,
        leaderRules: relevantRules,
        dayOffStyleOf,
        workShifts,
      }),
    [allStaff, staffGroup, relevantRules, dayOffStyleOf, workShifts]
  );

  // 勤務表の言葉。希望はここで id で指す形にそろえて引く（古い記録の読み替え）
  const vocabulary = useMemo(
    () => ShiftVocabulary.of(workShifts, attendanceKinds ?? []),
    [workShifts, attendanceKinds]
  );
  const wishByStaff = useMemo(
    () =>
      schedule
        ? wishesOfPeriod(allWishes, schedule.period, vocabulary)
        : new Map<string, StaffPeriodShiftWish>(),
    [allWishes, schedule, vocabulary]
  );

  // 自動シフトが守る制約は、抽出ビューでも勤務表全体と同じリスト（同じ勤務表を編集しているので）。
  // 表示用の violations（抽出ビュー向けに絞った一覧）とは別物。
  const allConstraints = useMemo(
    () =>
      scheduleConstraintsOf({ constraintSet: constraints, workShifts, wishByStaff, staffGroup, attendanceKinds, staffList: allStaff }),
    [constraints, workShifts, wishByStaff, staffGroup, allStaff, attendanceKinds]
  );

  // 自動シフトコマンド（抽出ビュー）。相方裏コマンドは廃止したので「希望を叶える」のみ。
  const steps = useMemo<AutoShiftStep[]>(() => [fulfillWishesStep], []);

  // 抽出ビューは subset に絞った勤務表なので、責任者違反（全体視点）は出さない
  // （footer は relevantRules のみ）。連勤・希望・可能勤務帯は集約の設定に従う
  // （可能勤務帯はセル単位なので、subset に絞っても判定は変わらない）。
  // 表示する違反の制約リスト。セルの違反の印と、ドロップダウンの選択肢に添える違反が同じものを見る。
  const displayConstraints = useMemo(() => {
    const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
    const list: import("@bublys-org/hotel-shift-puzzle-model").ScheduleConstraint[] = [
      new MaxConsecutiveWorkdaysConstraint(constraints?.maxConsecutiveWorkdays),
    ];
    if (constraints?.checkShiftWish ?? true) {
      list.push(new ShiftWishConstraint({ wishByStaff, shiftNameById }));
    }
    if (staffGroup && (constraints?.checkAllowedShift ?? true)) {
      list.push(new AllowedShiftConstraint(staffGroup, shiftNameById));
    }
    return list;
  }, [wishByStaff, workShifts, constraints, staffGroup]);
  const violations = useMemo(
    () => (schedule ? schedule.checkConstraints(displayConstraints) : []),
    [schedule, displayConstraints]
  );

  // セルのコピー・カット・貼り付け（#166）。貼れなかった分はメッセージ欄で知らせる
  const clipboard = useCellClipboard({
    store,
    schedule,
    workShifts,
    attendanceKinds,
    onMessage: setAutoMessage,
  });

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>勤務表を読み込み中…</div>;
  }

  // セル編集: ScheduleGrid と同じく、この勤務表の世界線に記録（範囲でまとめて入れた分も1ノード）
  const handleChangeCells = (changes: CellChange[]) => {
    recordSetCells(store, { schedule, changes });
  };

  // 自動シフト：対象スタッフ（subset）だけを staffList として渡す → ステップが subset 限定になる
  const handleRunStep = (step: AutoShiftStep) => {
    const { staffList: prioritizedStaff, note: priorityNote } = prioritizeStaffByStars(
      subset,
      priorityStars
    );
    const result = runAutoShiftStep(step, {
      schedule,
      staffList: prioritizedStaff,
      workShifts,
      wishByStaff,
      staffGroup,
      dayOffStyleOf,
      constraints: allConstraints,
      ...limits,
    });
    recordScheduleMutation(store, { schedule, transform: () => result.schedule });
    const note = step.grantsDayOffInStaffOrder ? priorityNote : null;
    setAutoMessage([`${step.label}: ${result.message}`, note].filter(Boolean).join("\n"));
  };

  // 完成案の複数生成：抽出中の人について「毎日 担当勤務帯に責任者が最低1人いる（責任者ルール）」
  // かつ「全員が月◯日休む（1日◯人まで）」を満たす完成案を、phase 違いで N 案つくり、
  // それぞれ独立した世界線（兄弟ブランチ）に書く。world-line バブルは開かない
  // （たいてい既に開いているため）。
  const handleGenerateCandidates = () => {
    if (!scheduleId) return;
    const { staffList: prioritizedStaff, note: priorityNote } = prioritizeStaffByStars(
      subset,
      priorityStars
    );
    const runOn = (sched: SchedulingTable, step: AutoShiftStep) =>
      runAutoShiftStep(step, {
        schedule: sched,
        staffList: prioritizedStaff,
        workShifts,
        wishByStaff,
        staffGroup,
        dayOffStyleOf,
        constraints: allConstraints,
        ...limits,
      }).schedule;
    // 1案 = 希望を叶える → 責任者を満たす（他ルールとの兼務を考慮し、一意に決まる枠だけ確定）
    //     → 残った枠を phase 違いで決める → 月の休みを入れる（phase）
    const buildCandidate = (phase: number): SchedulingTable => {
      let s = schedule;
      s = runOn(s, fulfillWishesStep);

      // ambiguousLeaderSlots が要るので runOn（.scheduleだけ取り出す）は使わず直接呼ぶ
      const leaderFill = runAutoShiftStep(
        makeSatisfyLeaderRulesStep(relevantRules, allLeaderRules),
        {
          schedule: s,
          staffList: prioritizedStaff,
          workShifts,
          wishByStaff,
          staffGroup,
          dayOffStyleOf,
          constraints: allConstraints,
          ...limits,
        }
      );
      s = leaderFill.schedule;

      s = runOn(
        s,
        makeResolveAmbiguousLeaderSlotsStep(leaderFill.ambiguousLeaderSlots ?? [], { phase })
      );
      s = runOn(
        s,
        makeMinDayOffStep(minDayOff, { maxPerDay, phase, govWeeklyRestReason: attendanceKinds ? defaultWeeklyRestReason(attendanceKinds) : undefined })
      );
      return s;
    };
    const candidates = Array.from({ length: DAY_OFF_CANDIDATE_COUNT }, (_, i) => ({
      obj: buildCandidate(i),
      label: `案${i + 1}`,
    }));
    commitCandidates(store, localScopeId(SCHEDULE_TYPE, scheduleId), SCHEDULE_TYPE, schedule, candidates);
    setAutoMessage(
      [
        `${DAY_OFF_CANDIDATE_COUNT}案を世界線に作成し、案1を表示中です。世界線ビューで切り替えて見比べてください。`,
        priorityNote,
      ]
        .filter(Boolean)
        .join("\n")
    );
  };

  return (
    <StyledContainer>
      {/* 必要最低限：表（日付・人・該当制約の充足行）→ その下に自動コマンド。見出し/説明は出さない */}
      <ScheduleGridView
        profileOf={profileOf}
        schedule={schedule}
        staffList={subset}
        workShifts={workShifts}
        attendanceKinds={attendanceKinds}
        wishByStaff={wishByStaff}
        violations={violations}
        constraints={displayConstraints}
        leaderRules={relevantRules}
        inheritedScores={priorityStars}
        staffUrlOf={staffBubbleUrl}
        leaderRulesOnlyFooter
        minDayOff={minDayOff}
        onChangeCells={handleChangeCells}
        clipboard={clipboard}
      />

      <div className="e-auto-bar">
        {steps.map((step) => (
          <button
            key={step.key}
            type="button"
            className="e-auto"
            title={step.description}
            onClick={() => handleRunStep(step)}
          >
            {step.label}
          </button>
        ))}
        <button
          type="button"
          className="e-candidate-run"
          title={`この ${subset.length} 名について「毎日 責任者が入る＋全員 月${minDayOff}日休む（1日${maxPerDay}人まで）」完成案を ${DAY_OFF_CANDIDATE_COUNT} つくり、それぞれ別の世界線に書いて見比べます。`}
          onClick={handleGenerateCandidates}
        >
          🌱 完成案を{DAY_OFF_CANDIDATE_COUNT}つ世界線に作る
        </button>
      </div>

      {autoMessage && (
        <div className="e-auto-message">
          {autoMessage}
          <button
            type="button"
            className="e-auto-close"
            aria-label="閉じる"
            onClick={() => setAutoMessage(null)}
          >
            ×
          </button>
        </div>
      )}
    </StyledContainer>
  );
};

const StyledContainer = styled.div`
  /* 半透明（バブル側 contentBackground で付与）に合わせ、中の白い面も半透明にして
     裏がうっすら見えるようにする。ぼかしは無し。 */

  /* グリッドの白い面を半透明へ上書き（&& で StyledWrap のルールより優先） */
  && {
    .e-grid {
      background: transparent;
    }
    .e-corner,
    .e-day-head,
    .e-off-head,
    .e-off-total,
    .e-early-head,
    .e-early-total,
    .e-staff-cell {
      background: hsla(0, 0%, 100%, 0.4);
    }
    .e-off {
      background: hsla(0, 0%, 100%, 0.2);
    }
  }

  .e-auto-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;

    .e-auto {
      border: 1px solid #b39ddb;
      border-radius: 6px;
      background: hsla(0, 0%, 100%, 0.55);
      color: #5e35b1;
      font-size: 0.8em;
      font-weight: 600;
      padding: 4px 10px;
      cursor: pointer;
      transition: background 0.1s, border-color 0.1s;

      &:hover {
        background: #ede7f6;
        border-color: #9575cd;
      }
    }

    /* 複数案（世界線）生成ボタン */
    .e-candidate-run {
      border: 1px solid #a5d6a7;
      border-radius: 6px;
      background: #e8f5e9;
      color: #2e7d32;
      font-size: 0.8em;
      font-weight: 600;
      padding: 4px 10px;
      cursor: pointer;
      transition: background 0.1s, border-color 0.1s;

      &:hover {
        background: #c8e6c9;
        border-color: #66bb6a;
      }
    }
  }

  .e-auto-message {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 8px;
    padding: 6px 10px;
    background: #ede7f6;
    border: 1px solid #d1c4e9;
    border-radius: 6px;
    color: #4527a0;
    font-size: 0.82em;

    .e-auto-close {
      margin-left: auto;
      border: none;
      background: transparent;
      color: #7e57c2;
      font-size: 1.1em;
      line-height: 1;
      cursor: pointer;
      padding: 0 2px;

      &:hover {
        color: #4527a0;
      }
    }
  }
`;

/**
 * この勤務表の世界に入ってから中身を描く。
 * 中の useObjects / useObject は、型の membership に従ってこの世界かグローバルかを選ぶ。
 */
export const ExtractedSchedule: FC<ExtractedScheduleProps> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <ExtractedScheduleBody {...props} />
  </ScheduleWorld>
);
