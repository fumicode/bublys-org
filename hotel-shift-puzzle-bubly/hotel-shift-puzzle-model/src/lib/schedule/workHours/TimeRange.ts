/** 保存形 */
export type TimeRangePlain = { start: number; end: number };

/**
 * 時間帯。分で持つ（0 = その日の 0:00、1440 以上 = 翌日。26:00 = 1560）。
 * ToBe の Time（dateJumpCount ＋ その日の分）は、ここでは「通しの分」にまとめている。
 * 不変条件：start < end
 */
export class TimeRange {
  constructor(readonly state: { start: number; end: number }) {
    if (!(state.start < state.end)) {
      throw new Error(`時間帯は start < end でなければならない: ${state.start}〜${state.end}`);
    }
  }

  static of(start: string, end: string): TimeRange {
    return new TimeRange({ start: toMinute(start), end: toMinute(end) });
  }

  get start(): number {
    return this.state.start;
  }

  get end(): number {
    return this.state.end;
  }

  get minutes(): number {
    return this.end - this.start;
  }

  /** other が自分の内側にあるか（端が重なってもよい） */
  contains(other: TimeRange): boolean {
    return this.start <= other.start && other.end <= this.end;
  }

  /** other が自分の内側にあり、端に接していないか */
  containsStrictly(other: TimeRange): boolean {
    return this.start < other.start && other.end < this.end;
  }

  /** 重なりがあるか（接しているだけなら重ならない） */
  overlaps(other: TimeRange): boolean {
    return this.start < other.end && other.start < this.end;
  }

  /** 重なっている時間帯。無ければ undefined */
  intersect(other: TimeRange): TimeRange | undefined {
    const start = Math.max(this.start, other.start);
    const end = Math.min(this.end, other.end);
    return start < end ? new TimeRange({ start, end }) : undefined;
  }

  /** 自分から holes を抜いた残り（holes は自分の内側・重ならない前提） */
  subtract(holes: readonly TimeRange[]): TimeRange[] {
    const result: TimeRange[] = [];
    let cursor = this.start;
    for (const h of sortRanges(holes)) {
      if (cursor < h.start) result.push(new TimeRange({ start: cursor, end: h.start }));
      cursor = Math.max(cursor, h.end);
    }
    if (cursor < this.end) result.push(new TimeRange({ start: cursor, end: this.end }));
    return result;
  }

  /** 丸ごと d 分ずらす（前日・翌日の帯と比べるときに使う） */
  shift(d: number): TimeRange {
    return new TimeRange({ start: this.start + d, end: this.end + d });
  }

  toPlain(): TimeRangePlain {
    return { start: this.start, end: this.end };
  }

  static fromPlain(plain: TimeRangePlain): TimeRange {
    return new TimeRange({ start: plain.start, end: plain.end });
  }

  equals(other: TimeRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  toString(): string {
    return `${toClock(this.start)}〜${toClock(this.end)}`;
  }
}

export function sortRanges(ranges: readonly TimeRange[]): TimeRange[] {
  return [...ranges].sort((a, b) => a.start - b.start);
}

/** 並べて、どれかふたつが重なっていれば true */
export function anyOverlap(ranges: readonly TimeRange[]): boolean {
  const sorted = sortRanges(ranges);
  return sorted.some((r, i) => i > 0 && sorted[i - 1].overlaps(r));
}

/** 接している時間帯をつないで1本にする（9-12 と 12-18 → 9-18） */
export function mergeAdjacent(ranges: readonly TimeRange[]): TimeRange[] {
  const result: TimeRange[] = [];
  for (const r of sortRanges(ranges)) {
    const last = result[result.length - 1];
    if (last && last.end === r.start) {
      result[result.length - 1] = new TimeRange({ start: last.start, end: r.end });
    } else {
      result.push(r);
    }
  }
  return result;
}

/** "16:30" → 990、"26:00" → 1560 */
function toMinute(clock: string): number {
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
}

function toClock(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}
