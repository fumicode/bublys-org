/**
 * ShiftCompositionRule — 勤務帯構成ルール
 *
 * 「この帯の内訳として、役割 A が最低 n1 人、役割 B が最低 n2 人…」
 * という、1日の勤務帯の構成に対する制約を宣言的に表す。
 *
 * どの勤務帯がどの役割に属するかは、DutyType 側のタグではなく、
 * このルールが持つ placements（配置）で定義する。
 * UIでは横並びの円（ベン図）に勤務帯バブリをドラッグ＆ドロップして配置し、
 * 置いた場所そのものが定義になる。
 *
 *   - 準夜帯構成 = (roles=[三交代≥1, 変則≥1, リーダー≥1], placements=[
 *       { dutyTypeId: "p-night", roles: ["三交代"] },
 *       { dutyTypeId: "p-night-leader", roles: ["三交代", "リーダー"] },
 *       ...
 *     ])
 */
import type { WorkingDay } from "./WorkingDay.js";
import type { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";

/** 役割1つの要件（例: { role: "三交代", minCount: 1 }） */
export type RoleRequirement = {
  role: string;
  minCount?: number;
};

/** 勤務帯がどの円（役割）に属するかの配置 */
export type DutyTypePlacement = {
  dutyTypeId: string;
  roles: string[];
};

export type ShiftCompositionRuleState = {
  /** 一意キー（例: "p-night-composition"） */
  key: string;
  /** 表示ラベル（例: "準夜帯構成"） */
  label: string;
  /** 役割ごとの要件（円の定義） */
  roles: RoleRequirement[];
  /** 勤務帯がどの役割に属するか（UIでの配置結果） */
  placements: DutyTypePlacement[];
};

/** 役割1つの充足結果 */
export type RoleRequirementResult = {
  role: string;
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

  get roles(): readonly RoleRequirement[] {
    return this.state.roles;
  }

  get placements(): readonly DutyTypePlacement[] {
    return this.state.placements;
  }

  /**
   * 指定した勤務帯がこのルールの配置に含まれるか。
   * role を指定すれば、その役割にも属しているかを見る。
   */
  includesDutyType(dutyTypeId: string, role?: string): boolean {
    const placement = this.state.placements.find(
      (p) => p.dutyTypeId === dutyTypeId
    );
    if (!placement) return false;
    return role === undefined || placement.roles.includes(role);
  }

  /** このルールの配置に含まれる全 dutyTypeId */
  get placedDutyTypeIds(): readonly string[] {
    return this.state.placements.map((p) => p.dutyTypeId);
  }

  /** 指定した役割に属する dutyTypeId の一覧 */
  dutyTypeIdsForRole(role: string): string[] {
    return this.state.placements
      .filter((p) => p.roles.includes(role))
      .map((p) => p.dutyTypeId);
  }

  /**
   * その稼働日の役割別カウントを返す。
   */
  countsByRoleOnDay(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): Map<string, number> {
    const counts = new Map<string, number>();
    for (const req of this.state.roles) {
      counts.set(req.role, 0);
    }

    const placementByDutyTypeId = new Map(
      this.state.placements.map((p) => [p.dutyTypeId, p])
    );

    for (const a of schedule.assignmentsOn(day)) {
      if (!a.isWorking || a.shiftId === undefined) continue;
      const placement = placementByDutyTypeId.get(a.shiftId);
      if (!placement) continue;
      for (const role of placement.roles) {
        if (counts.has(role)) {
          counts.set(role, (counts.get(role) ?? 0) + 1);
        }
      }
    }
    return counts;
  }

  /** 各役割の充足結果を返す */
  checkOnDay(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): RoleRequirementResult[] {
    const counts = this.countsByRoleOnDay(schedule, day);
    return this.state.roles.map((req) => {
      const min = req.minCount ?? 1;
      const actual = counts.get(req.role) ?? 0;
      return { role: req.role, minCount: min, actual, satisfied: actual >= min };
    });
  }

  /** その稼働日に全条件が充足しているか */
  isSatisfiedOn(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): boolean {
    return this.checkOnDay(schedule, day).every((r) => r.satisfied);
  }

  /** 不充足の役割だけを返す（全充足なら空配列） */
  unsatisfiedOn(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): RoleRequirementResult[] {
    return this.checkOnDay(schedule, day).filter((r) => !r.satisfied);
  }

  // ========== 更新 ==========

  withLabel(label: string): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, label });
  }

  withRoles(roles: RoleRequirement[]): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, roles });
  }

  withPlacements(placements: DutyTypePlacement[]): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, placements });
  }

  /** 勤務帯を指定した役割に配置する */
  placeDutyType(dutyTypeId: string, roles: string[]): ShiftCompositionRule {
    const existing = this.state.placements.filter(
      (p) => p.dutyTypeId !== dutyTypeId
    );
    return new ShiftCompositionRule({
      ...this.state,
      placements: [...existing, { dutyTypeId, roles }],
    });
  }

  /** 勤務帯を配置から外す */
  removeDutyType(dutyTypeId: string): ShiftCompositionRule {
    return new ShiftCompositionRule({
      ...this.state,
      placements: this.state.placements.filter(
        (p) => p.dutyTypeId !== dutyTypeId
      ),
    });
  }

  /** 役割の下限人数を変更する */
  setMinCount(role: string, minCount: number): ShiftCompositionRule {
    return new ShiftCompositionRule({
      ...this.state,
      roles: this.state.roles.map((r) =>
        r.role === role ? { ...r, minCount } : r
      ),
    });
  }
}
