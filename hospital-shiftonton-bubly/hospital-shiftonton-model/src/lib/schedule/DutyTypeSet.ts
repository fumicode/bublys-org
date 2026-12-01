/**
 * DutyTypeSet — 勤務区分セット（勤務区分の集約）
 *
 * WorkShiftSet と同じパターン:
 *   - グローバルのテンプレート（id = 固定ID）
 *   - 勤務表ごとの独自セット（id = scheduleId）
 *
 * 行政版では WorkShiftSet の代わりにこれ1つで全セル項目を管理する。
 * ホテル版には影響しない。
 *
 * state は DutyType をインスタンスで保持する。
 * シリアライズ用に DutyTypeSetPlain を別途定義し、toPlain() / fromPlain() で橋渡しする。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
import { DutyType, type DutyTypeState, type TallyContribution } from "./DutyType.js";

export type DutyTypeSetState = {
  id: string;
  types: DutyType[];
};

export type DutyTypeSetPlain = {
  id: string;
  types: DutyTypeState[];
};

export class DutyTypeSet {
  constructor(readonly state: DutyTypeSetState) {}

  static of(id: string, types: DutyType[]): DutyTypeSet {
    return new DutyTypeSet({ id, types: [...types] });
  }

  get id(): string {
    return this.state.id;
  }

  get types(): readonly DutyType[] {
    return this.state.types;
  }

  findById(id: string): DutyType | undefined {
    return this.state.types.find((t) => t.id === id);
  }

  /** shortName で検索（Excel 記号の解決に使う） */
  findByShortName(shortName: string): DutyType | undefined {
    return this.state.types.find((t) => t.shortName === shortName);
  }

  /** 在席する勤務区分だけ返す（勤務帯の選択肢に使う） */
  presentTypes(): DutyType[] {
    return this.state.types.filter((t) => t.present);
  }

  /** 不在の勤務区分だけ返す（休暇・不在勤務の選択肢に使う） */
  absentTypes(): DutyType[] {
    return this.state.types.filter((t) => !t.present);
  }

  // ── 更新 ──

  addType(type: DutyType): DutyTypeSet {
    return new DutyTypeSet({ ...this.state, types: [...this.state.types, type] });
  }

  remove(typeId: string): DutyTypeSet {
    return new DutyTypeSet({
      ...this.state,
      types: this.state.types.filter((t) => t.id !== typeId),
    });
  }

  /** id を差し替えた新しいセットを返す。グローバル→勤務表コピー用 */
  withId(newId: string): DutyTypeSet {
    return new DutyTypeSet({ id: newId, types: [...this.state.types] });
  }

  private mapType(id: string, fn: (t: DutyType) => DutyType): DutyTypeSet {
    return new DutyTypeSet({
      ...this.state,
      types: this.state.types.map((t) => (t.id === id ? fn(t) : t)),
    });
  }

  rename(typeId: string, name: string): DutyTypeSet {
    return this.mapType(typeId, (t) => t.rename(name));
  }

  changeShortName(typeId: string, shortName: string): DutyTypeSet {
    return this.mapType(typeId, (t) => t.changeShortName(shortName));
  }

  changeStart(typeId: string, start: { hour: number; minute?: number } | undefined): DutyTypeSet {
    return this.mapType(typeId, (t) => t.changeStart(start));
  }

  changeEnd(typeId: string, end: { hour: number; minute?: number } | undefined): DutyTypeSet {
    return this.mapType(typeId, (t) => t.changeEnd(end));
  }

  changePresent(typeId: string, present: boolean): DutyTypeSet {
    return this.mapType(typeId, (t) => t.changePresent(present));
  }

  changeTallyContributions(typeId: string, contributions: TallyContribution[]): DutyTypeSet {
    return this.mapType(typeId, (t) => t.changeTallyContributions(contributions));
  }

  // ── シリアライズ ──

  toPlain(): DutyTypeSetPlain {
    return {
      id: this.state.id,
      types: this.state.types.map((t) => t.state),
    };
  }

  static fromPlain(plain: DutyTypeSetPlain): DutyTypeSet {
    return new DutyTypeSet({
      id: plain.id,
      types: plain.types.map((t) => new DutyType(t)),
    });
  }
}

// ========== 行政版プリセット ==========

/** 行政用の集計カテゴリ定数 */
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

/** 行政用の既定の勤務区分セット */
export function createGovernmentDutyTypeSet(id: string): DutyTypeSet {
  return DutyTypeSet.of(id, [
    // ── 勤務系（職場にいる） ──
    DutyType.of("shift-A", "A勤務", "A", {
      present: true,
      start: { hour: 8, minute: 0 },
      end: { hour: 16, minute: 45 },
    }),
    DutyType.of("shift-B", "B勤務", "B", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
    }),
    DutyType.of("shift-E", "E勤務", "E", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
    }),
    DutyType.of("shift-H", "H勤務", "H", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
      tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)],
    }),
    DutyType.of("shift-h", "h勤務", "h", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 15 },
      tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)],
    }),
    // 会計年度任用（時短勤務帯）
    DutyType.of("shift-①", "①勤務", "①", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 15, minute: 30 },
    }),
    DutyType.of("shift-②", "②勤務", "②", {
      present: true,
      start: { hour: 9, minute: 0 },
      end: { hour: 16, minute: 0 },
    }),
    DutyType.of("shift-③", "③勤務", "③", {
      present: true,
      start: { hour: 10, minute: 15 },
      end: { hour: 17, minute: 15 },
    }),
    DutyType.of("shift-④", "④勤務", "④", {
      present: true,
      start: { hour: 10, minute: 0 },
    }),
    DutyType.of("shift-⑤", "⑤勤務", "⑤", {
      present: true,
      start: { hour: 10, minute: 30 },
    }),
    DutyType.of("shift-⑥", "⑥勤務", "⑥", {
      present: true,
      start: { hour: 9, minute: 0 },
      end: { hour: 16, minute: 0 },
    }),
    DutyType.of("shift-⑦", "⑦勤務", "⑦", {
      present: true,
      start: { hour: 10, minute: 0 },
      end: { hour: 17, minute: 0 },
    }),

    // ── 不在勤務系（業務だが職場にいない） ──
    DutyType.of("training", "研修", "研", { present: false }),
    DutyType.of("business-trip", "出張", "出", { present: false }),

    // ── 休暇系（全日） ──
    DutyType.of("weekly", "週休", "週", {
      present: false,
      tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)],
    }),
    DutyType.of("holiday", "祝日", "祝", {
      present: false,
      tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)],
    }),
    DutyType.of("annual-leave", "年次有給休暇", "年", {
      present: false,
      tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 1.0, false)],
    }),
    DutyType.of("substitute", "代休", "代", {
      present: false,
      tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)],
    }),
    DutyType.of("exchange", "振替休日", "振", {
      present: false,
    }),
    DutyType.of("summer-leave", "夏季休暇", "夏", {
      present: false,
    }),
    DutyType.of("care-leave", "介護休暇", "介護", {
      present: false,
    }),
    DutyType.of("special-leave", "特別休暇", "特休", {
      present: false,
    }),

    // ── 休暇系（半日） ──
    DutyType.of("am-annual-leave", "AM年休", "AM年", {
      present: false,
      tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)],
    }),
    DutyType.of("pm-annual-leave", "PM年休", "PM年", {
      present: false,
      tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)],
    }),
    DutyType.of("am-exchange", "AM振替", "AM振", {
      present: false,
    }),
    DutyType.of("pm-exchange", "PM振替", "PM振", {
      present: false,
    }),
  ]);
}

// ========== 病院版プリセット ==========

/** 病院用の集計カテゴリ定数 */
export const HOSPITAL_TALLY = {
  DAY_SHIFT: "日勤",
  P_NIGHT: "準夜",
  D_NIGHT: "深夜",
  WEEKLY_REST: "週休",
  HOLIDAY: "祝日",
  LEAVE: "休暇",
} as const;

/** 病院用の既定の勤務区分セット（8A病棟ベース） */
export function createHospitalDutyTypeSet(id: string): DutyTypeSet {
  return DutyTypeSet.of(id, [
    // ── 勤務系（職場にいる） ──
    DutyType.of("day", "日勤", "", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 0 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("early", "早出", "早", {
      present: true,
      start: { hour: 7, minute: 40 },
      end: { hour: 16, minute: 10 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("mid", "中間", "中", {
      present: true,
      start: { hour: 12, minute: 0 },
      end: { hour: 20, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("p-night", "準夜", "←", {
      present: true,
      start: { hour: 20, minute: 30 },
      end: { hour: 24, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.P_NIGHT)],
    }),
    DutyType.of("d-night", "深夜", "→", {
      present: true,
      start: { hour: 0, minute: 20 },
      end: { hour: 8, minute: 50 },
      tallyContributions: [tally(HOSPITAL_TALLY.D_NIGHT)],
    }),
    DutyType.of("early-half", "早出半日", "半早", {
      present: true,
      start: { hour: 7, minute: 30 },
      end: { hour: 11, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),

    // ── 不在勤務系（業務だが職場にいない） ──
    DutyType.of("training", "研修", "研", { present: false }),

    // ── 休暇系（全日） ──
    DutyType.of("weekly", "週休", "週", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 1.0, false)],
    }),
    DutyType.of("holiday", "祝日", "祝", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.HOLIDAY, 1.0, false)],
    }),
    DutyType.of("annual-leave", "年休", "年", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 1.0, false)],
    }),
    DutyType.of("substitute", "代休", "代", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 1.0, false)],
    }),
    DutyType.of("special-leave", "特別休暇", "特", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 1.0, false)],
    }),

    // ── 休暇系（半日） ──
    DutyType.of("am-annual-leave", "AM年休", "AM年", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
    DutyType.of("pm-annual-leave", "PM年休", "PM年", {
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
  ]);
}
