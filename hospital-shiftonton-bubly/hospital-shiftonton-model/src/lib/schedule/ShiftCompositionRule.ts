/**
 * ShiftCompositionRule — 勤務帯構成ルール
 *
 * 「集計カテゴリ X の勤務帯の内訳として、タグ A が最低 n1 人、タグ B が最低 n2 人…」
 * という、1日の勤務帯の構成に対する制約を宣言的に表す。
 *
 *   - 準夜帯構成 = (tallyCategory="準夜", requirements=[
 *       { tag: "三交代", minCount: 1 },
 *       { tag: "変則",   minCount: 1 },
 *       { tag: "リーダー", minCount: 1 },
 *     ])
 *
 * ShiftLeaderRule が「この人たちのうち誰かがこの勤務帯に入ること」（人が主語）なのに対し、
 * こちらは「この時間帯の内訳にこのタグの勤務が含まれること」（勤務帯の構成が主語）。
 */
import type { DutyType } from "./DutyType.js";
import type { WorkingDay } from "./WorkingDay.js";
import type { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";

/** タグ条件1つ（例: { tag: "三交代", minCount: 1 }） */
export type TagRequirement = {
  tag: string;
  minCount?: number;
};

export type ShiftCompositionRuleState = {
  /** 一意キー（例: "p-night-composition"） */
  key: string;
  /** 表示ラベル（例: "準夜帯構成"） */
  label: string;
  /** 対象の集計カテゴリ（例: "準夜"）。DutyType の tallyContributions.category で判定 */
  tallyCategory: string;
  /** このカテゴリに求めるタグ条件のリスト */
  requirements: TagRequirement[];
};

/** タグ条件1つの充足結果 */
export type TagRequirementResult = {
  tag: string;
  minCount: number;
  actual: number;
  satisfied: boolean;
};

export class ShiftCompositionRule {
  constructor(readonly state: ShiftCompositionRuleState) {}

  get key(): string {
    return this.state.key;
  }

  get label(): string {
    return this.state.label;
  }

  get tallyCategory(): string {
    return this.state.tallyCategory;
  }

  get requirements(): readonly TagRequirement[] {
    return this.state.requirements;
  }

  /**
   * DutyType がこのルールのカテゴリに属し、指定タグを持つか。
   * タグを指定しなければ、カテゴリに属するかだけを返す。
   */
  matchesDutyType(dt: DutyType, tag?: string): boolean {
    const contributesToCategory = dt.tallyContributions.some(
      (c) => c.category === this.state.tallyCategory
    );
    if (!contributesToCategory) return false;
    return tag === undefined || dt.hasTag(tag);
  }

  /**
   * その稼働日のタグ別カウントを返す。
   * dutyTypes は shiftId → DutyType の解決用マップ。
   */
  countsByTagOnDay(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
    dutyTypes: ReadonlyMap<string, DutyType>
  ): Map<string, number> {
    const counts = new Map<string, number>();
    for (const req of this.state.requirements) {
      counts.set(req.tag, 0);
    }
    for (const a of schedule.assignmentsOn(day)) {
      if (!a.isWorking || a.shiftId === undefined) continue;
      const dt = dutyTypes.get(a.shiftId);
      if (dt === undefined) continue;
      if (!dt.tallyContributions.some((c) => c.category === this.state.tallyCategory)) continue;
      for (const req of this.state.requirements) {
        if (dt.hasTag(req.tag)) {
          counts.set(req.tag, (counts.get(req.tag) ?? 0) + 1);
        }
      }
    }
    return counts;
  }

  /** 各タグ条件の充足結果を返す */
  checkOnDay(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
    dutyTypes: ReadonlyMap<string, DutyType>
  ): TagRequirementResult[] {
    const counts = this.countsByTagOnDay(schedule, day, dutyTypes);
    return this.state.requirements.map((req) => {
      const min = req.minCount ?? 1;
      const actual = counts.get(req.tag) ?? 0;
      return { tag: req.tag, minCount: min, actual, satisfied: actual >= min };
    });
  }

  /** その稼働日に全条件が充足しているか */
  isSatisfiedOn(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
    dutyTypes: ReadonlyMap<string, DutyType>
  ): boolean {
    return this.checkOnDay(schedule, day, dutyTypes).every((r) => r.satisfied);
  }

  /** 不充足のタグ条件だけを返す（全充足なら空配列） */
  unsatisfiedOn(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
    dutyTypes: ReadonlyMap<string, DutyType>
  ): TagRequirementResult[] {
    return this.checkOnDay(schedule, day, dutyTypes).filter((r) => !r.satisfied);
  }

  // ========== 更新 ==========

  withLabel(label: string): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, label });
  }

  withRequirements(requirements: TagRequirement[]): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, requirements });
  }
}
