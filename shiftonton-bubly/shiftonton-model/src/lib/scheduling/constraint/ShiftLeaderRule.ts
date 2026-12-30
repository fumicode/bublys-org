/**
 * ShiftLeaderRule — 責任者の「宣言的ルール」（解決済み）
 *
 * 「<leaderStaffIds> のうち最低 <minCount> 人が、勤務帯 <shiftId> に入っていなければ
 *  ならない」という要件を1つのオブジェクトで宣言的に表す。
 *   - 早責 = (早責フラグの集合, 早番, minCount=1)
 *   - 夜責 = (夜番責任者の集合, 遅番, minCount=1)
 *
 * 本質は **ORルール**（集合のうち最低 minCount 人が勤務帯Xに入る。minCount=1 は「いずれか1人」）。
 * このクラスはその具体形。表示（footer の ◯/✕）も、相方裏コマンドも、この **同じルール** から
 * 導出する（ロジックを二重に書かない）。
 *
 * どのスタッフフラグを見て責任者を選ぶか等の解決は上位層（会社ごとの設定）で行い、ここには
 * 解決済みの leaderStaffIds を渡す。実行時に config＋staff から解決するだけで永続化はしない。
 *
 * 担当の勤務帯は **id で指す**（名前を直してもルールは同じ勤務帯を指し続ける）。
 * 以前は名前で指していたので、古い記録では shiftId に名前が入っていることがある。
 * その読み替え（名前 → その名前の勤務帯の id 群）は ShiftVocabulary.shiftIdsOf が持ち、
 * 充足判定には解決済みの shiftIds を渡す。
 */
import type { WorkingDay } from "../../period/WorkingDay.js";
import type { SchedulingTable } from "../schedule/SchedulingTable.js";

/**
 * ルールが適用される日の種類。
 * "staffed" は「必要人数を置いた日」── 祝日や閉庁日を別に数えなくても、人の要らない日には求めない。
 */
export type DayTypeFilter = "weekday" | "weekend" | "staffed";

export type ShiftLeaderRuleState = {
  /** 一意キー（例: "early" / "night"） */
  key: string;
  /** 表示ラベル（例: "早責" / "夜責"） */
  label: string;
  /** 担当する勤務帯の id（例: "early" / "late"）。古い記録では勤務帯の名前のことがある */
  shiftId: string;
  /** この役割の責任者であるスタッフID（解決済み） */
  leaderStaffIds: string[];
  /** 充足に必要な最低人数。既定 1（「いずれか1人」） */
  minCount?: number;
  /** このルールが適用される日の種類。未設定＝毎日適用 */
  dayTypeFilter?: DayTypeFilter;
};

/** 保存形。以前は勤務帯を名前（shiftName）で書いていたので、読むときはどちらも受ける */
export type ShiftLeaderRulePlain = Omit<ShiftLeaderRuleState, "shiftId"> & {
  shiftId?: string;
  /** @deprecated 古い保存形。読むときだけ受ける（書くのは shiftId） */
  shiftName?: string;
};

export class ShiftLeaderRule {
  constructor(readonly state: ShiftLeaderRuleState) {}

  /** 保存形から戻す。古い保存形（shiftName）は、指している言葉をそのまま shiftId に移す */
  static fromPlain(plain: ShiftLeaderRulePlain): ShiftLeaderRule {
    const { shiftName, shiftId, ...rest } = plain;
    return new ShiftLeaderRule({ ...rest, shiftId: shiftId ?? shiftName ?? "" });
  }

  toPlain(): ShiftLeaderRulePlain {
    return this.state;
  }

  get key(): string {
    return this.state.key;
  }

  get label(): string {
    return this.state.label;
  }

  /** 担当する勤務帯の id */
  get shiftId(): string {
    return this.state.shiftId;
  }

  get leaderStaffIds(): string[] {
    return this.state.leaderStaffIds;
  }

  /** 充足に必要な最低人数（既定 1） */
  get minCount(): number {
    return this.state.minCount ?? 1;
  }

  /** このルールが適用される日の種類。undefined＝毎日適用 */
  get dayTypeFilter(): DayTypeFilter | undefined {
    return this.state.dayTypeFilter;
  }

  /** この日にルールが適用されるか */
  appliesToDay(schedule: SchedulingTable, day: WorkingDay): boolean {
    switch (this.state.dayTypeFilter) {
      case undefined:
        return true;
      case "weekday":
        return day.isWeekday;
      case "weekend":
        return !day.isWeekday;
      case "staffed":
        return schedule.requiredStaffing.isStaffedOn(day);
    }
  }

  /** その稼働日に要る人数。適用されない日は 0 */
  requiredOn(schedule: SchedulingTable, day: WorkingDay): number {
    return this.appliesToDay(schedule, day) ? this.minCount : 0;
  }

  /**
   * その稼働日に、責任者のうち何人が担当勤務帯（shiftIds のいずれか）に入っているか。
   * shiftIds は解決済みの勤務帯ID集合（ふつうは [shiftId]。古い記録の名前は同名の全 id）。
   */
  countOnShift(
    schedule: SchedulingTable,
    day: WorkingDay,
    shiftIds: Iterable<string>
  ): number {
    const set = shiftIds instanceof Set ? shiftIds : new Set(shiftIds);
    let count = 0;
    for (const staffId of this.state.leaderStaffIds) {
      const shiftId = schedule.getShiftIdFor(staffId, day);
      if (shiftId !== undefined && set.has(shiftId)) count++;
    }
    return count;
  }

  /** その稼働日にルールが充足しているか（担当勤務帯に、その日に要る人数がいるか。適用されない日は満たしている） */
  isSatisfiedOn(
    schedule: SchedulingTable,
    day: WorkingDay,
    shiftIds: Iterable<string>
  ): boolean {
    return this.countOnShift(schedule, day, shiftIds) >= this.requiredOn(schedule, day);
  }

  // ========== 更新（ルールに属する変更はここに置く） ==========

  /** 表示ラベルを変えた新しいルールを返す。不変。 */
  withLabel(label: string): ShiftLeaderRule {
    return new ShiftLeaderRule({ ...this.state, label });
  }

  /** 担当勤務帯（id）を変えた新しいルールを返す。不変。 */
  withShiftId(shiftId: string): ShiftLeaderRule {
    return new ShiftLeaderRule({ ...this.state, shiftId });
  }

  /** 最低必要人数を変えた新しいルールを返す（1 以上に丸める）。不変。 */
  withMinCount(minCount: number): ShiftLeaderRule {
    return new ShiftLeaderRule({
      ...this.state,
      minCount: Math.max(1, Math.floor(minCount)),
    });
  }

  /** 候補者を1人加えた新しいルールを返す。既に居れば自分自身。不変。 */
  withLeader(staffId: string): ShiftLeaderRule {
    if (this.state.leaderStaffIds.includes(staffId)) return this;
    return new ShiftLeaderRule({
      ...this.state,
      leaderStaffIds: [...this.state.leaderStaffIds, staffId],
    });
  }

  /** 候補者を1人外した新しいルールを返す。居なければ自分自身。不変。 */
  withoutLeader(staffId: string): ShiftLeaderRule {
    if (!this.state.leaderStaffIds.includes(staffId)) return this;
    return new ShiftLeaderRule({
      ...this.state,
      leaderStaffIds: this.state.leaderStaffIds.filter((id) => id !== staffId),
    });
  }

  /** 適用日種別を変えた新しいルールを返す。不変。 */
  withDayTypeFilter(dayTypeFilter: DayTypeFilter | undefined): ShiftLeaderRule {
    if (this.state.dayTypeFilter === dayTypeFilter) return this;
    return new ShiftLeaderRule({ ...this.state, dayTypeFilter });
  }
}
