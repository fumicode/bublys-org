/**
 * DayOffType — 休みの種別
 *
 * 「年休」「週休」「祝日」「AM年休」など、休みの形態を表す。
 * セルには shortName（"年"、"週"、"AM年" 等）で表示する。
 * 不変。
 */

export type DayOffTypeState = {
  id: string;
  name: string;
  /** セルに表示する短縮名（"年"、"週"、"祝" 等） */
  shortName: string;
  /** 集計カテゴリ（"週休"、"祝・代"、"休" 等）。同じカテゴリの休日を合算して集計する */
  tallyCategory?: string;
  /** true のとき、この休日は1日不在扱いとなり実勤務人数から控除される */
  countsAsFullDayAbsence?: boolean;
};

export class DayOffType {
  constructor(readonly state: DayOffTypeState) {}

  static of(
    id: string,
    name: string,
    shortName: string,
    opts?: { tallyCategory?: string; countsAsFullDayAbsence?: boolean }
  ): DayOffType {
    return new DayOffType({
      id,
      name,
      shortName,
      tallyCategory: opts?.tallyCategory,
      countsAsFullDayAbsence: opts?.countsAsFullDayAbsence,
    });
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  get shortName(): string {
    return this.state.shortName;
  }

  /** 集計カテゴリ（"週休"、"祝・代" 等）。未設定なら集計対象外 */
  get tallyCategory(): string | undefined {
    return this.state.tallyCategory;
  }

  /** 1日不在扱いで実勤務人数から控除されるか */
  get countsAsFullDayAbsence(): boolean {
    return this.state.countsAsFullDayAbsence ?? false;
  }
}
