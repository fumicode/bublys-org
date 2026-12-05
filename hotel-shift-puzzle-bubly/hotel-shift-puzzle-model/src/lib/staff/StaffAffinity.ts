/**
 * StaffAffinity — 人と人の相性（#239）
 *
 * 2人の間の磁力関係を表す。
 * - 斥力（repulsion）: 同じ勤務帯を避けたい
 * - 引力（attraction）: 同じ勤務帯に揃えたい
 *
 * 片方だけが持てば十分。制約は双方向にチェックする。
 * 同じ相手に同じ kind は1つだけ（重複なし）。
 */

export type AffinityKind = "repulsion" | "attraction";

export type StaffAffinityState = {
  targetStaffId: string;
  kind: AffinityKind;
  reason?: string;
};

export type StaffAffinityPlain = StaffAffinityState;

export class StaffAffinity {
  constructor(readonly state: StaffAffinityState) {}

  get targetStaffId(): string {
    return this.state.targetStaffId;
  }

  get kind(): AffinityKind {
    return this.state.kind;
  }

  get reason(): string | undefined {
    return this.state.reason || undefined;
  }

  /** 理由を変えた新しい相性を返す。変わらなければ自分自身。 */
  withReason(reason: string | undefined): StaffAffinity {
    const next = reason || undefined;
    if (next === this.reason) return this;
    return new StaffAffinity({ ...this.state, reason: next });
  }

  /** 同じ相手・同じ種類か（重複判定に使う） */
  sameTarget(other: StaffAffinity): boolean {
    return (
      this.state.targetStaffId === other.state.targetStaffId &&
      this.state.kind === other.state.kind
    );
  }

  toPlain(): StaffAffinityPlain {
    const plain: StaffAffinityPlain = {
      targetStaffId: this.state.targetStaffId,
      kind: this.state.kind,
    };
    if (this.state.reason) plain.reason = this.state.reason;
    return plain;
  }

  static fromPlain(plain: StaffAffinityPlain): StaffAffinity {
    return new StaffAffinity({ ...plain });
  }
}

/** 相性の配列操作（不変） */
export const StaffAffinities = {
  /** 相性を末尾に追加。同じ相手・同じ種類が既にあれば何もしない */
  add(
    affinities: readonly StaffAffinity[],
    affinity: StaffAffinity
  ): StaffAffinity[] {
    if (affinities.some((a) => a.sameTarget(affinity))) return [...affinities];
    return [...affinities, affinity];
  },

  /** 指定の相手・種類の相性を外す */
  remove(
    affinities: readonly StaffAffinity[],
    targetStaffId: string,
    kind: AffinityKind
  ): StaffAffinity[] {
    return affinities.filter(
      (a) => !(a.targetStaffId === targetStaffId && a.kind === kind)
    );
  },

  /** 指定の相手へのすべての相性を外す */
  removeAll(
    affinities: readonly StaffAffinity[],
    targetStaffId: string
  ): StaffAffinity[] {
    return affinities.filter((a) => a.targetStaffId !== targetStaffId);
  },

  toPlain(affinities: readonly StaffAffinity[]): StaffAffinityPlain[] {
    return affinities.map((a) => a.toPlain());
  },

  fromPlain(
    plain: readonly StaffAffinityPlain[] | undefined
  ): StaffAffinity[] {
    return plain?.map(StaffAffinity.fromPlain) ?? [];
  },
} as const;
