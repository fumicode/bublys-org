/**
 * ShiftCompositionRule — 勤務帯構成ルール
 *
 * 「この帯に最低 totalMin 人、役割 A が最低 n1 人、役割 B が最低 n2 人…」
 * という、1日の勤務帯の構成に対する制約を宣言的に表す。
 *
 * 役割の充足と実人数は別の概念:
 *   - 準夜リーダーは「三交代」と「リーダー」の両方を1人で満たす（ベン図の重なり）
 *   - しかし実人数は1人としてカウントする
 *   - totalMin が実人数の下限を保証する
 *
 * どの勤務帯がどの役割に属するかは、DutyType 側のタグではなく、
 * このルールが持つ placements（配置）で定義する。
 *
 *   - 準夜帯構成 = (totalMin=3, roles=[三交代≥1, 変則≥1, リーダー=1], placements=[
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
  /** true なら「ちょうど minCount 人」。省略時は「最低 minCount 人」 */
  exact?: boolean;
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
  /** 実人数の下限。役割の充足とは別に、この帯に最低何人必要か。省略時は roles の合計 */
  totalMin?: number;
  /** 役割ごとの要件（円の定義） */
  roles: RoleRequirement[];
  /** 勤務帯がどの役割に属するか（UIでの配置結果） */
  placements: DutyTypePlacement[];
};

/** 役割1つの充足結果 */
export type RoleRequirementResult = {
  role: string;
  minCount: number;
  exact: boolean;
  actual: number;
  satisfied: boolean;
};

/** checkOnDay の戻り値 */
export type CompositionCheckResult = {
  /** 役割ごとの充足 */
  roles: RoleRequirementResult[];
  /** 実人数の充足 */
  totalMin: number;
  actualTotal: number;
  totalSatisfied: boolean;
  /** 全体（役割＋実人数）が充足しているか */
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

  /** 実人数の下限。省略時は roles の minCount の合計 */
  get totalMin(): number {
    if (this.state.totalMin !== undefined) return this.state.totalMin;
    return this.state.roles.reduce((sum, r) => sum + (r.minCount ?? 1), 0);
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
   * その稼働日の役割別カウントと実人数を返す。
   */
  countOnDay(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): { roleCounts: Map<string, number>; headcount: number } {
    const roleCounts = new Map<string, number>();
    for (const req of this.state.roles) {
      roleCounts.set(req.role, 0);
    }

    const placementByDutyTypeId = new Map(
      this.state.placements.map((p) => [p.dutyTypeId, p])
    );

    let headcount = 0;
    for (const a of schedule.assignmentsOn(day)) {
      if (!a.isWorking || a.shiftId === undefined) continue;
      const placement = placementByDutyTypeId.get(a.shiftId);
      if (!placement) continue;
      headcount++;
      for (const role of placement.roles) {
        if (roleCounts.has(role)) {
          roleCounts.set(role, (roleCounts.get(role) ?? 0) + 1);
        }
      }
    }
    return { roleCounts, headcount };
  }

  /** 各役割＋実人数の充足結果を返す */
  checkOnDay(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): CompositionCheckResult {
    const { roleCounts, headcount } = this.countOnDay(schedule, day);
    const totalMin = this.totalMin;

    const roles: RoleRequirementResult[] = this.state.roles.map((req) => {
      const min = req.minCount ?? 1;
      const exact = req.exact ?? false;
      const actual = roleCounts.get(req.role) ?? 0;
      const satisfied = exact ? actual === min : actual >= min;
      return { role: req.role, minCount: min, exact, actual, satisfied };
    });

    const totalSatisfied = headcount >= totalMin;

    return {
      roles,
      totalMin,
      actualTotal: headcount,
      totalSatisfied,
      satisfied: totalSatisfied && roles.every((r) => r.satisfied),
    };
  }

  /** その稼働日に全条件が充足しているか */
  isSatisfiedOn(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): boolean {
    return this.checkOnDay(schedule, day).satisfied;
  }

  /** 不充足の役割だけを返す（全充足なら空配列） */
  unsatisfiedRolesOn(
    schedule: MonthlyStaffSchedule,
    day: WorkingDay,
  ): RoleRequirementResult[] {
    return this.checkOnDay(schedule, day).roles.filter((r) => !r.satisfied);
  }

  // ========== 更新 ==========

  withLabel(label: string): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, label });
  }

  withTotalMin(totalMin: number): ShiftCompositionRule {
    return new ShiftCompositionRule({ ...this.state, totalMin: Math.max(0, totalMin) });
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

  /** 役割の exact（ちょうどN人）を切り替える */
  setExact(role: string, exact: boolean): ShiftCompositionRule {
    return new ShiftCompositionRule({
      ...this.state,
      roles: this.state.roles.map((r) =>
        r.role === role ? { ...r, exact: exact || undefined } : r
      ),
    });
  }
}
