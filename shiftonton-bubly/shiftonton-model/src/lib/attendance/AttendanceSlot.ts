/**
 * AttendanceSlot — 勤怠予定（1人×1日のコマに入れるもの）
 *
 * 1日に「勤務」と「休日・休暇」を両方持てる。休日・休暇は複数あってよい。
 *   - 勤務だけ            … ふつうの出勤
 *   - 休日・休暇だけ      … 休み
 *   - 勤務＋休日・休暇    … 半日勤務＋半日年休、午前年休＋午後振替 など
 *   - どちらも無い        … 未定
 *
 * どちらも勤怠区分（AttendanceKind）を id で指す。区分の定義（名前・略号・時間）は
 * 辞書（AttendanceKindSet）が持ち、ここには写さない。
 *
 * 不変。更新メソッドは新しいインスタンスを返す。
 */

/**
 * 種別を決めていない「休み」を指す id。
 * 休みを区分で指さない辞書（ホテル）の休みと、古い記録の理由なしの休みがこれになる。
 */
export const GENERIC_DAY_OFF_KIND_ID = "day-off";

// ========== 勤務日役割 ==========

export type WorkDayRoleValueState = {
  /** 勤務の区分（AttendanceKind.category = "work"）の id */
  kindId: string;
};
export type WorkDayRoleValuePlain = WorkDayRoleValueState;

/** その日に担う勤務。勤務の区分を id で指す */
export class WorkDayRoleValue {
  constructor(readonly state: WorkDayRoleValueState) {}

  static of(kindId: string): WorkDayRoleValue {
    return new WorkDayRoleValue({ kindId });
  }

  get kindId(): string {
    return this.state.kindId;
  }

  equals(other: WorkDayRoleValue | undefined): boolean {
    return other !== undefined && other.kindId === this.kindId;
  }

  toPlain(): WorkDayRoleValuePlain {
    return { kindId: this.state.kindId };
  }

  static fromPlain(plain: WorkDayRoleValuePlain): WorkDayRoleValue {
    return new WorkDayRoleValue({ kindId: plain.kindId });
  }
}

// ========== 休日・休暇 ==========

export type DayOffOrLeaveValueState = {
  /** 休日・休暇の区分（category = "dayOff" | "leave"）の id。種別なしは GENERIC_DAY_OFF_KIND_ID */
  kindId: string;
};
export type DayOffOrLeaveValuePlain = DayOffOrLeaveValueState;

/** その日に取る休日・休暇の1つ。休日・休暇の区分を id で指す */
export class DayOffOrLeaveValue {
  constructor(readonly state: DayOffOrLeaveValueState) {}

  static of(kindId: string = GENERIC_DAY_OFF_KIND_ID): DayOffOrLeaveValue {
    return new DayOffOrLeaveValue({ kindId });
  }

  get kindId(): string {
    return this.state.kindId;
  }

  /** 種別を決めていない休みか */
  get isGeneric(): boolean {
    return this.state.kindId === GENERIC_DAY_OFF_KIND_ID;
  }

  equals(other: DayOffOrLeaveValue): boolean {
    return other.kindId === this.kindId;
  }

  toPlain(): DayOffOrLeaveValuePlain {
    return { kindId: this.state.kindId };
  }

  static fromPlain(plain: DayOffOrLeaveValuePlain): DayOffOrLeaveValue {
    return new DayOffOrLeaveValue({ kindId: plain.kindId });
  }
}

// ========== 勤怠予定 ==========

export type AttendanceSlotState = {
  /** その日の勤務。無ければ出勤しない */
  workDayRole?: WorkDayRoleValue;
  /** その日の休日・休暇（複数ありうる。同じ区分は1つまで） */
  dayOffsOrLeaves: DayOffOrLeaveValue[];
};

export type AttendanceSlotPlain = {
  workDayRole?: WorkDayRoleValuePlain;
  dayOffsOrLeaves: DayOffOrLeaveValuePlain[];
};

export class AttendanceSlot {
  constructor(readonly state: AttendanceSlotState) {}

  /** 未定（勤務も休日・休暇も無い） */
  static empty(): AttendanceSlot {
    return new AttendanceSlot({ dayOffsOrLeaves: [] });
  }

  /** その勤務の区分で出勤 */
  static work(kindId: string): AttendanceSlot {
    return new AttendanceSlot({ workDayRole: WorkDayRoleValue.of(kindId), dayOffsOrLeaves: [] });
  }

  /** その休日・休暇の区分で休み（省略すると種別なしの休み） */
  static dayOff(kindId: string = GENERIC_DAY_OFF_KIND_ID): AttendanceSlot {
    return new AttendanceSlot({ dayOffsOrLeaves: [DayOffOrLeaveValue.of(kindId)] });
  }

  get workDayRole(): WorkDayRoleValue | undefined {
    return this.state.workDayRole;
  }

  get dayOffsOrLeaves(): readonly DayOffOrLeaveValue[] {
    return this.state.dayOffsOrLeaves;
  }

  /** 未定か（勤務も休日・休暇も無い） */
  get isUndecided(): boolean {
    return this.state.workDayRole === undefined && this.state.dayOffsOrLeaves.length === 0;
  }

  /** 出勤するか（休日・休暇を併せ持っていても、勤務があれば出勤） */
  get isWorking(): boolean {
    return this.state.workDayRole !== undefined;
  }

  /** 休日・休暇を1つでも持つか（勤務と併せ持つ場合も含む） */
  get hasDayOffOrLeave(): boolean {
    return this.state.dayOffsOrLeaves.length > 0;
  }

  /** 丸1日の休みか（勤務が無く、休日・休暇だけがある） */
  get isOffAllDay(): boolean {
    return this.state.workDayRole === undefined && this.state.dayOffsOrLeaves.length > 0;
  }

  /** 出勤しつつ休日・休暇も持つか（半日休みなど） */
  get isWorkingWithLeave(): boolean {
    return this.isWorking && this.hasDayOffOrLeave;
  }

  /** 休日・休暇の区分の id（並びは入れた順） */
  dayOffOrLeaveKindIds(): string[] {
    return this.state.dayOffsOrLeaves.map((v) => v.kindId);
  }

  /** このコマが指しているすべての区分の id（勤務 → 休日・休暇の順） */
  kindIds(): string[] {
    return [
      ...(this.state.workDayRole ? [this.state.workDayRole.kindId] : []),
      ...this.dayOffOrLeaveKindIds(),
    ];
  }

  hasDayOffOrLeaveOf(kindId: string): boolean {
    return this.state.dayOffsOrLeaves.some((v) => v.kindId === kindId);
  }

  /** 勤務を置く・替える（undefined で勤務を外す）。休日・休暇はそのまま */
  withWorkDayRole(kindId: string | undefined): AttendanceSlot {
    return new AttendanceSlot({
      dayOffsOrLeaves: this.state.dayOffsOrLeaves,
      ...(kindId !== undefined ? { workDayRole: WorkDayRoleValue.of(kindId) } : {}),
    });
  }

  /** 休日・休暇を1つ足す（同じ区分が既にあれば何もしない）。勤務はそのまま */
  addDayOffOrLeave(kindId: string = GENERIC_DAY_OFF_KIND_ID): AttendanceSlot {
    if (this.hasDayOffOrLeaveOf(kindId)) return this;
    return new AttendanceSlot({
      ...this.state,
      dayOffsOrLeaves: [...this.state.dayOffsOrLeaves, DayOffOrLeaveValue.of(kindId)],
    });
  }

  /** 休日・休暇を1つ外す。勤務はそのまま */
  removeDayOffOrLeave(kindId: string): AttendanceSlot {
    if (!this.hasDayOffOrLeaveOf(kindId)) return this;
    return new AttendanceSlot({
      ...this.state,
      dayOffsOrLeaves: this.state.dayOffsOrLeaves.filter((v) => v.kindId !== kindId),
    });
  }

  /** 休日・休暇をすべて外す。勤務はそのまま */
  withoutDayOffsOrLeaves(): AttendanceSlot {
    if (!this.hasDayOffOrLeave) return this;
    return new AttendanceSlot({ ...this.state, dayOffsOrLeaves: [] });
  }

  /**
   * もう1つの勤怠予定を重ねる。勤務は1つなので相手の勤務に替わり、休日・休暇は足される。
   * 相手に勤務が無ければ、いまの勤務は残る。
   */
  merge(other: AttendanceSlot): AttendanceSlot {
    const role = other.workDayRole;
    const base = role ? this.withWorkDayRole(role.kindId) : this;
    return other.dayOffOrLeaveKindIds().reduce((slot, id) => slot.addDayOffOrLeave(id), base);
  }

  /** もう1つの勤怠予定に入っているものだけを外す。ほかは残る（違う勤務は外さない） */
  without(other: AttendanceSlot): AttendanceSlot {
    const role = other.workDayRole;
    const base = role && role.equals(this.workDayRole) ? this.withWorkDayRole(undefined) : this;
    return other.dayOffOrLeaveKindIds().reduce((slot, id) => slot.removeDayOffOrLeave(id), base);
  }

  /** もう1つの勤怠予定に入っているものを、すべて持っているか */
  includes(other: AttendanceSlot): boolean {
    const role = other.workDayRole;
    if (role && !role.equals(this.workDayRole)) return false;
    return other.dayOffOrLeaveKindIds().every((id) => this.hasDayOffOrLeaveOf(id));
  }

  /** 中身を表すキー（同じ中身なら同じ文字） */
  get key(): string {
    return `${this.state.workDayRole?.kindId ?? ""}/${this.dayOffOrLeaveKindIds().join("+")}`;
  }

  equals(other: AttendanceSlot): boolean {
    const a = this.state.workDayRole;
    const b = other.state.workDayRole;
    if ((a === undefined) !== (b === undefined)) return false;
    if (a !== undefined && !a.equals(b)) return false;
    const mine = this.dayOffOrLeaveKindIds();
    const theirs = other.dayOffOrLeaveKindIds();
    return mine.length === theirs.length && mine.every((id, i) => id === theirs[i]);
  }

  toPlain(): AttendanceSlotPlain {
    return {
      ...(this.state.workDayRole ? { workDayRole: this.state.workDayRole.toPlain() } : {}),
      dayOffsOrLeaves: this.state.dayOffsOrLeaves.map((v) => v.toPlain()),
    };
  }

  static fromPlain(plain: AttendanceSlotPlain): AttendanceSlot {
    return new AttendanceSlot({
      ...(plain.workDayRole ? { workDayRole: WorkDayRoleValue.fromPlain(plain.workDayRole) } : {}),
      dayOffsOrLeaves: (plain.dayOffsOrLeaves ?? []).map((v) => DayOffOrLeaveValue.fromPlain(v)),
    });
  }
}
