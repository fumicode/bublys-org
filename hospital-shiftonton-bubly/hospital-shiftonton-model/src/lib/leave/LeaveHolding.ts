import type { Day } from '@bublys-org/toki-model';
import type { DayHourAmount } from './DayHourAmount.js';
import type { LeaveGrant } from './LeaveGrant.js';

/**
 * 粒 ── 休み 1 日ぶん。数えれば日数になる、残高の見せ方の単位。
 * 1 日に満たない付与（4時間など）は、そのぶん小さい粒になる。
 */
export type LeaveGrain = {
  /** 粒の大きさ（1 日 = 1） */
  size: number;
  /** そのうち、まだ使えるぶん（0 〜 size） */
  left: number;
};

const DAY_MS = 86_400_000;

/**
 * 持ち分 ── 1 回の付与と、その残り。同じ持ち分の粒は同じ日に消える。
 * 記録ではなく、残高（`LeaveBalance`）が付与と使用から計算して出す。
 */
export class LeaveHolding {
  constructor(readonly state: { readonly grant: LeaveGrant; readonly remaining: DayHourAmount }) {}

  get grant(): LeaveGrant {
    return this.state.grant;
  }

  get remaining(): DayHourAmount {
    return this.state.remaining;
  }

  /** 使える最後の日（失効日の前日） */
  get lastDay(): Day {
    return this.grant.expiresOn.previous();
  }

  /** その日から数えて、使える最後の日まであと何日か（最後の日なら 0） */
  daysLeftFrom(day: Day): number {
    return Math.round(day.start.until(this.lastDay.start).toMilliseconds() / DAY_MS);
  }

  /** 粒に割る。使ったぶんは左から減る */
  get grains(): LeaveGrain[] {
    const total = this.grant.amount.totalMinutes;
    const day = this.grant.amount.dayLength.toMilliseconds() / 60_000;
    let used = total - this.remaining.totalMinutes;
    const grains: LeaveGrain[] = [];
    for (let rest = total; rest > 0; rest -= day) {
      const size = Math.min(rest, day);
      const gone = Math.min(used, size);
      used -= gone;
      grains.push({ size: size / day, left: (size - gone) / day });
    }
    return grains;
  }
}
