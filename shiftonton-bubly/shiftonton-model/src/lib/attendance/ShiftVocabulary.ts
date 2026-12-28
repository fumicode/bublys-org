/**
 * ShiftVocabulary — 勤務表が使う「言葉」（勤務帯と勤怠区分）と、その指し方の決まり
 *
 * **指すときは id。** 希望のオプションキーも、セルの休みの理由も、勤務帯・勤怠区分の id で持つ。
 *
 *   - 休み（種別なし）: "day-off"
 *   - 休み（種別あり）: "day-off:<勤怠区分の id>"
 *   - 勤務            : "work:<勤務帯の id>"
 *
 * 名前や略号で指すと、名前を直したとたんに希望や休みの理由が宙に浮く。略号が空のもの・
 * 同じ名前が2つあるものは取り違える。id は変わらないので、どれも起きない。
 *
 * **古い記録は読むときに id へ読み替える。** 以前は勤務帯を名前で、休みの理由を略号で
 * 書いていた。id として引けなければ、略号・名前として引く（この順）。読み替えの決まりは
 * ここ1か所だけが持ち、ほかは id だけを見る。
 *
 * 保存しない（勤務帯セットと勤怠区分セットから、その場で組む）。不変。
 */
import type { AttendanceKind } from "./AttendanceKind.js";
import type { WorkShift } from "./WorkShift.js";
import {
  DAY_OFF_WISH,
  dayOffWishKey,
  dayOffWishReason,
  isDayOffWish,
  isWorkWish,
  workWishKey,
  workWishShiftId,
} from "../scheduling/schedule/wishKey.js";

export type ShiftVocabularyState = {
  /** 勤務帯 */
  shifts: readonly WorkShift[];
  /** 勤怠区分（勤務・休日・休暇）。使わない形態では空 */
  attendanceKinds: readonly AttendanceKind[];
};

type Named = { id: string; name: string; shortName?: string };

/** id → 略号 → 名前 の順で引く。同じ略号・名前が複数あるものは、そこでは引かない（取り違えない） */
const findByRef = <T extends Named>(items: readonly T[], ref: string): T | undefined => {
  const byId = items.find((x) => x.id === ref);
  if (byId) return byId;
  const byShort = items.filter((x) => x.shortName !== undefined && x.shortName !== "" && x.shortName === ref);
  if (byShort.length === 1) return byShort[0];
  const byName = items.filter((x) => x.name === ref);
  return byName.length === 1 ? byName[0] : undefined;
};

export class ShiftVocabulary {
  constructor(readonly state: ShiftVocabularyState) {}

  static of(
    shifts: readonly WorkShift[],
    attendanceKinds: readonly AttendanceKind[] = [],
  ): ShiftVocabulary {
    return new ShiftVocabulary({ shifts, attendanceKinds });
  }

  /** 勤務として指せるもの（勤務帯と、勤怠区分のうち勤務）。同じ id は1つに数える */
  private get works(): Named[] {
    const out: Named[] = [...this.state.shifts];
    const seen = new Set(out.map((w) => w.id));
    for (const kind of this.state.attendanceKinds) {
      if (kind.present && !seen.has(kind.id)) out.push(kind);
    }
    return out;
  }

  /** 休みとして指せるもの（勤怠区分のうち休日・休暇） */
  private get absences(): AttendanceKind[] {
    return this.state.attendanceKinds.filter((k) => !k.present);
  }

  /** 勤務帯を指す言葉（id・古い記録の略号や名前）を id にする。引けなければそのまま返す */
  shiftIdOf(ref: string): string {
    return findByRef(this.works, ref)?.id ?? ref;
  }

  /**
   * 勤務帯を指す言葉が指す id のすべて。id で指していればその1つ。
   * 古い記録の略号・名前は、同じ略号・名前の勤務帯すべて（以前は「同名はまとめて1つ」と
   * 扱っていたので、その意味を保つ）。引けなければ空。
   */
  shiftIdsOf(ref: string): string[] {
    const works = this.works;
    if (works.some((w) => w.id === ref)) return [ref];
    const byShort = works.filter((w) => w.shortName !== undefined && w.shortName !== "" && w.shortName === ref);
    if (byShort.length > 0) return byShort.map((w) => w.id);
    return works.filter((w) => w.name === ref).map((w) => w.id);
  }

  /** 休みの理由を指す言葉（id・古い記録の略号や名前）を勤怠区分の id にする。引けなければそのまま返す */
  dayOffKindIdOf(ref: string): string {
    return findByRef(this.absences, ref)?.id ?? ref;
  }

  /** 休みの理由が指す勤怠区分。引けなければ undefined */
  dayOffKindOf(ref: string): AttendanceKind | undefined {
    return findByRef(this.absences, ref);
  }

  /** 希望のオプションキーを id で指す形にそろえる（古い記録の読み替え） */
  canonicalWishKey(key: string): string {
    if (key === DAY_OFF_WISH) return key;
    const reason = dayOffWishReason(key);
    if (reason !== undefined) return dayOffWishKey(this.dayOffKindIdOf(reason));
    if (isWorkWish(key)) return workWishKey(this.shiftIdOf(workWishShiftId(key)));
    return key;
  }

  /** セルの休みの理由を id で指す形にそろえる */
  canonicalDayOffReason(reason: string | undefined): string | undefined {
    return reason === undefined ? undefined : this.dayOffKindIdOf(reason);
  }

  /** 勤務帯の呼び名（人が読む） */
  shiftLabelOf(ref: string): string {
    return findByRef(this.works, ref)?.name ?? ref;
  }

  /** 休みの理由の呼び名（表のセルに出す短い文字）。理由なしは undefined */
  dayOffLabelOf(reason: string | undefined): string | undefined {
    if (reason === undefined) return undefined;
    const kind = this.dayOffKindOf(reason);
    return kind ? kind.shortName || kind.name : reason;
  }

  /** オプションキー → 表示ラベル（"work:early" → "早番"、"day-off" → "休み"、"day-off:nenkyu" → "年"） */
  wishLabelOf(key: string): string {
    if (key === DAY_OFF_WISH) return "休み";
    const reason = dayOffWishReason(key);
    if (reason !== undefined) return this.dayOffLabelOf(reason) ?? reason;
    if (isWorkWish(key)) return this.shiftLabelOf(workWishShiftId(key));
    return isDayOffWish(key) ? "休み" : key;
  }
}
