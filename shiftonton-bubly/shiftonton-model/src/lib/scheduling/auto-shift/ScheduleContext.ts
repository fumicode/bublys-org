/**
 * ScheduleContext — 勤務表 + 周辺の集約をまとめた「計算文脈」
 *
 * 候補集合の計算と自動シフトの判定が共有する入力。
 * 勤務表は割当だけを持ち、制約・勤務帯・対象スタッフは外から与える。
 * この型がその「外から与えるもの」を1箇所にまとめる。
 *
 * - 候補集合（computeAllCandidates）はこれをそのまま使う
 * - 自動シフト（AutoShiftContext）はこれに希望デコード・休みの形などを足す
 * - feature 層は1箇所でこれを組み立て、両方に渡す
 */
import type { SchedulingTable } from "../schedule/SchedulingTable.js";
import type { ScheduleConstraint } from "../constraint/ScheduleConstraint.js";
import type { AttendanceKind } from "../../attendance/AttendanceKind.js";

export type ScheduleContext = {
  schedule: SchedulingTable;
  constraints: ScheduleConstraint[];
  workShifts: AttendanceKind[];
  staffIds: string[];
  /** 休み種別の reason 一覧（"年" "介護" など）。渡すと種別ごとの休み候補も加える */
  dayOffReasons?: readonly string[];
  /** true にすると種別なしの素の day-off を候補から除く（行政版: 勤怠区分に「休」が無い） */
  excludePlainDayOff?: boolean;
};
