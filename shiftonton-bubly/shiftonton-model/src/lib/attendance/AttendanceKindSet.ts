/**
 * AttendanceKindSet — 勤怠区分セット（勤怠区分の集約）
 *
 * DutyTypeSet の後継。WorkShiftSet と同じパターン:
 *   - グローバルのテンプレート（id = 固定ID）
 *   - 勤務表ごとの独自セット（id = scheduleId）
 *
 * state は AttendanceKind をインスタンスで保持する。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
import {
  AttendanceKind,
  type AttendanceCategory,
  type AttendanceKindState,
  type TallyContribution,
} from "./AttendanceKind.js";
import { WorkShiftSet, createDefaultWorkShiftSet } from "./WorkShiftSet.js";

export type AttendanceKindSetState = {
  id: string;
  kinds: AttendanceKind[];
};

export type AttendanceKindSetPlain = {
  id: string;
  kinds: AttendanceKindState[];
};

export class AttendanceKindSet {
  constructor(readonly state: AttendanceKindSetState) {}

  static of(id: string, kinds: AttendanceKind[]): AttendanceKindSet {
    return new AttendanceKindSet({ id, kinds: [...kinds] });
  }

  /**
   * 勤務帯セット（古い形）から辞書を組む。勤務帯はそのまま勤務の区分になる。
   * 休日・休暇の区分は持たない（＝休みを種別で指さない辞書）。
   */
  static fromWorkShiftSet(set: WorkShiftSet, id: string = set.id): AttendanceKindSet {
    return new AttendanceKindSet({
      id,
      kinds: set.shifts.map((shift) => AttendanceKind.fromWorkShift(shift)),
    });
  }

  /**
   * 勤務の区分を勤務帯セットとして見せる（開始時刻の昇順・同名まとめは勤務帯セットの決まり）。
   * 勤務帯の一覧はここから導く。別に保存しない。
   */
  workShiftSet(id: string = this.state.id): WorkShiftSet {
    return WorkShiftSet.of(id, this.workKinds().map((kind) => kind.toWorkShift()));
  }

  /** 休日・休暇の区分を持つか。持つ辞書では、休みは区分で指す（素の「休み」を置かない） */
  get namesAbsences(): boolean {
    return this.state.kinds.some((k) => k.category !== "work");
  }

  /** 勤務帯（古い形）を勤務の区分として加える */
  addWorkShift(shift: { id: string; name: string; start: { hour: number; minute?: number } }): AttendanceKindSet {
    return this.add(
      AttendanceKind.of(shift.id, shift.name, "", { category: "work", start: shift.start }),
    );
  }

  get id(): string {
    return this.state.id;
  }

  get kinds(): readonly AttendanceKind[] {
    return this.state.kinds;
  }

  findById(id: string): AttendanceKind | undefined {
    return this.state.kinds.find((k) => k.id === id);
  }

  findByShortName(shortName: string): AttendanceKind | undefined {
    return this.state.kinds.find((k) => k.shortName === shortName);
  }

  /** 勤怠区分のうち勤務（work）だけ返す */
  workKinds(): AttendanceKind[] {
    return this.state.kinds.filter((k) => k.category === "work");
  }

  /** 休日区分だけ返す（制度：週休・祝日など。自動シフトが配置できる） */
  dayOffKinds(): AttendanceKind[] {
    return this.state.kinds.filter((k) => k.category === "dayOff");
  }

  /** 休暇区分だけ返す（権利：年休・代休など。自動シフトは配置しない） */
  leaveKinds(): AttendanceKind[] {
    return this.state.kinds.filter((k) => k.category === "leave");
  }

  /** 在席する勤怠区分（= workKinds）。DutyTypeSet.presentTypes の後継 */
  presentKinds(): AttendanceKind[] {
    return this.workKinds();
  }

  /** 不在の勤怠区分（dayOff + leave）。DutyTypeSet.absentTypes の後継 */
  absentKinds(): AttendanceKind[] {
    return this.state.kinds.filter((k) => k.category !== "work");
  }

  byCategory(category: AttendanceCategory): AttendanceKind[] {
    return this.state.kinds.filter((k) => k.category === category);
  }

  // ── 更新 ──

  add(kind: AttendanceKind): AttendanceKindSet {
    return new AttendanceKindSet({ ...this.state, kinds: [...this.state.kinds, kind] });
  }

  remove(kindId: string): AttendanceKindSet {
    return new AttendanceKindSet({
      ...this.state,
      kinds: this.state.kinds.filter((k) => k.id !== kindId),
    });
  }

  withId(newId: string): AttendanceKindSet {
    return new AttendanceKindSet({ id: newId, kinds: [...this.state.kinds] });
  }

  private mapKind(id: string, fn: (k: AttendanceKind) => AttendanceKind): AttendanceKindSet {
    return new AttendanceKindSet({
      ...this.state,
      kinds: this.state.kinds.map((k) => (k.id === id ? fn(k) : k)),
    });
  }

  rename(kindId: string, name: string): AttendanceKindSet {
    return this.mapKind(kindId, (k) => k.rename(name));
  }

  changeShortName(kindId: string, shortName: string): AttendanceKindSet {
    return this.mapKind(kindId, (k) => k.changeShortName(shortName));
  }

  changeCategory(kindId: string, category: AttendanceCategory): AttendanceKindSet {
    return this.mapKind(kindId, (k) => k.changeCategory(category));
  }

  changeStart(kindId: string, start: { hour: number; minute?: number } | undefined): AttendanceKindSet {
    return this.mapKind(kindId, (k) => k.changeStart(start));
  }

  changeEnd(kindId: string, end: { hour: number; minute?: number } | undefined): AttendanceKindSet {
    return this.mapKind(kindId, (k) => k.changeEnd(end));
  }

  changeTallyContributions(kindId: string, contributions: TallyContribution[]): AttendanceKindSet {
    return this.mapKind(kindId, (k) => k.changeTallyContributions(contributions));
  }

  // ── シリアライズ ──

  toPlain(): AttendanceKindSetPlain {
    return {
      id: this.state.id,
      kinds: this.state.kinds.map((k) => k.state),
    };
  }

  static fromPlain(plain: AttendanceKindSetPlain): AttendanceKindSet {
    return new AttendanceKindSet({
      id: plain.id,
      kinds: plain.kinds.map((k) => new AttendanceKind(k)),
    });
  }
}

// ========== 形態ごとの既定 ==========

/** ホテルの既定の辞書（早番・中番・遅番。休みは種別を持たない） */
export function createDefaultAttendanceKindSet(id: string): AttendanceKindSet {
  return AttendanceKindSet.fromWorkShiftSet(createDefaultWorkShiftSet(id), id);
}

/**
 * 形態の既定の辞書。古い勤務帯セットが残っていれば、勤務の区分はそこから引き継ぎ、
 * 休日・休暇の区分だけ形態の既定で補う。
 */
export function defaultAttendanceKindSetFor(
  formatId: string | undefined,
  id: string,
  legacy?: WorkShiftSet,
): AttendanceKindSet {
  const preset = formatId === "government"
    ? createGovernmentAttendanceKindSet(id)
    : createDefaultAttendanceKindSet(id);
  if (!legacy) return preset;
  return AttendanceKindSet.of(id, [
    ...AttendanceKindSet.fromWorkShiftSet(legacy, id).kinds,
    ...preset.kinds.filter((k) => k.category !== "work"),
  ]);
}

// ========== 行政版プリセット ==========

export const GOV_TALLY = {
  WEEKLY_REST: "週",
  HOLIDAY_SUBSTITUTE: "祝・代",
  ANNUAL_LEAVE: "年休",
} as const;

function tally(
  category: string,
  weight = 1.0,
  countsTowardTotal = true,
): TallyContribution {
  return countsTowardTotal
    ? { category, weight }
    : { category, weight, countsTowardTotal: false };
}

export function createGovernmentAttendanceKindSet(id: string): AttendanceKindSet {
  return AttendanceKindSet.of(id, [
    // ── 勤務（work: 職場にいる） ──
    AttendanceKind.of("shift-A", "A勤務", "A", {
      category: "work",
      start: { hour: 8, minute: 0 },
      end: { hour: 16, minute: 45 },
    }),
    AttendanceKind.of("shift-B", "B勤務", "B", {
      category: "work",
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
    }),
    AttendanceKind.of("shift-E", "E勤務", "E", {
      category: "work",
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
    }),
    AttendanceKind.of("shift-H", "H勤務", "H", {
      category: "work",
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
      tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)],
    }),
    AttendanceKind.of("shift-h", "h勤務", "h", {
      category: "work",
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
      tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)],
    }),
    // 会計年度任用（時短勤務帯）
    AttendanceKind.of("shift-①", "①勤務", "①", {
      category: "work",
      start: { hour: 8, minute: 30 },
      end: { hour: 15, minute: 30 },
    }),
    AttendanceKind.of("shift-②", "②勤務", "②", {
      category: "work",
      start: { hour: 9, minute: 0 },
      end: { hour: 16, minute: 0 },
    }),
    AttendanceKind.of("shift-③", "③勤務", "③", {
      category: "work",
      start: { hour: 10, minute: 15 },
      end: { hour: 17, minute: 15 },
    }),
    AttendanceKind.of("shift-④", "④勤務", "④", {
      category: "work",
      start: { hour: 10, minute: 0 },
    }),
    AttendanceKind.of("shift-⑤", "⑤勤務", "⑤", {
      category: "work",
      start: { hour: 10, minute: 30 },
    }),
    AttendanceKind.of("shift-⑥", "⑥勤務", "⑥", {
      category: "work",
      start: { hour: 9, minute: 0 },
      end: { hour: 16, minute: 0 },
    }),
    AttendanceKind.of("shift-⑦", "⑦勤務", "⑦", {
      category: "work",
      start: { hour: 10, minute: 0 },
      end: { hour: 17, minute: 0 },
    }),

    // ── 休日（dayOff: 制度。自動シフトが配置できる） ──
    AttendanceKind.of("weekly", "週休", "週", {
      category: "dayOff",
      tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)],
    }),
    AttendanceKind.of("holiday", "祝日", "祝", {
      category: "dayOff",
      tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)],
    }),
    AttendanceKind.of("exchange", "振替休日", "振", {
      category: "dayOff",
    }),

    // ── 休暇（leave: 権利。自動シフトは配置しない） ──
    AttendanceKind.of("annual-leave", "年次有給休暇", "年", {
      category: "leave",
      tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 1.0, false)],
    }),
    AttendanceKind.of("substitute", "代休", "代", {
      category: "leave",
      tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)],
    }),
    AttendanceKind.of("summer-leave", "夏季休暇", "夏", {
      category: "leave",
    }),
    AttendanceKind.of("care-leave", "介護休暇", "介護", {
      category: "leave",
    }),
    AttendanceKind.of("special-leave", "特別休暇", "特休", {
      category: "leave",
    }),
    AttendanceKind.of("training", "研修", "研", {
      category: "leave",
    }),
    AttendanceKind.of("business-trip", "出張", "出", {
      category: "leave",
    }),

    // ── 半日休暇（leave） ──
    AttendanceKind.of("am-annual-leave", "AM年休", "AM年", {
      category: "leave",
      start: { hour: 8, minute: 30 },
      end: { hour: 12, minute: 15 },
      tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)],
    }),
    AttendanceKind.of("pm-annual-leave", "PM年休", "PM年", {
      category: "leave",
      start: { hour: 13, minute: 0 },
      end: { hour: 17, minute: 15 },
      tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)],
    }),
    AttendanceKind.of("am-exchange", "AM振替", "AM振", {
      category: "leave",
      start: { hour: 8, minute: 30 },
      end: { hour: 12, minute: 15 },
    }),
    AttendanceKind.of("pm-exchange", "PM振替", "PM振", {
      category: "leave",
      start: { hour: 13, minute: 0 },
      end: { hour: 17, minute: 15 },
    }),
  ]);
}
