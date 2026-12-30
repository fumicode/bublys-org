/**
 * SchedulingTable — 月間スタッフ勤務表（シフト表）
 *
 * ある店舗・ある期（{@link SchedulePeriod}）について、各スタッフが稼働日ごとにどうなる予定なのかを表す。
 * 期はホテルなら暦月の期（1日〜月末）、行政なら4週の期。勤務表は期の種類を知らずに、
 * 期が持つ日の並び（{@link SchedulePeriod.days}）を稼働日として扱う。
 * 例: 6/1 に Aさん=早番、Bさん=休み、Cさん=遅番。
 *
 * 各セル（スタッフ×稼働日）は次のいずれか:
 *   - 出勤   : いずれかの勤務帯（勤務帯ID で参照）
 *   - 休み   : DAY_OFF
 *   - 未定   : null（割当レコードが無い場合も未定として扱う）
 * 出勤と休み（休日・休暇）は併せ持てる（半日休みなど）。セルの中身は {@link AttendanceSlot}。
 *
 * 勤務帯（WorkShift）は独立した集約であり、この勤務表は勤務帯を ID で参照する。
 * 勤務帯ID → WorkShift の解決は上位層（WorkShift 集約のストア）で行う。
 *
 * state は割当をインスタンス（ShiftAssignment）として保持する。
 * シリアライズ用に、入れ子まで全部 plain な SchedulingTablePlain を別途定義し、
 * toPlain() / fromPlain() で橋渡しする。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
import { AttendanceSlot } from "../../attendance/AttendanceSlot.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import {
  type SchedulePeriod,
  periodFieldsOf,
  periodFromFields,
  type PeriodFields,
} from "../../period/SchedulePeriod.js";
import {
  ShiftAssignment,
  type ShiftAssignmentPlain,
  type ShiftValue,
  DAY_OFF,
} from "./ShiftAssignment.js";
import {
  RequiredStaffing,
  type RequiredStaffingPlain,
} from "./RequiredStaffing.js";
import {
  PrecedingPeriodTail,
  type PrecedingPeriodTailPlain,
} from "./PrecedingPeriodTail.js";
import type { ScheduleConstraint } from "../constraint/ScheduleConstraint.js";
import type { ConstraintViolation } from "../constraint/ConstraintViolation.js";

/** state：割当はインスタンスで保持する */
export type SchedulingTableState = {
  id: string;
  /** 店舗ID */
  storeId: string;
  /** 対象の期 */
  period: SchedulePeriod;
  /** この勤務表で働く人たち（勤務スタッフ群）のID。勤務表1つにつき1つ */
  workingStaffGroupId: string;
  /** この勤務表が満たすべき制約セットのID。勤務表1つにつき1つ */
  constraintSetId: string;
  /** スタッフ×稼働日 の勤務割当 */
  assignments: ShiftAssignment[];
  /** 稼働日×勤務帯名 の必要スタッフ数 */
  requiredStaffing: RequiredStaffing;
  /**
   * 前月の確定版から写し取った末尾（月跨ぎのつなぎ）。前月とつないでいなければ undefined。
   * 制約はこれと今月をひと続きの日として読む（{@link PrecedingPeriodTail}）。
   */
  precedingTail?: PrecedingPeriodTail;
  /** 繁忙日として設定された稼働日のキー集合 */
  busyDays?: Set<string>;
};

/**
 * シリアライズ用：入れ子まで全部 plain。
 * 期は暦月の期なら `year`/`month`、それ以外なら `period` で書く（{@link periodFieldsOf}）。
 */
export type SchedulingTablePlain = PeriodFields & {
  id: string;
  storeId: string;
  /** 勤務スタッフ群のID。この集約より後から入れたので、古い記録には無い */
  workingStaffGroupId?: string;
  /** 制約セットのID。この集約より後から入れたので、古い記録には無い */
  constraintSetId?: string;
  assignments: ShiftAssignmentPlain[];
  requiredStaffing: RequiredStaffingPlain;
  /** 前月の末尾。つないでいない勤務表（と、この機能より前の記録）には無い */
  precedingTail?: PrecedingPeriodTailPlain;
  /** 繁忙日の稼働日キー。設定していない勤務表には無い */
  busyDays?: string[];
};

/**
 * セルに入れる「1つの値」（出勤／休み／未定）。出勤は勤務帯ID で表す。
 * 候補・提案・制約の判定など、1つの値で足りる側が使う。勤務と休みを併せ持つことは表せないので、
 * **セルの中身を表示する・書き換える・写すときは AttendanceSlot を使う**（{@link slotOfCell} で移る）。
 */
export type ShiftCell =
  | { kind: "work"; shiftId: string }
  | { kind: "day-off"; reason?: string }
  | { kind: "undecided" };

/** ShiftCell を JSON 比較可能なキーにする */
export function shiftCellKey(cell: ShiftCell): string {
  if (cell.kind === "work") return `work:${cell.shiftId}`;
  if (cell.kind === "day-off" && cell.reason) return `day-off:${cell.reason}`;
  return cell.kind;
}

export function shiftCellsEqual(a: ShiftCell, b: ShiftCell): boolean {
  return shiftCellKey(a) === shiftCellKey(b);
}

/** 1つの値だけを入れたときの勤怠予定 */
export function slotOfCell(cell: ShiftCell): AttendanceSlot {
  if (cell.kind === "work") return AttendanceSlot.work(cell.shiftId);
  if (cell.kind === "day-off") return AttendanceSlot.dayOff(cell.reason || undefined);
  return AttendanceSlot.empty();
}

export class SchedulingTable {
  constructor(readonly state: SchedulingTableState) {}

  /** 空の勤務表（全セル未定）を作る。必要スタッフ数は省略時は未設定。 */
  static create(params: {
    id: string;
    storeId: string;
    period: SchedulePeriod;
    /** 省略時は勤務表と同じID（勤務表1つにつき群1つなので、別IDにする理由は普通は無い） */
    workingStaffGroupId?: string;
    /** 省略時は勤務表と同じID */
    constraintSetId?: string;
    requiredStaffing?: RequiredStaffing;
  }): SchedulingTable {
    return new SchedulingTable({
      id: params.id,
      storeId: params.storeId,
      period: params.period,
      workingStaffGroupId: params.workingStaffGroupId ?? params.id,
      constraintSetId: params.constraintSetId ?? params.id,
      assignments: [],
      requiredStaffing: params.requiredStaffing ?? RequiredStaffing.empty(),
    });
  }

  get id(): string {
    return this.state.id;
  }

  get storeId(): string {
    return this.state.storeId;
  }

  /** 対象の期 */
  get period(): SchedulePeriod {
    return this.state.period;
  }

  /**
   * この勤務表で働く人たち（勤務スタッフ群）のID。
   *
   * 行が誰なのかは、世界に居るスタッフ全員ではなく**この群**が決める。
   * 群の解決（ID → WorkingStaffGroup）は上位層の仕事。勤務帯を ID で参照するのと同じ形。
   */
  get workingStaffGroupId(): string {
    return this.state.workingStaffGroupId;
  }

  /**
   * この勤務表が満たすべき制約セットのID。
   *
   * 制約セットの解決（ID → ConstraintSet）は上位層の仕事。勤務帯・勤務スタッフ群と同じ形で、
   * 勤務表は中身を持たずに ID で指す。
   */
  get constraintSetId(): string {
    return this.state.constraintSetId;
  }

  // ========== 前月とのつなぎ ==========

  /** 前月の確定版から写し取った末尾（つないでいなければ undefined） */
  get precedingTail(): PrecedingPeriodTail | undefined {
    return this.state.precedingTail;
  }

  /**
   * 前月の末尾をつなぎ替えた新しい勤務表を返す。不変。undefined ならつなぎを外す。
   * 末尾はこの期の起点日の前日で終わっていなければならない（間が空いたらひと続きと言えない）。
   */
  withPrecedingTail(tail: PrecedingPeriodTail | undefined): SchedulingTable {
    if (tail && !tail.directlyPrecedes(this.state.period)) {
      throw new Error(`前の末尾が ${this.state.period.label} の直前で終わっていません`);
    }
    const next = { ...this.state };
    if (tail) next.precedingTail = tail;
    else delete next.precedingTail;
    return new SchedulingTable(next);
  }

  // ========== 稼働日 ==========

  /** この期の全稼働日（起点日から順に）。呼び出し側が触れるよう毎回複製を返す */
  workingDays(): WorkingDay[] {
    return this.state.period.days();
  }

  // ========== 繁忙日 ==========

  /** その稼働日が繁忙日に設定されているか */
  isBusyDay(day: WorkingDay): boolean {
    return this.state.busyDays?.has(day.key) ?? false;
  }

  /** 繁忙日の設定をトグルした新しい勤務表を返す。不変。 */
  toggleBusyDay(day: WorkingDay): SchedulingTable {
    const current = this.state.busyDays ?? new Set<string>();
    const next = new Set(current);
    if (next.has(day.key)) next.delete(day.key);
    else next.add(day.key);
    return new SchedulingTable({
      ...this.state,
      busyDays: next.size > 0 ? next : undefined,
    });
  }

  // ========== 割当 ==========

  get assignments(): ShiftAssignment[] {
    return this.state.assignments;
  }

  /**
   * 割当の索引（セル／日／スタッフ）。初回の問い合わせで作って以後使い回す。
   *
   * 勤務表は不変なので、一度作った索引が古くなることはない。制約チェックは
   * 「全スタッフ×全稼働日」でセルを引くため、線形探索のままだと1回のチェックが
   * O(セル数 × 割当数) になり、候補集合の計算（セルごと・候補ごとにチェックする）で
   * 現実的な速度が出ない。
   */
  private assignmentIndex?: {
    byCell: Map<string, ShiftAssignment>;
    byDay: Map<string, ShiftAssignment[]>;
    byStaff: Map<string, ShiftAssignment[]>;
  };

  private get index(): NonNullable<SchedulingTable["assignmentIndex"]> {
    if (!this.assignmentIndex) {
      const byCell = new Map<string, ShiftAssignment>();
      const byDay = new Map<string, ShiftAssignment[]>();
      const byStaff = new Map<string, ShiftAssignment[]>();
      for (const assignment of this.state.assignments) {
        const dayKey = assignment.day.key;
        byCell.set(`${assignment.staffId}:${dayKey}`, assignment);
        const dayBucket = byDay.get(dayKey);
        if (dayBucket) dayBucket.push(assignment);
        else byDay.set(dayKey, [assignment]);
        const staffBucket = byStaff.get(assignment.staffId);
        if (staffBucket) staffBucket.push(assignment);
        else byStaff.set(assignment.staffId, [assignment]);
      }
      this.assignmentIndex = { byCell, byDay, byStaff };
    }
    return this.assignmentIndex;
  }

  getAssignment(staffId: string, day: WorkingDay): ShiftAssignment | undefined {
    return this.index.byCell.get(`${staffId}:${day.key}`);
  }

  /** 勤務帯を割り当てる（既存割当は上書き）。不変。
   *  勤務帯の妥当性（この勤務表の WorkShiftSet に含まれるか）は上位層の関心事。 */
  assignShift(staffId: string, day: WorkingDay, shiftId: string): SchedulingTable {
    return this.withAssignment(staffId, day, shiftId);
  }

  /** 休みを割り当てる（既存割当は上書き）。不変。 */
  assignDayOff(staffId: string, day: WorkingDay, reason?: string): SchedulingTable {
    return this.withAssignment(staffId, day, DAY_OFF, reason);
  }

  /** 未定にする（明示的に null を立てる）。不変。 */
  markUndecided(staffId: string, day: WorkingDay): SchedulingTable {
    return this.withAssignment(staffId, day, null);
  }

  /** 割当レコードを取り除く（未定に戻る）。不変。 */
  clearAssignment(staffId: string, day: WorkingDay): SchedulingTable {
    const assignments = this.state.assignments.filter(
      (a) => !(a.staffId === staffId && a.day.equals(day))
    );
    return new SchedulingTable({ ...this.state, assignments });
  }

  /**
   * そのスタッフの割当を月内すべて取り除いた新しい勤務表を返す。不変。
   * 変わらなければ自分自身を返す。
   *
   * その人がこの勤務表で働かなくなったときに使う。行が消えても割当が残っていると、
   * フッターの人数集計（{@link countWorkingByShift} / {@link countDayOffOn}）だけが
   * その人を数え続け、表に居ない人が必要人数を満たしているように見える。
   */
  clearStaff(staffId: string): SchedulingTable {
    const assignments = this.state.assignments.filter((a) => a.staffId !== staffId);
    if (assignments.length === this.state.assignments.length) return this;
    return new SchedulingTable({ ...this.state, assignments });
  }

  /**
   * 1セル（スタッフ×稼働日）を、指定の1つの値だけにする。不変（併せ持っていたものは残らない）。
   * - work      : その勤務帯で出勤
   * - day-off   : 休み
   * - undecided : 未定（割当を取り除く）
   */
  setCell(staffId: string, day: WorkingDay, to: ShiftCell): SchedulingTable {
    return this.setSlot(staffId, day, slotOfCell(to));
  }

  private withAssignment(
    staffId: string,
    day: WorkingDay,
    shift: ShiftValue,
    dayOffReason?: string,
  ): SchedulingTable {
    const filtered = this.state.assignments.filter(
      (a) => !(a.staffId === staffId && a.day.equals(day))
    );
    const next = ShiftAssignment.of({ staffId, day, shift, dayOffReason });
    return new SchedulingTable({
      ...this.state,
      assignments: [...filtered, next],
    });
  }

  /**
   * 1セルの勤怠予定を置く。不変。勤務と休日・休暇を両方持つ日（半日休みなど）は
   * ここから入れる。空の勤怠予定を置くと未定に戻る（割当を取り除く）。
   */
  setSlot(staffId: string, day: WorkingDay, slot: AttendanceSlot): SchedulingTable {
    if (slot.isUndecided) return this.clearAssignment(staffId, day);
    const filtered = this.state.assignments.filter(
      (a) => !(a.staffId === staffId && a.day.equals(day))
    );
    return new SchedulingTable({
      ...this.state,
      assignments: [...filtered, new ShiftAssignment({ staffId, day, slot })],
    });
  }

  // ========== 問い合わせ ==========

  /** そのセルの勤怠予定（勤務＋休日・休暇）。割当が無ければ空（未定） */
  slotOf(staffId: string, day: WorkingDay): AttendanceSlot {
    return this.getAssignment(staffId, day)?.slot ?? AttendanceSlot.empty();
  }

  /**
   * そのセルの状態を「1つの値」に畳んで返す。勤務と休みを併せ持つ日は出勤に見える
   * （中身のすべては {@link slotOf}）。
   * 割当レコードが無い場合・null の場合はどちらも "undecided"（未定）。
   * 出勤の場合は勤務帯ID を返す（WorkShift の解決は上位層で行う）。
   */
  statusOf(staffId: string, day: WorkingDay): ShiftCell {
    const assignment = this.getAssignment(staffId, day);
    if (assignment?.isWorking) {
      return { kind: "work", shiftId: assignment.shiftId as string };
    }
    if (assignment?.isDayOff) {
      return assignment.dayOffReason
        ? { kind: "day-off", reason: assignment.dayOffReason }
        : { kind: "day-off" };
    }
    return { kind: "undecided" };
  }

  /** 出勤のときの勤務帯ID を返す（休み・未定なら undefined） */
  getShiftIdFor(staffId: string, day: WorkingDay): string | undefined {
    return this.getAssignment(staffId, day)?.shiftId;
  }

  /** 出勤（いずれかの勤務帯）かどうか */
  isWorking(staffId: string, day: WorkingDay): boolean {
    return this.getAssignment(staffId, day)?.isWorking === true;
  }

  /** 休みかどうか */
  isDayOff(staffId: string, day: WorkingDay): boolean {
    return this.getAssignment(staffId, day)?.isDayOff === true;
  }

  /** 未定（レコード無し or null）かどうか */
  isUndecided(staffId: string, day: WorkingDay): boolean {
    const assignment = this.getAssignment(staffId, day);
    return !assignment || assignment.isUndecided;
  }

  /** その稼働日の全割当 */
  assignmentsOn(day: WorkingDay): ShiftAssignment[] {
    return this.index.byDay.get(day.key) ?? [];
  }

  /** そのスタッフの全割当 */
  assignmentsForStaff(staffId: string): ShiftAssignment[] {
    return this.index.byStaff.get(staffId) ?? [];
  }

  /**
   * その稼働日に、各勤務帯ID で何人が出勤予定かを数える（休み・未定は除く）。
   * 勤務帯の「名前でのグルーピング（早番が同じ名前なら同一とみなす）」は WorkShift の
   * 解決が要るので上位層で行う。ここは勤務帯ID 単位の素の集計に徹する。
   */
  countWorkingByShift(day: WorkingDay): Map<string, number> {
    const counts = new Map<string, number>();
    for (const a of this.assignmentsOn(day)) {
      const shiftId = a.shiftId;
      if (shiftId) counts.set(shiftId, (counts.get(shiftId) ?? 0) + 1);
    }
    return counts;
  }

  /** その稼働日に休みの人数を数える（出勤・未定は除く） */
  countDayOffOn(day: WorkingDay): number {
    return this.assignmentsOn(day).filter((a) => a.isDayOff).length;
  }

  /** そのスタッフの月内の休み日数を数える（出勤・未定は除く） */
  countDayOffForStaff(staffId: string): number {
    return this.assignmentsForStaff(staffId).filter((a) => a.isDayOff).length;
  }

  /**
   * そのスタッフの月内で、指定勤務帯IDのいずれかに入った日数を数える（休み・未定は除く）。
   * 「早番」など名前単位の合算は、呼び出し側で同名の ID 集合を渡して行う。
   */
  countWorkingForStaff(
    staffId: string,
    shiftIds: ReadonlySet<string>
  ): number {
    if (shiftIds.size === 0) return 0;
    return this.assignmentsForStaff(staffId).filter((a) => {
      const id = a.shiftId;
      return id !== undefined && shiftIds.has(id);
    }).length;
  }

  // ========== 必要スタッフ数 ==========

  /** 必要スタッフ数（稼働日×勤務帯名） */
  get requiredStaffing(): RequiredStaffing {
    return this.state.requiredStaffing;
  }

  /** その稼働日・その勤務帯名の必要人数（未設定は0） */
  requiredFor(day: WorkingDay, shiftName: string): number {
    return this.state.requiredStaffing.requiredFor(day, shiftName);
  }

  /**
   * その稼働日・その勤務帯名の必要人数を設定した新しい勤務表を返す。不変。
   * count <= 0 ならその設定を取り除く。
   */
  setRequired(day: WorkingDay, shiftName: string, count: number): SchedulingTable {
    return new SchedulingTable({
      ...this.state,
      requiredStaffing: this.state.requiredStaffing.setRequired(day, shiftName, count),
    });
  }

  /**
   * その勤務帯名の必要人数を、この勤務表の全稼働日にまとめて設定した
   * 新しい勤務表を返す。不変。count <= 0 なら取り除く。
   */
  setRequiredForAllDays(shiftName: string, count: number): SchedulingTable {
    return new SchedulingTable({
      ...this.state,
      requiredStaffing: this.state.requiredStaffing.setRequiredForDays(
        this.workingDays(),
        shiftName,
        count
      ),
    });
  }

  // ========== 制約チェック ==========

  /**
   * 与えられた制約すべてでこの勤務表をチェックし、違反箇所を返す。
   * 純粋・不変（state は変えない）。変更のたびに呼び直して再計算する想定。
   * 制約は勤務表に保存せず、呼び出し側（feature 層）が注入する。
   */
  checkConstraints(constraints: ScheduleConstraint[]): ConstraintViolation[] {
    return constraints.flatMap((c) => c.check(this));
  }

  // ========== シリアライズ ==========

  toPlain(): SchedulingTablePlain {
    return {
      id: this.state.id,
      storeId: this.state.storeId,
      // 暦月の期は前と同じ year/month で書く（ホテルの勤務表の内容ハッシュを変えない）
      ...periodFieldsOf(this.state.period),
      workingStaffGroupId: this.state.workingStaffGroupId,
      constraintSetId: this.state.constraintSetId,
      assignments: this.state.assignments.map((a) => a.toPlain()),
      requiredStaffing: this.state.requiredStaffing.toPlain(),
      // つないでいない勤務表にキーを足さない（足すと既存の世界の内容ハッシュが変わり、
      // 同じ状態へ戻ったときに元のノードへ戻れなくなる）
      ...(this.state.precedingTail
        ? { precedingTail: this.state.precedingTail.toPlain() }
        : {}),
      ...(this.state.busyDays && this.state.busyDays.size > 0
        ? { busyDays: [...this.state.busyDays] }
        : {}),
    };
  }

  static fromPlain(plain: SchedulingTablePlain): SchedulingTable {
    return new SchedulingTable({
      id: plain.id,
      storeId: plain.storeId,
      period: periodFromFields(plain),
      // 勤務スタッフ群／制約セットより前に保存された勤務表は、自分と同じIDのものを指す
      // （作成時の既定と同じ）
      workingStaffGroupId: plain.workingStaffGroupId ?? plain.id,
      constraintSetId: plain.constraintSetId ?? plain.id,
      assignments: plain.assignments.map((a) => ShiftAssignment.fromPlain(a)),
      requiredStaffing: RequiredStaffing.fromPlain(plain.requiredStaffing),
      ...(plain.precedingTail
        ? { precedingTail: PrecedingPeriodTail.fromPlain(plain.precedingTail) }
        : {}),
      ...(plain.busyDays && plain.busyDays.length > 0
        ? { busyDays: new Set(plain.busyDays) }
        : {}),
    });
  }
}
