/**
 * MaxConsecutiveWorkdaysConstraint — 連勤上限制約
 *
 * 「あるスタッフが連続して出勤していいのは N 日まで」という制約。
 * N 日を超える連勤（= N+1 連勤以上）があれば、その連勤の塊全体を違反範囲とする
 * ConstraintViolation を1件返す。
 *
 * 連勤の定義:
 *   - 勤務表の稼働日（1日〜末日）を暦順にたどり、「出勤（いずれかの勤務帯）」が
 *     続いている区間を1つの連勤とみなす。
 *   - 休み・未定はいずれも連勤を区切る（出勤していない日でリセット）。
 *   - 前月とつないでいれば（{@link SchedulingTable.precedingTail}）、前月末から続く出勤を
 *     今月1日からの連勤に足す。月末で働く人の暮らしは途切れないので、数え直さない。
 *     違反の範囲は今月側の日だけ（前月は確定済みで、ここからは直せない）。
 *     前月の中だけで終わった連勤は前月の話なので、今月には出さない。
 */
import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";

export const MAX_CONSECUTIVE_WORKDAYS = "max-consecutive-workdays";

export class MaxConsecutiveWorkdaysConstraint implements ScheduleConstraint {
  readonly type = MAX_CONSECUTIVE_WORKDAYS;
  readonly label = "連勤";
  /** 対象スタッフの日列だけを見る（他スタッフには影響しない） */
  readonly scope = "staff" as const;

  /** @param maxConsecutive 許容する連勤日数の上限（既定 5） */
  constructor(readonly maxConsecutive = 5) {}

  describe(): string {
    return `連勤は最大${this.maxConsecutive}日まで`;
  }

  check(schedule: SchedulingTable): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    const days = schedule.workingDays();
    const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];

    const tail = schedule.precedingTail;
    const tailDayCount = tail?.days.length ?? 0;

    for (const staffId of staffIds) {
      // 前月末から持ち越した連勤日数（今月1日が出勤のときだけ効く）
      let carried = tail?.trailingWorkdays(staffId) ?? 0;
      // 前月を丸ごと出勤していた場合、実際の連勤はさらに長い可能性がある（#233）
      const carriedIsAtLeast = carried > 0 && carried === tailDayCount;
      let run: WorkingDay[] = [];
      const flush = () => {
        if (run.length > 0 && carried + run.length > this.maxConsecutive) {
          violations.push(
            this.toViolation(staffId, run, carried, carriedIsAtLeast, schedule.period.words.previous)
          );
        }
        run = [];
        carried = 0;
      };
      for (const day of days) {
        if (schedule.isWorking(staffId, day)) {
          run.push(day);
        } else {
          flush();
        }
      }
      flush();
    }

    return violations;
  }

  private toViolation(
    staffId: string,
    run: WorkingDay[],
    carried: number,
    /** carried が前月の全日数と同じ＝実際の連勤はさらに長い可能性がある */
    carriedIsAtLeast: boolean,
    /** 前の期の呼び方（"前月" / "前の期"）。前の期から続く連勤の文に使う */
    previous: string
  ): ConstraintViolation {
    const total = carried + run.length;
    const atLeast = carriedIsAtLeast ? "以上" : "";
    return new ConstraintViolation({
      constraintType: this.type,
      staffId,
      days: run,
      message:
        carried > 0
          ? `${previous}から続いて${total}連勤${atLeast}（上限${this.maxConsecutive}連勤）`
          : `${total}連勤（上限${this.maxConsecutive}連勤）`,
      summary:
        carried > 0
          ? `${previous}から${total}連勤${atLeast}（上限${this.maxConsecutive}）`
          : `${total}連勤（上限${this.maxConsecutive}）`,
    });
  }
}
