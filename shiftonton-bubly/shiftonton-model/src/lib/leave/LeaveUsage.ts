import { Day, type DayPlain } from '@bublys-org/toki-model';
import { DayHourAmount, type DayHourAmountPlain } from './DayHourAmount.js';

/** 保存形 */
export type LeaveUsagePlain = {
  id: string;
  usedOn: DayPlain;
  amount: DayHourAmountPlain;
  reason?: string;
  source?: string;
};

/**
 * 休暇使用 ── 「いつ・どれだけ休んだか」。
 *
 * どの付与から引いたかは持たない（残高が、失効日の近い付与から順に当てる）。
 * `source` は出どころ（勤務表の確定版など）。同じ出どころの使用はまとめて差し替えられる。
 * 手で入れた使用は `source` を持たない。
 */
export class LeaveUsage {
  constructor(
    readonly state: {
      readonly id: string;
      /** 休んだ日 */
      readonly usedOn: Day;
      /** 使った量 */
      readonly amount: DayHourAmount;
      /** なぜ（「2026年10月の勤務表（年休）」など） */
      readonly reason?: string;
      /** 出どころ（手で入れたものは無し） */
      readonly source?: string;
    },
  ) {
    if (state.amount.isZero) {
      throw new Error('使う量が 0 の使用は作れない');
    }
  }

  get id(): string {
    return this.state.id;
  }

  get usedOn(): Day {
    return this.state.usedOn;
  }

  get amount(): DayHourAmount {
    return this.state.amount;
  }

  get reason(): string {
    return this.state.reason ?? '';
  }

  get source(): string | undefined {
    return this.state.source;
  }

  toPlain(): LeaveUsagePlain {
    return {
      id: this.id,
      usedOn: this.usedOn.toPlain(),
      amount: this.amount.toPlain(),
      ...(this.reason ? { reason: this.reason } : {}),
      ...(this.source !== undefined ? { source: this.source } : {}),
    };
  }

  static fromPlain(plain: LeaveUsagePlain): LeaveUsage {
    return new LeaveUsage({
      id: plain.id,
      usedOn: Day.fromPlain(plain.usedOn),
      amount: DayHourAmount.fromPlain(plain.amount),
      reason: plain.reason,
      source: plain.source,
    });
  }
}
