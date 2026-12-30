/**
 * dayOffStyleMarkPlacement — 休みの形制約の可視化
 *
 * DayOffPlacementConstraint の違反日を橙の点線で描く。連勤制約の RunMarks とは独立。
 * 選択中のスタッフの行にだけ描く（RunMarks と同じタイミングで表示する）。
 *
 * 隣り合う違反日はまとめて1本の点線にする。配置・描画の仕組みは RunMarks と同じ
 * （末尾のセルに置いて --span 列ぶん左へ伸ばす）。
 */
import type { ConstraintViolation, WorkingDay } from "../../domain/index.js";
import { DAY_OFF_PLACEMENT } from "../../domain/index.js";

export type DayOffStyleMark = {
  anchorDay: WorkingDay;
  span: number;
  summary: string;
};

export function dayOffStyleMarksOf(
  violations: readonly ConstraintViolation[],
  staffId: string,
  days: readonly WorkingDay[]
): DayOffStyleMark[] {
  const violationByKey = new Map<string, string>();
  for (const v of violations) {
    if (v.constraintType === DAY_OFF_PLACEMENT && v.staffId === staffId) {
      for (const d of v.days) {
        violationByKey.set(d.key, v.summary ?? v.message);
      }
    }
  }
  if (violationByKey.size === 0) return [];

  const marks: DayOffStyleMark[] = [];
  let run: WorkingDay[] = [];
  let runSummary = "";

  const flush = () => {
    if (run.length === 0) return;
    marks.push({
      anchorDay: run[run.length - 1],
      span: run.length,
      summary: runSummary,
    });
    run = [];
    runSummary = "";
  };

  for (const day of days) {
    const summary = violationByKey.get(day.key);
    if (summary !== undefined) {
      if (run.length === 0) runSummary = summary;
      run.push(day);
    } else {
      flush();
    }
  }
  flush();
  return marks;
}
