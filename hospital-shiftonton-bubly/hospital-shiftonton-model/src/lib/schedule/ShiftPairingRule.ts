/**
 * ShiftPairingRule — 「準夜のあとは深夜」のような必須シーケンスの宣言的ルール。
 *
 * ShiftIntervalRule（深夜明け）とは異なり、休みを許可しない。
 * 双方向: 前日に from が入ったら翌日は to、翌日に to が入ったら前日は from。
 * 準夜と深夜は常にセットで隣り合う。
 *
 * ペアは 1:1 対応（準夜→深夜、準夜L→深夜L、…）。pairs 配列の順序がそのまま対応表になる。
 *
 * 不変。
 */

export type ShiftPairEntry = {
  from: string;
  to: string;
};

export type ShiftPairingRuleState = {
  key: string;
  label: string;
  pairs: ShiftPairEntry[];
};

export class ShiftPairingRule {
  constructor(readonly state: ShiftPairingRuleState) {}

  get key(): string {
    return this.state.key;
  }

  get label(): string {
    return this.state.label;
  }

  get pairs(): readonly ShiftPairEntry[] {
    return this.state.pairs;
  }

  /** from 側の勤務帯名すべて */
  get fromShiftNames(): string[] {
    return this.state.pairs.map((p) => p.from);
  }

  /** to 側の勤務帯名すべて */
  get toShiftNames(): string[] {
    return this.state.pairs.map((p) => p.to);
  }

  /** このルールが名指ししている勤務帯名すべて（from + to） */
  get allShiftNames(): string[] {
    return [...this.fromShiftNames, ...this.toShiftNames];
  }

  /** from の勤務帯名に対応する to の勤務帯名。対象外なら undefined。 */
  pairedTo(fromShiftName: string): string | undefined {
    return this.state.pairs.find((p) => p.from === fromShiftName)?.to;
  }

  /** to の勤務帯名に対応する from の勤務帯名。対象外なら undefined。 */
  pairedFrom(toShiftName: string): string | undefined {
    return this.state.pairs.find((p) => p.to === toShiftName)?.from;
  }

  /**
   * 前日が prevShiftName の人を、翌日 nextShiftName に入れてよいか。
   *
   * - 前日がこのルールの from に該当しなければ: 常に許可（このルールの対象外）
   * - 前日が from に該当するなら: 翌日は対応する to でなければならない（休みも不可）
   */
  allowsNextDay(
    prevShiftName: string | undefined,
    nextShiftName: string | undefined
  ): boolean {
    if (prevShiftName === undefined) return true;
    const expected = this.pairedTo(prevShiftName);
    if (expected === undefined) return true;
    return nextShiftName === expected;
  }

  /**
   * 翌日が nextShiftName の人の前日が prevShiftName でよいか（逆方向チェック）。
   *
   * - 翌日がこのルールの to に該当しなければ: 常に許可（このルールの対象外）
   * - 翌日が to に該当するなら: 前日は対応する from でなければならない
   */
  allowsPrevDay(
    nextShiftName: string | undefined,
    prevShiftName: string | undefined
  ): boolean {
    if (nextShiftName === undefined) return true;
    const expectedFrom = this.pairedFrom(nextShiftName);
    if (expectedFrom === undefined) return true;
    return prevShiftName === expectedFrom;
  }

  describe(): string {
    const pairDescs = this.state.pairs
      .map((p) => `${p.from}→${p.to}`)
      .join("、");
    return `${this.label}（${pairDescs}）`;
  }
}
