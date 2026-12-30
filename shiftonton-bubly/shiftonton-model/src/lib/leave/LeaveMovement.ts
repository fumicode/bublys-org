import type { Day } from '@bublys-org/toki-model';

/** 財布に入っている休暇の種類：年休・代休 */
export type LeaveKind = 'annual' | 'compensatory';

export const LEAVE_KINDS: readonly LeaveKind[] = ['annual', 'compensatory'];

/** 増やすか（付与）、減らすか（使用） */
export type LeaveDirection = 'grant' | 'use';

/**
 * 出入り ── 「どの休暇が、いつ、何日ぶん、なぜ増える／減るか」。
 * 外（勤務表など）から財布にまとめて渡すときの形。外の事情はここまでで落としておく。
 */
export type LeaveMovement = {
  kind: LeaveKind;
  direction: LeaveDirection;
  /** 日数（半日 = 0.5） */
  days: number;
  day: Day;
  reason: string;
};
