import { Day, type DayPlain } from '@bublys-org/toki-model';
import { DayHourAmount, type DayHourAmountPlain } from './DayHourAmount.js';

/** 保存形 */
export type LeaveGrantPlain = {
  id: string;
  amount: DayHourAmountPlain;
  grantedOn: DayPlain;
  reason: string;
  expiresOn: DayPlain;
  source?: string;
};

/**
 * 休暇付与 ── 「いつ・なぜ・どれだけもらって、いつ失効するか」。
 * 年休の付与も代休の付与も同じ形（違うのは失効までの長さだけで、それは残高が決める）。
 *
 * - 使えるのは付与日から失効日の**前日**まで（`[grantedOn, expiresOn)`。Toki の半開区間に合わせる）
 * - **残りは持たない。** 残りは付与と使用から残高（`LeaveBalance`）が計算する。
 *   持つと、使用を取り消したり差し替えたりするたびに 2 か所を合わせることになる
 * - 不変条件：付与日 < 失効日
 * - `source` は出どころ（勤務表の確定版など）。同じ出どころの記録はまとめて差し替えられる。
 *   手で入れた付与は `source` を持たない
 */
export class LeaveGrant {
  constructor(
    readonly state: {
      readonly id: string;
      /** 付与された量 */
      readonly amount: DayHourAmount;
      /** 付与日 */
      readonly grantedOn: Day;
      /** 付与理由（「10/12 の休日出勤」など） */
      readonly reason: string;
      /** 失効日（この日からは使えない） */
      readonly expiresOn: Day;
      /** 出どころ（手で入れたものは無し） */
      readonly source?: string;
    },
  ) {
    if (!state.grantedOn.isBefore(state.expiresOn)) {
      throw new Error(
        `失効日（${state.expiresOn.label}）は付与日（${state.grantedOn.label}）より後にする`,
      );
    }
  }

  get id(): string {
    return this.state.id;
  }

  get amount(): DayHourAmount {
    return this.state.amount;
  }

  get grantedOn(): Day {
    return this.state.grantedOn;
  }

  get reason(): string {
    return this.state.reason;
  }

  get expiresOn(): Day {
    return this.state.expiresOn;
  }

  get source(): string | undefined {
    return this.state.source;
  }

  /** その日が、付与日から失効日の前日までに入るか */
  isValidOn(day: Day): boolean {
    return !day.isBefore(this.grantedOn) && day.isBefore(this.expiresOn);
  }

  toPlain(): LeaveGrantPlain {
    return {
      id: this.id,
      amount: this.amount.toPlain(),
      grantedOn: this.grantedOn.toPlain(),
      reason: this.reason,
      expiresOn: this.expiresOn.toPlain(),
      ...(this.source !== undefined ? { source: this.source } : {}),
    };
  }

  static fromPlain(plain: LeaveGrantPlain): LeaveGrant {
    return new LeaveGrant({
      id: plain.id,
      amount: DayHourAmount.fromPlain(plain.amount),
      grantedOn: Day.fromPlain(plain.grantedOn),
      reason: plain.reason,
      expiresOn: Day.fromPlain(plain.expiresOn),
      source: plain.source,
    });
  }
}
