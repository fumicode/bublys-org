/**
 * AffinityRule — 2人の相性ルール（#239）
 *
 * 「staffIdA と staffIdB を同じ日の同じ勤務帯に入れない」（斥力）を1つのオブジェクトで
 * 宣言的に表す。ShiftLeaderRule と同じパターン。
 *
 * ペアは対称: (A, B) と (B, A) は同じペア。key でソートして正規化する。
 * ConstraintSet の AffinityRulesConfig が持ち、勤務表ごとに設定する。
 */

export type AffinityRuleState = {
  staffIdA: string;
  staffIdB: string;
  reason?: string;
};

export class AffinityRule {
  constructor(readonly state: AffinityRuleState) {}

  get staffIdA(): string {
    return this.state.staffIdA;
  }

  get staffIdB(): string {
    return this.state.staffIdB;
  }

  get reason(): string | undefined {
    return this.state.reason || undefined;
  }

  /** 正規化されたペアキー（staffId をソートして ":" で結ぶ） */
  get key(): string {
    const [a, b] = [this.state.staffIdA, this.state.staffIdB].sort();
    return `${a}:${b}`;
  }

  /** このペアに指定のスタッフが含まれるか */
  involves(staffId: string): boolean {
    return this.state.staffIdA === staffId || this.state.staffIdB === staffId;
  }

  /** 指定のスタッフから見た相手の ID */
  peerOf(staffId: string): string | undefined {
    if (this.state.staffIdA === staffId) return this.state.staffIdB;
    if (this.state.staffIdB === staffId) return this.state.staffIdA;
    return undefined;
  }

  withReason(reason: string | undefined): AffinityRule {
    const next = reason || undefined;
    if (next === this.reason) return this;
    return new AffinityRule({ ...this.state, reason: next });
  }

  /** 同じペアか（AB の順序を問わない） */
  samePair(other: AffinityRule): boolean {
    return this.key === other.key;
  }

  static fromPlain(plain: AffinityRuleState): AffinityRule {
    return new AffinityRule({ ...plain });
  }
}
