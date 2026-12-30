import { TimeRange, anyOverlap, mergeAdjacent, sortRanges, type TimeRangePlain } from './TimeRange.js';

/**
 * 勤務時間。全体（span）と、その中の勤務・休憩の時間帯。
 * 休憩と勤務のどちらで書くかは人の好みで、業務上の意味はない。
 * どちらで書いても、外からは works / breaks の両方が見える。
 */
export interface WorkHours {
  /** 全体の時間帯 */
  readonly span: TimeRange;
  /** 勤務の時間帯 */
  readonly works: readonly TimeRange[];
  /** 休憩の時間帯 */
  readonly breaks: readonly TimeRange[];
  /** 実働の分 */
  readonly workMinutes: number;
  /** ある帯と重なる実働の分（夜勤時間＝72時間ルール用） */
  workMinutesWithin(band: TimeRange): number;
  /** 等しいか。works どうしで比べ、書き方の違いは見ない */
  equals(other: WorkHours): boolean;
  toPlain(): WorkHoursPlain;
}

/** 保存形。by でどちらの書き方かを残す（書いた人が見たい形で開き直せるように） */
export type WorkHoursPlain =
  | { by: 'breaks'; span: TimeRangePlain; breaks: TimeRangePlain[] }
  | { by: 'works'; span: TimeRangePlain; works: TimeRangePlain[] };

export function workHoursFromPlain(plain: WorkHoursPlain): WorkHours {
  const span = TimeRange.fromPlain(plain.span);
  return plain.by === 'breaks'
    ? new WorkHoursByBreaks({ span, breaks: plain.breaks.map(TimeRange.fromPlain) })
    : new WorkHoursByWorks({ span, works: plain.works.map(TimeRange.fromPlain) });
}

// どちらの具体でも同じ振る舞い。インターフェースの約束は works だけから決まる
function workMinutesOf(works: readonly TimeRange[]): number {
  return works.reduce((sum, w) => sum + w.minutes, 0);
}

function workMinutesWithinOf(works: readonly TimeRange[], band: TimeRange): number {
  return works.reduce((sum, w) => sum + (w.intersect(band)?.minutes ?? 0), 0);
}

function sameWorks(a: WorkHours, b: WorkHours): boolean {
  const x = mergeAdjacent(a.works);
  const y = mergeAdjacent(b.works);
  return x.length === y.length && x.every((r, i) => r.equals(y[i]));
}

/**
 * 休憩で書いた勤務時間。
 * 不変条件：休憩は span の内側（端に接してよい＝最初や最後が休憩でもよい）／休憩どうしは重ならない
 */
export class WorkHoursByBreaks implements WorkHours {
  constructor(readonly state: { span: TimeRange; breaks: readonly TimeRange[] }) {
    const outside = state.breaks.find((b) => !state.span.contains(b));
    if (outside) {
      throw new Error(`休憩 ${outside} が全体 ${state.span} からはみ出している`);
    }
    if (anyOverlap(state.breaks)) {
      throw new Error('休憩どうしが重なっている');
    }
  }

  get span(): TimeRange {
    return this.state.span;
  }

  get breaks(): readonly TimeRange[] {
    return sortRanges(this.state.breaks);
  }

  /** span − breaks */
  get works(): readonly TimeRange[] {
    return this.span.subtract(this.state.breaks);
  }

  get workMinutes(): number {
    return workMinutesOf(this.works);
  }

  workMinutesWithin(band: TimeRange): number {
    return workMinutesWithinOf(this.works, band);
  }

  equals(other: WorkHours): boolean {
    return sameWorks(this, other);
  }

  toPlain(): WorkHoursPlain {
    return { by: 'breaks', span: this.span.toPlain(), breaks: this.breaks.map((b) => b.toPlain()) };
  }

  /** 休憩を足した新しい勤務時間 */
  addBreak(b: TimeRange): WorkHoursByBreaks {
    return new WorkHoursByBreaks({ ...this.state, breaks: [...this.state.breaks, b] });
  }
}

/**
 * 勤務で書いた勤務時間。
 * 不変条件：勤務が1つ以上ある／勤務は span の内側（最初や最後が休憩でもよい）／勤務どうしは重ならない
 */
export class WorkHoursByWorks implements WorkHours {
  constructor(readonly state: { span: TimeRange; works: readonly TimeRange[] }) {
    const sorted = sortRanges(state.works);
    if (sorted.length === 0) {
      throw new Error('勤務が1つもない');
    }
    if (anyOverlap(sorted)) {
      throw new Error('勤務どうしが重なっている');
    }
    const outside = sorted.find((w) => !state.span.contains(w));
    if (outside) {
      throw new Error(`勤務 ${outside} が全体 ${state.span} からはみ出している`);
    }
  }

  get span(): TimeRange {
    return this.state.span;
  }

  get works(): readonly TimeRange[] {
    return sortRanges(this.state.works);
  }

  /** span − works */
  get breaks(): readonly TimeRange[] {
    return this.span.subtract(this.state.works);
  }

  get workMinutes(): number {
    return workMinutesOf(this.works);
  }

  workMinutesWithin(band: TimeRange): number {
    return workMinutesWithinOf(this.works, band);
  }

  equals(other: WorkHours): boolean {
    return sameWorks(this, other);
  }

  toPlain(): WorkHoursPlain {
    return { by: 'works', span: this.span.toPlain(), works: this.works.map((w) => w.toPlain()) };
  }
}
