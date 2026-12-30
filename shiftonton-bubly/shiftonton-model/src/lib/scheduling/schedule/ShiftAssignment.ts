/**
 * ShiftAssignment — 勤務割当
 *
 * 「あるスタッフが、ある稼働日に、どうなる予定か」を表す。
 * 予定の中身は勤怠予定（{@link AttendanceSlot}）: 勤務と休日・休暇を両方持てる
 * （半日勤務＋半日休み）。休日・休暇は複数ありうる。どちらも無ければ未定。
 *
 * shift / dayOffReason / isDayOff などは、勤怠予定を「勤務か・休みか・未定か」の
 * 1つに畳んで見せる口（1日に1つだけ入る前提で書かれた側のため）。
 * 勤務と休暇が両方ある日は勤務として見え、休暇は slot から読む。
 *
 * state は稼働日と勤怠予定をインスタンスとして保持する。
 * シリアライズ用に、入れ子まで全部 plain な ShiftAssignmentPlain を別途定義する。
 * 不変。
 */
import { WorkingDay, type WorkingDayState } from "../../period/WorkingDay.js";
import {
  AttendanceSlot,
  GENERIC_DAY_OFF_KIND_ID,
  type AttendanceSlotPlain,
} from "../../attendance/AttendanceSlot.js";

/**
 * 休みを表す専用の値。
 * 勤務帯ID（文字列）とは区別され、null（未定）とも区別される。
 * Redux/persist に乗せられるよう Symbol ではなく文字列定数にしている。
 * 種別を決めていない休みの区分 id（GENERIC_DAY_OFF_KIND_ID）と同じ値。
 */
export const DAY_OFF = GENERIC_DAY_OFF_KIND_ID;
export type DayOff = typeof DAY_OFF;

/** 1つに畳んだ割当の値: 勤務帯ID / 休み / 未定 */
export type ShiftValue = string | DayOff | null;

export type ShiftAssignmentState = {
  staffId: string;
  /** どの稼働日（1日）の割当か。インスタンスで保持する。 */
  day: WorkingDay;
  /** その日の勤怠予定（勤務＋休日・休暇）。インスタンスで保持する。 */
  slot: AttendanceSlot;
};

/** シリアライズ用の完全 plain 形 */
export type ShiftAssignmentPlain = {
  staffId: string;
  day: WorkingDayState;
  /** その日の勤怠予定。保存はいつもこの形 */
  slot?: AttendanceSlotPlain;
  /** @deprecated 古い記録の形（勤務帯ID / 休み / 未定 の1つ）。読むだけで、書かない */
  shift?: ShiftValue;
  /** @deprecated 古い記録の形（休みの種別）。読むだけで、書かない */
  dayOffReason?: string;
};

/** 1つに畳んだ形（勤務帯ID / 休み / 未定 ＋ 休みの種別）を勤怠予定として読む */
export function slotFromShiftValue(shift: ShiftValue, dayOffReason?: string): AttendanceSlot {
  if (shift === null) return AttendanceSlot.empty();
  if (shift === DAY_OFF) return AttendanceSlot.dayOff(dayOffReason || GENERIC_DAY_OFF_KIND_ID);
  return AttendanceSlot.work(shift);
}

export class ShiftAssignment {
  constructor(readonly state: ShiftAssignmentState) {}

  /** 1つに畳んだ値から割当を作る */
  static of(args: {
    staffId: string;
    day: WorkingDay;
    shift: ShiftValue;
    dayOffReason?: string;
  }): ShiftAssignment {
    return new ShiftAssignment({
      staffId: args.staffId,
      day: args.day,
      slot: slotFromShiftValue(args.shift, args.dayOffReason),
    });
  }

  get staffId(): string {
    return this.state.staffId;
  }

  get day(): WorkingDay {
    return this.state.day;
  }

  /** その日の勤怠予定 */
  get slot(): AttendanceSlot {
    return this.state.slot;
  }

  /** 1つに畳んだ値。勤務があれば勤務帯ID、休日・休暇だけなら休み、どちらも無ければ未定 */
  get shift(): ShiftValue {
    const slot = this.state.slot;
    if (slot.workDayRole) return slot.workDayRole.kindId;
    return slot.hasDayOffOrLeave ? DAY_OFF : null;
  }

  /** 丸1日の休みか（勤務が無く、休日・休暇だけがある） */
  get isDayOff(): boolean {
    return this.state.slot.isOffAllDay;
  }

  /** 丸1日の休みの種別（区分の id）。種別なし・複数あるときは先頭／無ければ undefined */
  get dayOffReason(): string | undefined {
    const slot = this.state.slot;
    if (!slot.isOffAllDay) return undefined;
    const first = slot.dayOffsOrLeaves[0];
    return first.isGeneric ? undefined : first.kindId;
  }

  get isUndecided(): boolean {
    return this.state.slot.isUndecided;
  }

  /** 出勤か（休日・休暇を併せ持っていても、勤務があれば出勤） */
  get isWorking(): boolean {
    return this.state.slot.isWorking;
  }

  /** 出勤のときの勤務帯ID（そうでなければ undefined） */
  get shiftId(): string | undefined {
    return this.state.slot.workDayRole?.kindId;
  }

  /** 保存形。どのセルも勤怠予定（slot）の形で書く */
  toPlain(): ShiftAssignmentPlain {
    return {
      staffId: this.state.staffId,
      day: this.state.day.state,
      slot: this.state.slot.toPlain(),
    };
  }

  static fromPlain(plain: ShiftAssignmentPlain): ShiftAssignment {
    return new ShiftAssignment({
      staffId: plain.staffId,
      day: new WorkingDay(plain.day),
      slot: plain.slot
        ? AttendanceSlot.fromPlain(plain.slot)
        : slotFromShiftValue(plain.shift ?? null, plain.dayOffReason),
    });
  }
}
