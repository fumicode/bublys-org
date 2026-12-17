/**
 * DutyTypeSet — 勤務区分セット（勤務区分の集約）
 *
 * 2通りの使われ方:
 *   - グローバルのテンプレート（id = 固定ID）
 *   - 勤務表ごとの独自セット（id = scheduleId）
 *
 * 勤務帯も休暇も不在勤務もすべて DutyType で表す統一モデル。
 *
 * state は DutyType をインスタンスで保持する。
 * シリアライズ用に DutyTypeSetPlain を別途定義し、toPlain() / fromPlain() で橋渡しする。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
import { DutyType, type DutyTypePlain, type TallyContribution } from "./DutyType.js";

export type DutyTypeSetState = {
  id: string;
  types: DutyType[];
};

export type DutyTypeSetPlain = {
  id: string;
  types: DutyTypePlain[];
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

  changeInputKey(typeId: string, inputKey: string): DutyTypeSet {
    return this.mapType(typeId, (t) => t.changeInputKey(inputKey));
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
      types: this.state.types.map((t) => t.toPlain()),
    };
  }

  static fromPlain(plain: DutyTypeSetPlain): DutyTypeSet {
    return new DutyTypeSet({
      id: plain.id,
      types: plain.types.map((t) => DutyType.fromPlain(withDefaultInputKey(t))),
    });
  }
}

/**
 * 入力キーをまだ決めていない勤務区分（入力キーができる前に保存されたデータ）に、既定の入力キーを補う。
 * 既定は病院版プリセットの同じ id の勤務区分のもの（出所はプリセット1箇所）。
 * 無しと決めたもの（空文字）や、プリセットに無い勤務区分はそのまま。
 */
function withDefaultInputKey(state: DutyTypePlain): DutyTypePlain {
  if (state.inputKey !== undefined) return state;
  const inputKey = defaultInputKeys().get(state.id);
  return inputKey ? { ...state, inputKey } : state;
}

let defaultInputKeysCache: Map<string, string> | undefined;
function defaultInputKeys(): Map<string, string> {
  defaultInputKeysCache ??= new Map(
    createHospitalDutyTypeSet("")
      .types.filter((t) => t.inputKey !== "")
      .map((t) => [t.id, t.inputKey]),
  );
  return defaultInputKeysCache;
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

/**
 * 病院用の既定の勤務区分セット（8A病棟ベース）
 *
 * 出所: tmp/基本勤務時間構造_時間帯バー表.xlsx
 * start/end は全体スパン（開始1〜終了2）、breakMinutes は休憩。
 * 実働 = (end - start) - break。
 *
 * **入力キーは全部の勤務区分に付ける**（キーだけで勤務表を埋められるように）。付け方:
 *   1. 記号がそのまま打てるなら、その記号（"//" / "AM"）。形の似た半角記号があればそれ
 *      （← は "<"、▲ は "^"、／ は "/"）。リーダーは重ねる（"<<"）、変則3は末尾に 3（"<3"）
 *   2. 打てない記号（漢字など）は、読みのローマ字を短く（早＝"ha"、当＝"to"、年休＝"nen"）。
 *      午前・午後の半日は、記号と同じ側に "/" を付ける（/半＝"/han"、半/＝"han/"）
 *   3. 数字だけにはしない（数字だけの打ち込みは開始時刻として読むため。育短1＝"i1"）
 * 大文字小文字は区別しない。
 */
export function createHospitalDutyTypeSet(id: string): DutyTypeSet {
  return DutyTypeSet.of(id, [
    // ════════ 日勤系 ════════
    DutyType.of("day", "日勤", "", {
      inputKey: "n",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 17, minute: 0 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("leader", "リーダー", "L", {
      inputKey: "l",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 17, minute: 0 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("deputy", "代理", "ダ", {
      inputKey: "da",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 17, minute: 0 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),

    // ════════ 早出系 ════════
    DutyType.of("early", "早出", "早", {
      inputKey: "ha",
      present: true,
      start: { hour: 7, minute: 40 }, end: { hour: 16, minute: 10 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("early-half-leave", "早出半休", "早休", {
      inputKey: "hak",
      present: true,
      start: { hour: 7, minute: 40 }, end: { hour: 11, minute: 40 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),
    DutyType.of("early-half", "早出半日", "▲", {
      inputKey: "^",
      present: true,
      start: { hour: 7, minute: 30 }, end: { hour: 11, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
      aliases: ["△"],
    }),

    // ════════ 中勤（遅出） ════════
    DutyType.of("mid", "中間勤務", "中", {
      inputKey: "chu",
      present: true,
      start: { hour: 12, minute: 0 }, end: { hour: 20, minute: 30 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),

    // ════════ 三交代夜勤 ════════
    DutyType.of("p-night", "準夜", "←", {
      inputKey: "<",
      present: true,
      start: { hour: 16, minute: 0 }, end: { hour: 24, minute: 30 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.P_NIGHT)],
      tags: ["三交代"],
    }),
    DutyType.of("p-night-leader", "準夜リーダー", "⬅", {
      inputKey: "<<",
      present: true,
      start: { hour: 16, minute: 0 }, end: { hour: 24, minute: 30 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.P_NIGHT)],
      tags: ["三交代", "リーダー"],
    }),
    DutyType.of("d-night", "深夜", "→", {
      inputKey: ">",
      present: true,
      start: { hour: 0, minute: 20 }, end: { hour: 8, minute: 50 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.D_NIGHT)],
      tags: ["三交代"],
    }),
    DutyType.of("d-night-leader", "深夜リーダー", "➡", {
      inputKey: ">>",
      present: true,
      start: { hour: 0, minute: 20 }, end: { hour: 8, minute: 50 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.D_NIGHT)],
      tags: ["三交代", "リーダー"],
    }),

    // ════════ 変則二交代夜勤 ════════
    DutyType.of("p-night-irregular", "準夜変則3", "＜", {
      inputKey: "<3",
      present: true,
      start: { hour: 20, minute: 30 }, end: { hour: 24, minute: 20 },
      tallyContributions: [tally(HOSPITAL_TALLY.P_NIGHT)],
      tags: ["変則"],
    }),
    DutyType.of("p-night-irregular-leader", "準夜変則3リーダー", "≪", {
      inputKey: "<<3",
      present: true,
      start: { hour: 20, minute: 30 }, end: { hour: 24, minute: 20 },
      tallyContributions: [tally(HOSPITAL_TALLY.P_NIGHT)],
      tags: ["変則", "リーダー"],
    }),
    DutyType.of("d-night-irregular", "深夜変則3", "＞", {
      inputKey: ">3",
      present: true,
      start: { hour: 0, minute: 20 }, end: { hour: 8, minute: 50 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.D_NIGHT)],
      tags: ["変則"],
    }),
    DutyType.of("d-night-irregular-leader", "深夜変則3リーダー", "≫", {
      inputKey: ">>3",
      present: true,
      start: { hour: 0, minute: 20 }, end: { hour: 8, minute: 50 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.D_NIGHT)],
      tags: ["変則", "リーダー"],
    }),

    // ════════ 当直系 ════════
    DutyType.of("on-call", "当直", "当", {
      inputKey: "to",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 17, minute: 0 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
    }),
    DutyType.of("post-on-call", "当直明", "明", {
      inputKey: "ake",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 12, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),

    // ════════ 半日（午前/午後） ════════
    DutyType.of("am-half", "AM", "AM", {
      inputKey: "am",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 12, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
      aliases: ["半代"],
    }),
    DutyType.of("pm-half", "PM", "PM", {
      inputKey: "pm",
      present: true,
      start: { hour: 13, minute: 0 }, end: { hour: 17, minute: 0 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
      aliases: ["半/"],
    }),

    // ════════ 部分休業 ════════
    DutyType.of("partial-leave-1", "部分休業1", "部1", {
      inputKey: "bu1",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 16, minute: 30 },
      breakMinutes: 45,
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT)],
      aliases: ["部1/"],
    }),

    // ════════ 育児短時間 ════════
    DutyType.of("childcare-1", "育短1", "1", {
      inputKey: "i1",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 12, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),
    DutyType.of("childcare-2", "育短2", "2", {
      inputKey: "i2",
      present: true,
      start: { hour: 12, minute: 0 }, end: { hour: 16, minute: 0 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),
    DutyType.of("childcare-4", "育短4", "4", {
      inputKey: "i4",
      present: true,
      start: { hour: 8, minute: 30 }, end: { hour: 13, minute: 30 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),
    DutyType.of("childcare-5", "育短5", "5", {
      inputKey: "i5",
      present: true,
      start: { hour: 12, minute: 0 }, end: { hour: 17, minute: 0 },
      tallyContributions: [tally(HOSPITAL_TALLY.DAY_SHIFT, 0.5)],
    }),

    // ════════ 不在勤務系（業務だが職場にいない） ════════
    DutyType.of("training", "研修", "研", { inputKey: "ken", present: false }),

    // ════════ 休暇系（全日） ════════
    DutyType.of("weekly", "週休", "／", {
      inputKey: "/",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 1.0, false)],
      aliases: ["週"],
    }),
    DutyType.of("non-working", "非勤務日", "//", {
      inputKey: "//",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 1.0, false)],
    }),
    DutyType.of("holiday", "祝日", "祝", {
      inputKey: "shu",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.HOLIDAY, 1.0, false)],
      aliases: ["祝日"],
    }),
    DutyType.of("annual-leave", "年休", "Φ", {
      inputKey: "nen",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 1.0, false)],
      aliases: ["年"],
    }),
    DutyType.of("substitute", "代休指定", "代", {
      inputKey: "dai",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 1.0, false)],
      aliases: ["代指"],
    }),
    DutyType.of("substitute-2", "代休指Ⅱ", "代Ⅱ", {
      inputKey: "dai2",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 1.0, false)],
    }),
    DutyType.of("special-leave", "特別休暇", "特", {
      inputKey: "toku",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 1.0, false)],
    }),

    // ════════ 休暇系（半日） ════════
    DutyType.of("am-annual-leave", "AM年休", "AM年", {
      inputKey: "amnen",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
    DutyType.of("pm-annual-leave", "PM年休", "PM年", {
      inputKey: "pmnen",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
    DutyType.of("am-substitute", "半日代休", "/半", {
      inputKey: "/han",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 0.5, false)],
    }),
    DutyType.of("pm-substitute", "半日代休", "半/", {
      inputKey: "han/",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.WEEKLY_REST, 0.5, false)],
    }),
    DutyType.of("am-half-leave", "半日休暇", "/休", {
      inputKey: "/kyu",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
    DutyType.of("pm-half-leave", "半日休暇", "休/", {
      inputKey: "kyu/",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
    DutyType.of("am-special-leave", "午前特休", "特/", {
      inputKey: "toku/",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
    DutyType.of("pm-special-leave", "午後特休", "/特", {
      inputKey: "/toku",
      present: false,
      tallyContributions: [tally(HOSPITAL_TALLY.LEAVE, 0.5, false)],
    }),
  ]);
}
