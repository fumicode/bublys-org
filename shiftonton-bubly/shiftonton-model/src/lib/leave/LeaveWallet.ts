import { Day, Duration } from '@bublys-org/toki-model';
import type { DayHourAmount, DayHourParts } from './DayHourAmount.js';
import { LeaveBalance, type LeaveBalancePlain, type LeaveLedgerEntry } from './LeaveBalance.js';
import type { LeaveHolding } from './LeaveHolding.js';
import { LEAVE_KINDS, type LeaveKind, type LeaveMovement } from './LeaveMovement.js';

/** 保存形 */
export type LeaveWalletPlain = {
  staffId: string;
  annualLeave: LeaveBalancePlain;
  compensatoryLeave: LeaveBalancePlain;
};

/**
 * おやすみ財布 ── スタッフ 1 人の、残高を数える休暇（年休・代休）をまとめて持つ集約。
 *
 * スタッフとは別の集約で、**スタッフ 1 人に 1 つ**（id はスタッフの id）。
 * 中身は種類ごとの残高（`LeaveBalance`）で、付与・使用・失効の決まりはすべて残高の側にある。
 * 財布は「どの種類の残高か」を選ぶだけだが、**外が話す相手は財布だけ**（残高は外に渡さない）。
 */
export class LeaveWallet {
  constructor(
    readonly state: {
      readonly staffId: string;
      /** 年休の残高 */
      readonly annualLeave: LeaveBalance;
      /** 代休の残高 */
      readonly compensatoryLeave: LeaveBalance;
    },
  ) {}

  /** そのスタッフの財布の id */
  static idFor(staffId: string): string {
    return staffId;
  }

  /**
   * 空の財布を作る。失効までの長さの既定は、年休 2 年・代休 8 週間（市役所の場合）。
   * 1 日は 8 時間とみなす。
   */
  static open(params: {
    staffId: string;
    dayLength?: Duration;
    annualLeaveValidFor?: Duration;
    compensatoryLeaveValidFor?: Duration;
  }): LeaveWallet {
    const dayLength = params.dayLength ?? Duration.hours(8);
    return new LeaveWallet({
      staffId: params.staffId,
      annualLeave: LeaveBalance.empty({
        validFor: params.annualLeaveValidFor ?? Duration.years(2),
        dayLength,
      }),
      compensatoryLeave: LeaveBalance.empty({
        validFor: params.compensatoryLeaveValidFor ?? Duration.weeks(8),
        dayLength,
      }),
    });
  }

  get id(): string {
    return LeaveWallet.idFor(this.staffId);
  }

  get staffId(): string {
    return this.state.staffId;
  }

  // --- 訊く（どれも財布を変えない） -------------------------------------------

  /** その日に使える残り */
  balanceOn(kind: LeaveKind, day: Day): DayHourAmount {
    return this.balanceOf(kind).balanceOn(day);
  }

  /** その日の持ち分（消えるのが近い順。粒はここから出る） */
  holdingsOn(kind: LeaveKind, day: Day): LeaveHolding[] {
    return this.balanceOf(kind).holdingsOn(day);
  }

  /** 次に消えるぶん（残りが無ければ undefined） */
  nextExpiring(kind: LeaveKind, day: Day): LeaveHolding | undefined {
    return this.balanceOf(kind).nextExpiring(day);
  }

  /** その日にその量を使っても、不足が増えないか */
  canUse(kind: LeaveKind, amount: DayHourParts, on: Day): boolean {
    return this.balanceOf(kind).canUse(amount, on);
  }

  /** 足りなかった量の合計（足りていれば 0） */
  shortage(kind: LeaveKind): DayHourAmount {
    return this.balanceOf(kind).totalShortage;
  }

  /** 増減の記録（付与・使用・失効を起きた順に、動いた後の残高つきで） */
  ledger(kind: LeaveKind): readonly LeaveLedgerEntry[] {
    return this.balanceOf(kind).ledger;
  }

  /** 付与から失効までの長さ */
  validFor(kind: LeaveKind): Duration {
    return this.balanceOf(kind).validFor;
  }

  /** この財布の換算（1 日 = 何時間か）で量を作る */
  amount(kind: LeaveKind, parts: DayHourParts): DayHourAmount {
    return this.balanceOf(kind).amount(parts);
  }

  // --- 書く（新しい財布を返す。保存しなければ「試した」だけ） -------------------

  /** 付与する */
  grant(
    kind: LeaveKind,
    params: { id: string; amount: DayHourParts; grantedOn: Day; reason: string },
  ): LeaveWallet {
    return this.withBalance(kind, this.balanceOf(kind).grant(params));
  }

  /** 使用を記録する。足りなくても記録でき、足りないぶんは残高が不足として出す */
  use(
    kind: LeaveKind,
    params: { id: string; amount: DayHourParts; usedOn: Day; reason?: string; source?: string },
  ): LeaveWallet {
    return this.withBalance(kind, this.balanceOf(kind).use(params));
  }

  /** 記録（付与か使用）を取り消す。経緯は世界線に残るので、打ち消しの記録は足さない */
  cancel(kind: LeaveKind, recordId: string): LeaveWallet {
    return this.withBalance(kind, this.balanceOf(kind).cancel(recordId));
  }

  /**
   * まるごと差し替える ── その出どころの記録を、渡した出入りに入れ替える（年休・代休の両方）。
   * 中身が前と同じなら、この財布をそのまま返す（＝保存しなくてよい、と呼び出し側が分かる）。
   */
  replaceFrom(source: string, movements: readonly LeaveMovement[]): LeaveWallet {
    return LEAVE_KINDS.reduce<LeaveWallet>((wallet, kind) => {
      const before = wallet.balanceOf(kind);
      const after = before.replaceFrom(source, movements.filter((m) => m.kind === kind));
      return after === before ? wallet : wallet.withBalance(kind, after);
    }, this);
  }

  toPlain(): LeaveWalletPlain {
    return {
      staffId: this.staffId,
      annualLeave: this.state.annualLeave.toPlain(),
      compensatoryLeave: this.state.compensatoryLeave.toPlain(),
    };
  }

  static fromPlain(plain: LeaveWalletPlain): LeaveWallet {
    return new LeaveWallet({
      staffId: plain.staffId,
      annualLeave: LeaveBalance.fromPlain(plain.annualLeave),
      compensatoryLeave: LeaveBalance.fromPlain(plain.compensatoryLeave),
    });
  }

  private balanceOf(kind: LeaveKind): LeaveBalance {
    return kind === 'annual' ? this.state.annualLeave : this.state.compensatoryLeave;
  }

  private withBalance(kind: LeaveKind, balance: LeaveBalance): LeaveWallet {
    return new LeaveWallet({
      ...this.state,
      ...(kind === 'annual' ? { annualLeave: balance } : { compensatoryLeave: balance }),
    });
  }
}
