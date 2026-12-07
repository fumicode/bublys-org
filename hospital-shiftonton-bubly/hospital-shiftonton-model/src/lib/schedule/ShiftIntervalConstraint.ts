/**
 * ShiftIntervalConstraint — 勤務間インターバルのルールを「違反を出す制約」として扱うアダプタ
 *
 * 宣言的な ShiftIntervalRule（「深夜の翌日は準夜か休みのみ」）を、他の制約（連勤上限など）と
 * 同じ ScheduleConstraint インターフェースに載せる。
 *
 * 入れていいかの判定は持たない。ルールの allowsNextDay() に訊くだけで、ここの仕事は2つ:
 *   1. 勤務表のセル（勤務帯ID）を、ルールが話している勤務帯名に翻訳する
 *   2. 弾かれた組を ConstraintViolation に詰め替える
 *
 * 違反範囲を [前日, 翌日] の2日にしているのは、違反しているのがどちらか一方のセルではなく
 * 「2日のつなぎ目（間隔）」だから。表もこの2日の境目に印を出す。
 *
 * 前月とつないでいれば（{@link MonthlyStaffSchedule.precedingTail}）、前月末日と今月1日の
 * つなぎ目も見る。前月側は写し取った勤務帯名をそのまま使う（前月の勤務帯IDは今月の勤務帯
 * セットでは引けないため）。違反の範囲は [前月末日, 今月1日]。
 *
 * 勤務帯の解決（shiftName → 勤務帯ID集合）は勤務表側の事情なので、責任者制約と同じく
 * 呼び出し側から shiftIdsOf を受け取る（同名で開始時刻違いの勤務帯が複数あってよいため）。
 */
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import { ConstraintViolation } from "./ConstraintViolation.js";
import { ShiftIntervalRule } from "./ShiftIntervalRule.js";
import type { WorkingDay } from "./WorkingDay.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";

/** 制約種別の接頭辞。ルールキーを付けて "shift-interval:late" のように一意にする。 */
export const SHIFT_INTERVAL_CONSTRAINT = "shift-interval";

/** その制約種別が勤務間インターバル（＝2日の境目の違反）か。表示側が印の形を選ぶのに使う。 */
export const isShiftIntervalConstraintType = (type: string): boolean =>
  type === SHIFT_INTERVAL_CONSTRAINT ||
  type.startsWith(`${SHIFT_INTERVAL_CONSTRAINT}:`);

export class ShiftIntervalConstraint implements ScheduleConstraint {
  readonly type: string;
  readonly label: string;
  /** 対象スタッフの前後の日だけを見る（他スタッフには影響しない） */
  readonly scope = "staff" as const;

  /**
   * このルールが名指ししている勤務帯の ID → 勤務帯名。
   * ルールは勤務帯を名前で語り、勤務表はIDで持つので、その間を埋めるためだけの表。
   * ここに載っていないID（このルールと関係ない勤務帯）は undefined ＝ルールの対象外になる。
   */
  private readonly shiftNameById: Map<string, string>;

  /** 全勤務帯の ID → 名前（違反メッセージの表示用。語彙外の勤務帯名を引くのに使う）。 */
  private readonly allShiftNameById: Map<string, string>;

  /**
   * @param rule       勤務間インターバルのルール
   * @param shiftIdsOf 勤務帯名 → この勤務表で使う勤務帯ID群（同名の複数IDをまとめて扱う）
   * @param allShiftNameById 全勤務帯の ID→名前（表示用。省略時はルールの語彙だけで表示）
   */
  constructor(
    readonly rule: ShiftIntervalRule,
    shiftIdsOf: (shiftName: string) => string[],
    allShiftNameById?: Map<string, string>,
  ) {
    this.type = `${SHIFT_INTERVAL_CONSTRAINT}:${rule.key}`;
    this.label = rule.label;
    this.shiftNameById = new Map();
    for (const name of rule.allShiftNames) {
      for (const id of shiftIdsOf(name)) this.shiftNameById.set(id, name);
    }
    this.allShiftNameById = allShiftNameById ?? this.shiftNameById;
  }

  describe(): string {
    return this.rule.describe();
  }

  check(schedule: MonthlyStaffSchedule): ConstraintViolation[] {
    const violations: ConstraintViolation[] = [];
    if (this.shiftNameById.size === 0) return violations;

    const days = schedule.workingDays();
    const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
    const tail = schedule.precedingTail;
    const lastOfPrev = tail?.lastDay;

    for (const staffId of staffIds) {
      // 前月末→今月1日
      if (tail && lastOfPrev && days.length > 0) {
        const prevShiftName = tail.shiftNameOn(staffId, lastOfPrev);
        if (prevShiftName !== undefined) {
          const v = this.checkPair(schedule, staffId, lastOfPrev, days[0], prevShiftName);
          if (v) violations.push(v);
        }
      }

      for (let i = 0; i + 1 < days.length; i++) {
        const prevDay = days[i];
        const nextDay = days[i + 1];
        const prevShiftName = this.shiftNameOn(schedule, staffId, prevDay);
        if (prevShiftName === undefined) continue;

        const v = this.checkPair(schedule, staffId, prevDay, nextDay, prevShiftName);
        if (v) violations.push(v);
      }
    }

    return violations;
  }

  /**
   * 前日が from-shift のとき、翌日が許可されているかを判定し、違反なら ConstraintViolation を返す。
   *
   * 翌日の勤務帯が:
   * - 休み/未定（shiftId なし）→ allowsNextDay に undefined を渡す（ルールが許可する）
   * - ルールの語彙にある勤務帯 → そのまま名前を渡す
   * - ルールの語彙にない勤務帯（例: 深夜明けの翌日に日勤）→ 語彙外の名前を渡す（ルールが不許可にする）
   */
  private checkPair(
    schedule: MonthlyStaffSchedule,
    staffId: string,
    prevDay: WorkingDay,
    nextDay: WorkingDay,
    prevShiftName: string,
  ): ConstraintViolation | undefined {
    const nextShiftId = schedule.getShiftIdFor(staffId, nextDay);
    if (nextShiftId === undefined) {
      // 休み/未定。ルールに聞く（インターバルルールは休みを常に許可する）
      if (this.rule.allowsNextDay(prevShiftName, undefined)) return undefined;
      return this.toViolation(staffId, prevDay, nextDay, prevShiftName, "休み");
    }
    const nextShiftName = this.shiftNameById.get(nextShiftId);
    if (nextShiftName !== undefined) {
      // ルールの語彙にある勤務帯
      if (this.rule.allowsNextDay(prevShiftName, nextShiftName)) return undefined;
      return this.toViolation(staffId, prevDay, nextDay, prevShiftName, nextShiftName);
    }
    // 語彙外の勤務帯（日勤など）。from-shift の翌日なら不許可。
    // prevShiftName が from-shift でなければ（allowed-next 側でマッチしただけなら）許可。
    // allowsNextDay ではなく fromShiftNames を直接見る（ブロックリスト型のルールでは
    // 語彙外の名前が forbidden に無いため allowsNextDay が true を返してしまう）。
    if (!this.rule.fromShiftNames.includes(prevShiftName)) return undefined;
    const displayName = this.allShiftNameById.get(nextShiftId) ?? nextShiftId;
    return this.toViolation(staffId, prevDay, nextDay, prevShiftName, displayName);
  }

  private toViolation(
    staffId: string,
    prevDay: WorkingDay,
    nextDay: WorkingDay,
    prevShiftName: string,
    nextShiftName: string
  ): ConstraintViolation {
    return new ConstraintViolation({
      constraintType: this.type,
      staffId,
      days: [prevDay, nextDay],
      message: `${prevShiftName}の翌日に${nextShiftName}（${this.rule.restReason}）`,
      summary: `${prevShiftName}の翌日に${nextShiftName}`,
    });
  }

  /** そのセルの勤務帯名（休み・未定・ルールが名指ししていない勤務帯なら undefined） */
  private shiftNameOn(
    schedule: MonthlyStaffSchedule,
    staffId: string,
    day: WorkingDay
  ): string | undefined {
    const shiftId = schedule.getShiftIdFor(staffId, day);
    return shiftId === undefined ? undefined : this.shiftNameById.get(shiftId);
  }
}
