import { CalendarUnit, Day, Duration, type DurationPlain } from '@bublys-org/toki-model';
import { DayHourAmount, type DayHourParts } from './DayHourAmount.js';
import { LeaveGrant, type LeaveGrantPlain } from './LeaveGrant.js';
import { LeaveHolding } from './LeaveHolding.js';
import type { LeaveMovement } from './LeaveMovement.js';
import { LeaveUsage, type LeaveUsagePlain } from './LeaveUsage.js';

/** 保存形 */
export type LeaveBalancePlain = {
  grants: LeaveGrantPlain[];
  usages: LeaveUsagePlain[];
  validFor: DurationPlain;
  dayLength: DurationPlain;
};

/** 足りなかった使用と、足りなかった量 */
export type LeaveShortage = { usage: LeaveUsage; amount: DayHourAmount };

/**
 * 出納の 1 行 ── 付与・使用・失効を、起きた順に同じ形で並べたもの。
 * 失効は記録ではなく、付与の失効日に残っていたぶんが消えることを計算で出した行。
 */
export type LeaveLedgerEntry = {
  type: 'grant' | 'use' | 'expire';
  day: Day;
  /** 動いた量（使用で足りなかったぶんも含む、記録どおりの量） */
  amount: DayHourAmount;
  /** 動く前の残高 */
  before: DayHourAmount;
  /** 動いた後の残高 */
  after: DayHourAmount;
  /** 足りなかった量（使用だけ。足りていれば 0） */
  shortage: DayHourAmount;
  reason: string;
  /** もとの記録の id（失効なら、失効した付与の id） */
  recordId: string;
  /** 出どころ（手で入れたものは無し） */
  source?: string;
  /** 付与の失効日（付与だけ） */
  expiresOn?: Day;
};

/** 付与と使用を突き合わせた結果 */
type Settlement = {
  /** 付与 id → 残り */
  remaining: Map<string, DayHourAmount>;
  /** 使用 id → 足りなかった量 */
  shortages: Map<string, DayHourAmount>;
  /** 出納（起きた順） */
  ledger: LeaveLedgerEntry[];
};

/**
 * 休暇残高 ── 1 種類の休暇（年休・代休）の、付与と使用の記録。残高はそこから計算する。
 *
 * 決まりは 4 つ：
 * 1. **持つのは付与と使用だけ。** 残りも不足も、そこから毎回同じ手順で出る
 *    （だから使用を取り消す・差し替える・試しに足してみる、が全部「記録を入れ替えて計算し直す」で済む）
 * 2. 失効日は付与日から `validFor` 後（代休なら 8 週間後、など。種類ごとの違いはここだけ）
 * 3. 使用は休んだ日の早い順に、**その日に使える付与のうち失効日が近いもの**から当てる
 * 4. **足りなくても記録できる。** 当てきれなかったぶんは「不足」として出る（投げない）
 */
export class LeaveBalance {
  private settlement?: Settlement;

  constructor(
    readonly state: {
      /** 付与歴 */
      readonly grants: readonly LeaveGrant[];
      /** 使用歴 */
      readonly usages: readonly LeaveUsage[];
      /** 付与から失効までの長さ */
      readonly validFor: Duration;
      /** 何時間を 1 日とみなすか */
      readonly dayLength: Duration;
    },
  ) {
    assertUniqueIds(state.grants, '付与');
    assertUniqueIds(state.usages, '使用');
    const amounts = [...state.grants.map((g) => g.amount), ...state.usages.map((u) => u.amount)];
    if (amounts.some((a) => !a.dayLength.isSameLength(state.dayLength))) {
      throw new Error('1 日の長さが残高と違う量が混ざっている');
    }
  }

  static empty(params: { validFor: Duration; dayLength?: Duration }): LeaveBalance {
    return new LeaveBalance({
      grants: [],
      usages: [],
      validFor: params.validFor,
      dayLength: params.dayLength ?? Duration.hours(8),
    });
  }

  get grants(): readonly LeaveGrant[] {
    return this.state.grants;
  }

  get usages(): readonly LeaveUsage[] {
    return this.state.usages;
  }

  get validFor(): Duration {
    return this.state.validFor;
  }

  get dayLength(): Duration {
    return this.state.dayLength;
  }

  /** この残高の換算で量を作る */
  amount(parts: DayHourParts): DayHourAmount {
    return DayHourAmount.of(parts, this.dayLength);
  }

  /** その日に付与したら、いつ失効するか */
  expiryFor(grantedOn: Day): Day {
    return CalendarUnit.containing('day', grantedOn.start.plus(this.validFor)) as Day;
  }

  // --- 計算して出すもの -------------------------------------------------------

  /** その付与の残り（記録されている使用を全部当てたあと） */
  remainingOf(grantId: string): DayHourAmount {
    return this.settle().remaining.get(grantId) ?? this.amount({});
  }

  /** その日の残高 ── その日に使える付与の残りの合計（失効したぶん・まだ付与されていないぶんは数えない） */
  balanceOn(day: Day): DayHourAmount {
    return this.grants
      .filter((g) => g.isValidOn(day))
      .reduce((sum, g) => sum.plus(this.remainingOf(g.id)), this.amount({}));
  }

  /** その日の持ち分 ── その日に有効な付与ごとの残りを、消えるのが近い順に（使い切ったものも含む） */
  holdingsOn(day: Day): LeaveHolding[] {
    return this.grants
      .filter((g) => g.isValidOn(day))
      .sort((a, b) => a.expiresOn.compareTo(b.expiresOn) || a.grantedOn.compareTo(b.grantedOn))
      .map((grant) => new LeaveHolding({ grant, remaining: this.remainingOf(grant.id) }));
  }

  /** 次に消えるぶん ── その日に残っている持ち分のうち、消えるのがいちばん近いもの */
  nextExpiring(day: Day): LeaveHolding | undefined {
    return this.holdingsOn(day).find((h) => !h.remaining.isZero);
  }

  /** 出納 ── 付与・使用・失効を起きた順に並べ、1 行ごとに動いた後の残高を添えたもの */
  get ledger(): readonly LeaveLedgerEntry[] {
    return this.settle().ledger;
  }

  /** その使用で足りなかった量（足りていれば 0） */
  shortageOf(usageId: string): DayHourAmount {
    return this.settle().shortages.get(usageId) ?? this.amount({});
  }

  /** 足りなかった使用の一覧（休んだ日の早い順） */
  get shortages(): LeaveShortage[] {
    const { shortages } = this.settle();
    return sortedByDay(this.usages)
      .filter((u) => shortages.has(u.id))
      .map((u) => ({ usage: u, amount: this.shortageOf(u.id) }));
  }

  /** 不足の合計 */
  get totalShortage(): DayHourAmount {
    return this.shortages.reduce((sum, s) => sum.plus(s.amount), this.amount({}));
  }

  /** その日にその量を使っても、不足が増えないか */
  canUse(amount: DayHourParts, on: Day): boolean {
    const probe = this.use({ id: '\u0000probe', amount, usedOn: on });
    return probe.totalShortage.equals(this.totalShortage);
  }

  // --- 記録を変える（どれも新しい残高を返す） ---------------------------------

  /** 付与する。失効日は付与日から決まる */
  grant(params: { id: string; amount: DayHourParts; grantedOn: Day; reason: string; source?: string }): LeaveBalance {
    const grant = new LeaveGrant({
      id: params.id,
      amount: this.amount(params.amount),
      grantedOn: params.grantedOn,
      reason: params.reason,
      expiresOn: this.expiryFor(params.grantedOn),
      source: params.source,
    });
    return new LeaveBalance({ ...this.state, grants: [...this.grants, grant] });
  }

  /** 使用を記録する。足りなくても記録でき、足りないぶんは不足として出る */
  use(params: { id: string; amount: DayHourParts; usedOn: Day; reason?: string; source?: string }): LeaveBalance {
    const usage = new LeaveUsage({
      id: params.id,
      usedOn: params.usedOn,
      amount: this.amount(params.amount),
      reason: params.reason,
      source: params.source,
    });
    return new LeaveBalance({ ...this.state, usages: [...this.usages, usage] });
  }

  /** 記録（付与か使用）を取り消す */
  cancel(recordId: string): LeaveBalance {
    return new LeaveBalance({
      ...this.state,
      grants: this.grants.filter((g) => g.id !== recordId),
      usages: this.usages.filter((u) => u.id !== recordId),
    });
  }

  /**
   * まるごと差し替える ── その出どころの記録（付与も使用も）を、渡した出入りに入れ替える。
   * 何度渡し直しても二重にならない。中身が前と同じなら、この残高をそのまま返す。
   */
  replaceFrom(source: string, movements: readonly LeaveMovement[]): LeaveBalance {
    const kept = new LeaveBalance({
      ...this.state,
      grants: this.grants.filter((g) => g.source !== source),
      usages: this.usages.filter((u) => u.source !== source),
    });
    const next = movements.reduce((b, m, i) => {
      // 出どころと日から決まる id（確定し直しても同じ記録は同じ id になる）
      const id = `${source}:${m.day.notation}:${m.direction}:${sameDayIndex(movements, i)}`;
      const amount = { minutes: DayHourAmount.ofDays(m.days, this.dayLength).totalMinutes };
      return m.direction === 'grant'
        ? b.grant({ id, amount, grantedOn: m.day, reason: m.reason, source })
        : b.use({ id, amount, usedOn: m.day, reason: m.reason, source });
    }, kept);
    return sameRecordsFrom(source, this, next) ? this : next;
  }

  toPlain(): LeaveBalancePlain {
    return {
      grants: this.grants.map((g) => g.toPlain()),
      usages: this.usages.map((u) => u.toPlain()),
      validFor: this.validFor.toPlain(),
      dayLength: this.dayLength.toPlain(),
    };
  }

  static fromPlain(plain: LeaveBalancePlain): LeaveBalance {
    return new LeaveBalance({
      grants: plain.grants.map(LeaveGrant.fromPlain),
      usages: plain.usages.map(LeaveUsage.fromPlain),
      validFor: Duration.fromPlain(plain.validFor),
      dayLength: Duration.fromPlain(plain.dayLength),
    });
  }

  /**
   * 付与・使用・失効を起きた順にたどる（決まり 3）。残り・不足・出納はすべてここから出る。
   * 同じ日の中では 失効 → 付与 → 使用。その日に失効したぶんは使えず、その日の付与は使えるため。
   */
  private settle(): Settlement {
    if (this.settlement) return this.settlement;
    const zero = this.amount({});
    const remaining = new Map(this.grants.map((g) => [g.id, g.amount]));
    const shortages = new Map<string, DayHourAmount>();
    const ledger: LeaveLedgerEntry[] = [];
    const byExpiry = [...this.grants].sort(
      (a, b) => a.expiresOn.compareTo(b.expiresOn) || a.grantedOn.compareTo(b.grantedOn),
    );
    const events = [
      ...byExpiry.map((g) => ({ day: g.expiresOn, order: 0, grant: g, usage: undefined })),
      ...this.grants.map((g) => ({ day: g.grantedOn, order: 1, grant: g, usage: undefined })),
      ...this.usages.map((u) => ({ day: u.usedOn, order: 2, grant: undefined, usage: u })),
    ].sort((a, b) => a.day.compareTo(b.day) || a.order - b.order);

    let balance = zero;
    for (const { day, order, grant, usage } of events) {
      const before = balance;
      if (usage) {
        let rest = usage.amount;
        for (const g of byExpiry) {
          if (rest.isZero) break;
          if (!g.isValidOn(day)) continue;
          const left = remaining.get(g.id) ?? zero;
          const take = rest.min(left);
          remaining.set(g.id, left.minus(take));
          rest = rest.minus(take);
        }
        if (!rest.isZero) shortages.set(usage.id, rest);
        balance = before.minus(usage.amount.minus(rest));
        ledger.push({
          type: 'use', day, amount: usage.amount, before, after: balance, shortage: rest,
          reason: usage.reason, recordId: usage.id, source: usage.source,
        });
      } else if (grant && order === 1) {
        balance = before.plus(grant.amount);
        ledger.push({
          type: 'grant', day, amount: grant.amount, before, after: balance, shortage: zero,
          reason: grant.reason, recordId: grant.id, source: grant.source, expiresOn: grant.expiresOn,
        });
      } else if (grant) {
        const lost = remaining.get(grant.id) ?? zero;
        if (lost.isZero) continue; // 使い切った付与の失効日には何も起きない
        balance = before.minus(lost);
        ledger.push({
          type: 'expire', day, amount: lost, before, after: balance, shortage: zero,
          reason: grant.reason, recordId: grant.id, source: grant.source,
        });
      }
    }
    this.settlement = { remaining, shortages, ledger };
    return this.settlement;
  }
}

/** 同じ日・同じ向きの出入りの中で何番目か */
function sameDayIndex(movements: readonly LeaveMovement[], index: number): number {
  const m = movements[index];
  return movements
    .slice(0, index)
    .filter((o) => o.direction === m.direction && o.day.compareTo(m.day) === 0).length;
}

/** その出どころの記録が、両方の残高で同じか */
function sameRecordsFrom(source: string, a: LeaveBalance, b: LeaveBalance): boolean {
  const recordsOf = (x: LeaveBalance) =>
    JSON.stringify([
      x.grants.filter((g) => g.source === source).map((g) => g.toPlain()),
      x.usages.filter((u) => u.source === source).map((u) => u.toPlain()),
    ]);
  return recordsOf(a) === recordsOf(b);
}

/** 休んだ日の早い順（同じ日は記録した順のまま） */
function sortedByDay(usages: readonly LeaveUsage[]): LeaveUsage[] {
  return [...usages].sort((a, b) => a.usedOn.compareTo(b.usedOn));
}

function assertUniqueIds(items: readonly { id: string }[], what: string): void {
  if (new Set(items.map((i) => i.id)).size !== items.length) {
    throw new Error(`同じ id の${what}が 2 つある`);
  }
}
