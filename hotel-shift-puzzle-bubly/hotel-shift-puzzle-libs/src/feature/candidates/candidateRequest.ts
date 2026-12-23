/**
 * candidateRequest — 候補集合の計算依頼（plain）と、その実行
 *
 * worker へは plain しか送れないので、「制約を組み立て直すのに必要な素材」だけを
 * plain で運び、worker 側で組み立て直して計算する。
 *
 * 同期パス（worker が無い環境）は useScheduleCandidates が ScheduleContext を
 * 直接組んで computeAllCandidates / recomputeCandidates を呼ぶので、
 * ここの関数は worker 専用。
 */
import {
  SchedulingTable,
  ScheduleCandidates,
  ConstraintSet,
  StaffPeriodShiftWish,
  WorkShift,
  WorkingDay,
  WorkingStaffGroup,
  computeAllCandidates,
  deadCellDiagnosisToPlain,
  findRepairsForDeadCell,
  recomputeCandidates,
  type ScheduleContext,
  type SchedulingTablePlain,
  type DeadCellDiagnosisPlain,
  type ScheduleCandidatesPlain,
  type ConstraintSetPlain,
  type StaffPeriodShiftWishPlain,
  type WorkShiftState,
  type WorkingStaffGroupPlain,
} from "@bublys-org/hotel-shift-puzzle-model";
import { buildShiftLookups } from "../scheduleConstraints.js";

/** セル座標の plain 形（WorkingDay はキー文字列で運ぶ） */
export type CandidateCellRefPlain = {
  staffId: string;
  dayKey: string;
};

export type CandidateRequest = {
  schedule: SchedulingTablePlain;
  /** 候補を計算する対象スタッフ（勤務表の行） */
  staffIds: string[];
  workShifts: WorkShiftState[];
  /** 勤務表ごとの制約集約。未作成なら null（希望チェックだけになる） */
  constraints: ConstraintSetPlain | null;
  wishes: StaffPeriodShiftWishPlain[];
  /**
   * 勤務スタッフ群。可能勤務帯の制約（入れない勤務帯は、入れたら違反になる値）を組むのに使う。
   * 群がまだ無い勤務表なら null（可能勤務帯の制約は足さない）。
   */
  staffGroup: WorkingStaffGroupPlain | null;
  /** 休み種別の reason 一覧（"年" "介護" など）。種別ごとの休み候補を加える */
  dayOffReasons?: string[];
  /** 勤怠区分がある場合、素の day-off（reason なし）を候補から除く */
  excludePlainDayOff?: boolean;
  /**
   * 差分計算するときだけ渡す。previous（前回の候補集合）と changed（変わったセル）が
   * 揃っているときは影響範囲だけ計算し、揃っていなければ全計算する。
   */
  previous?: ScheduleCandidatesPlain;
  changed?: CandidateCellRefPlain[];
};

/** plain の素材からドメインオブジェクト一式を組み立て直す（worker 用）。 */
function rebuildContext(request: CandidateRequest): ScheduleContext {
  const schedule = SchedulingTable.fromPlain(request.schedule);
  const workShifts = request.workShifts.map((state) => new WorkShift(state));

  const wishByStaff = new Map<string, StaffPeriodShiftWish>();
  for (const plain of request.wishes) {
    const wish = StaffPeriodShiftWish.fromPlain(plain);
    wishByStaff.set(wish.staffId, wish);
  }

  const constraintSet = request.constraints
    ? ConstraintSet.fromPlain(request.constraints)
    : ConstraintSet.empty("fallback");
  const staffGroup = request.staffGroup
    ? WorkingStaffGroup.fromPlain(request.staffGroup)
    : undefined;

  const { shiftIdsOf, shiftNameById } = buildShiftLookups(workShifts);

  return {
    schedule,
    workShifts,
    staffIds: request.staffIds,
    dayOffReasons: request.dayOffReasons,
    excludePlainDayOff: request.excludePlainDayOff,
    constraints: constraintSet.allConstraints({
      shiftIdsOf,
      shiftNameById,
      wishByStaff,
      staffGroup,
    }),
  };
}

/** 依頼を実行して候補集合を返す（worker 用。同期パスは useScheduleCandidates が直接呼ぶ） */
export function computeCandidatesFor(
  request: CandidateRequest
): ScheduleCandidatesPlain {
  const ctx = rebuildContext(request);

  if (request.previous && request.changed) {
    return recomputeCandidates(
      ScheduleCandidates.fromPlain(request.previous),
      ctx,
      request.changed.map((cell) => ({
        staffId: cell.staffId,
        day: WorkingDay.fromKey(cell.dayKey),
      }))
    ).toPlain();
  }

  return computeAllCandidates(ctx).toPlain();
}

/**
 * 詰みセルの診断を実行する（worker 用）。
 * 同期パスは useScheduleCandidates が ScheduleContext から直接呼ぶ。
 */
export function diagnoseDeadCellFor(
  request: CandidateRequest,
  deadCell: CandidateCellRefPlain
): DeadCellDiagnosisPlain {
  return deadCellDiagnosisToPlain(
    findRepairsForDeadCell(rebuildContext(request), {
      staffId: deadCell.staffId,
      day: WorkingDay.fromKey(deadCell.dayKey),
    })
  );
}
