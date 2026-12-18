/**
 * **数直線の組み立て**（純粋な計算。描くのは `TimeAxis.tsx`）。
 *
 * 時間の値を、目盛りの付いた 1 本の線の上の**点**か**帯**として置く。
 *
 * ## 決まり
 *
 * - **目盛りの粗さは、値の粒度とは別に選べる。** 「12月18日」を日の目盛りで見れば
 *   1 目盛りぶんの帯、時の目盛りで見れば 24 目盛りぶんの帯、年の目盛りで見れば細い帯。
 *   値は変わらない ── 変わるのは見る粗さだけ。
 * - **幅のあるものは帯、幅の無いものは点。** 暦の単位・区間は帯、一点（`Instant`）は点。
 * - **線は 3 種類。** 位置を持つ値は暦の線、日付なしの時刻は「基準の日の 0 時から」の線、
 *   長さは「0 から」の線。長さは位置を持たないので、暦の線には置けない。
 * - **曖昧さは形で描き分ける。** 概算は縁のぼけた帯（幅は言われていないので、
 *   ぼけの大きさに時間の意味は無い）。誤差つきは、基準の値に「ありうる範囲」を重ねる。
 * - 目盛りの 1 ますは、それ自体が時間の値（掴める）。長さの線のますだけは値ではない。
 */
import {
  Approximate, CalendarUnit, Day, Decade, Duration, GRANULARITIES, GRANULARITY_LABEL, type Granularity, Hour,
  Instant, Millisecond, Minute, Month, Quarter, Second, TIME_GRANULARITIES, type TemporalObject, type TemporalValue,
  type TimeGranularity, TimeOfDay, TimeOfDayRange, TimeSpan, Uncertain, Week, Year, Century, isFiner,
} from "@bublys-org/toki-model";

export type AxisCell = {
  readonly key: string;
  readonly from: number;
  readonly to: number;
  readonly label: string;
  /** このますが表す値（掴める）。長さの線には無い */
  readonly object?: TemporalObject;
};

/** ますを束ねる上の段（日のますなら月） */
export type AxisGroup = { readonly key: string; readonly from: number; readonly to: number; readonly label: string };

export type AxisMark = {
  readonly shape: "band" | "point";
  readonly from: number;
  readonly to: number;
  /** solid = 値そのもの／fuzzy = 概算（縁がぼける）／envelope = 誤差のありうる範囲 */
  readonly tone: "solid" | "fuzzy" | "envelope";
};

export type AxisKind = "calendar" | "time-of-day" | "duration";

export type Axis = {
  readonly kind: AxisKind;
  /** 線の左端・右端（線ごとの単位：暦と時刻はミリ秒、年・月だけの長さは月数） */
  readonly lo: number;
  readonly hi: number;
  /** いまの目盛りの粗さ */
  readonly tick: Granularity;
  /** この値で選べる粗さ（粗い順） */
  readonly ticks: readonly Granularity[];
  readonly cells: readonly AxisCell[];
  readonly groups: readonly AxisGroup[];
  readonly marks: readonly AxisMark[];
};

/** 一度に並べるますの数 */
const CELL_COUNT = 12;

const MS: Record<TimeGranularity | "day" | "week", number> = {
  week: 7 * 86_400_000, day: 86_400_000, hour: 3_600_000, minute: 60_000, second: 1000, millisecond: 1,
};

const exactOf = (value: TemporalObject): TemporalValue =>
  value instanceof Approximate || value instanceof Uncertain ? value.value : (value as TemporalValue);

/**
 * 値を数直線に置く。
 *
 * @param tick 目盛りの粗さ。省略するか、この値で選べない粗さなら、値に合った粗さを選ぶ
 * @param pan  線を目盛り何ますぶん右へ送るか（負なら左）
 * @returns 置けないとき（年・月と日以下が混ざった長さ、扱える年の外）は undefined
 */
export const buildAxis = (value: TemporalObject, tick?: Granularity, pan = 0): Axis | undefined => {
  try {
    const base = exactOf(value);
    if (base instanceof Instant || base instanceof TimeSpan) return calendarAxis(value, base, tick, pan);
    if (base instanceof TimeOfDay || base instanceof TimeOfDayRange) return timeOfDayAxis(value, base, tick, pan);
    if (base instanceof Duration) return durationAxis(value, base, tick, pan);
    return undefined;
  } catch {
    return undefined; // 年 1〜9999 の外へ出た
  }
};

const groupsOf = (cells: readonly (AxisCell & { group: string })[]): AxisGroup[] => {
  const groups: AxisGroup[] = [];
  for (const cell of cells) {
    const last = groups[groups.length - 1];
    if (last && last.label === cell.group) groups[groups.length - 1] = { ...last, to: cell.to };
    else groups.push({ key: `${cell.group}@${cell.from}`, from: cell.from, to: cell.to, label: cell.group });
  }
  return groups;
};

/** 値がますを何個ぶん覆うかに合わせて、値が真ん中あたりに来るように左の余白を決める */
const leadFor = (covered: number): number => Math.max(1, Math.floor((CELL_COUNT - Math.min(covered, CELL_COUNT - 2)) / 2));

// --- 暦の線 ------------------------------------------------------------------

const PARENT: Record<Granularity, Granularity | undefined> = {
  century: undefined, decade: "century", year: "decade", quarter: "year", month: "year", week: undefined,
  day: "month", hour: "day", minute: "hour", second: "minute", millisecond: "second",
};

const cellLabel = (unit: CalendarUnit): string => {
  if (unit instanceof Century) return `${unit.century}世紀`;
  if (unit instanceof Decade) return `${unit.startYear}〜`;
  if (unit instanceof Year) return `${unit.year}`;
  if (unit instanceof Quarter) return `Q${unit.quarter}`;
  if (unit instanceof Month) return `${unit.month}月`;
  if (unit instanceof Week) return `${unit.week}週`;
  if (unit instanceof Day) return `${unit.day}`;
  if (unit instanceof Hour) return `${unit.hour}時`;
  if (unit instanceof Minute) return `${unit.minute}分`;
  if (unit instanceof Second) return `${unit.second}秒`;
  if (unit instanceof Millisecond) return `${unit.millisecond}`;
  return unit.label;
};

const groupLabel = (unit: CalendarUnit): string => {
  if (unit instanceof Week) return `${unit.weekYear}年`;
  const parent = PARENT[unit.granularity];
  return parent ? unit.to(parent).label : "";
};

/** 区間が、その粗さのます何個に重なるか（上限つき） */
const coveredCells = (span: TimeSpan, tick: Granularity, cap: number): number => {
  const units = span.iterateUnits(tick);
  let n = 0;
  while (n < cap && !units.next().done) n += 1;
  return n;
};

/** 値に合った目盛り：暦の単位は自分の粒度、区間は全体が見渡せるいちばん細かい粗さ、一点は日 */
const defaultCalendarTick = (base: Instant | TimeSpan): Granularity => {
  if (base instanceof CalendarUnit) return base.granularity;
  if (base instanceof Instant) return "day";
  const fits = [...GRANULARITIES].reverse().find((g) => coveredCells(base, g, CELL_COUNT) <= CELL_COUNT - 3);
  return fits ?? "century";
};

const calendarAxis = (
  value: TemporalObject, base: Instant | TimeSpan, wanted: Granularity | undefined, pan: number,
): Axis => {
  const tick = wanted ?? defaultCalendarTick(base);
  const start = base instanceof Instant ? base : base.start;
  const covered = base instanceof Instant ? 1 : coveredCells(base, tick, CELL_COUNT);
  const first = CalendarUnit.containing(tick, start).shift(pan - leadFor(covered));

  const cells = Array.from({ length: CELL_COUNT }, (_, i) => {
    const unit = first.shift(i);
    return {
      key: unit.notation,
      from: unit.start.epochMilliseconds,
      to: unit.end.epochMilliseconds,
      label: cellLabel(unit),
      object: unit,
      group: groupLabel(unit),
    };
  });

  const ms = (i: Instant) => i.epochMilliseconds;
  const tone = value instanceof Approximate ? "fuzzy" : "solid";
  const marks: AxisMark[] = [];
  if (value instanceof Uncertain) {
    const envelope = value.envelope();
    if (envelope) marks.push({ shape: "band", from: ms(envelope.start), to: ms(envelope.end), tone: "envelope" });
  }
  marks.push(
    base instanceof Instant
      ? { shape: "point", from: ms(base), to: ms(base), tone }
      : { shape: "band", from: ms(base.start), to: ms(base.end), tone },
  );

  return {
    kind: "calendar", tick, ticks: GRANULARITIES, cells, groups: groupsOf(cells), marks,
    lo: cells[0].from, hi: cells[cells.length - 1].to,
  };
};

// --- 日付なしの時刻の線 --------------------------------------------------------

const timeLabel = (time: TimeOfDay): string => {
  switch (time.granularity) {
    case "hour": return `${time.hour}時`;
    case "minute": return `${time.minute}分`;
    case "second": return `${time.second}秒`;
    case "millisecond": return `${time.millisecond}`;
  }
};

const timeGroup = (time: TimeOfDay): string => {
  const g = time.granularity;
  if (g === "hour") return time.dayOffsetLabel || "基準の日";
  return time.truncate(TIME_GRANULARITIES[TIME_GRANULARITIES.indexOf(g) - 1]).label;
};

const isTimeGranularity = (g: Granularity | undefined): g is TimeGranularity =>
  g !== undefined && (TIME_GRANULARITIES as readonly string[]).includes(g);

const timeOfDayAxis = (
  value: TemporalObject, base: TimeOfDay | TimeOfDayRange, wanted: Granularity | undefined, pan: number,
): Axis => {
  // 時刻は、その粒度ぶんの幅を持つ（6時 は 6時台。日に置くと `Hour` になるのと同じ）
  const from = base instanceof TimeOfDay ? base.offsetMilliseconds : base.start.offsetMilliseconds;
  const to = base instanceof TimeOfDay ? from + MS[base.granularity] : base.end.offsetMilliseconds;
  const own = base instanceof TimeOfDay ? base.granularity : base.start.granularity;

  const fits = [...TIME_GRANULARITIES].reverse().find((g) => (to - from) / MS[g] <= CELL_COUNT - 3);
  const fallback: TimeGranularity = base instanceof TimeOfDay ? own : fits ?? "hour";
  const tick = isTimeGranularity(wanted) ? wanted : fallback;
  const size = MS[tick];

  const covered = Math.ceil((to - from) / size);
  const firstAt = Math.floor(from / size) * size + (pan - leadFor(covered)) * size;
  const cells = Array.from({ length: CELL_COUNT }, (_, i) => {
    const at = firstAt + i * size;
    const time = TimeOfDay.fromOffset(at, tick);
    return { key: time.notation, from: at, to: at + size, label: timeLabel(time), object: time, group: timeGroup(time) };
  });

  const tone = value instanceof Approximate ? "fuzzy" : "solid";
  const marks: AxisMark[] = [];
  if (value instanceof Uncertain && base instanceof TimeOfDay) {
    const lower = (value.lower as TimeOfDay).offsetMilliseconds;
    const upper = (value.upper as TimeOfDay).offsetMilliseconds;
    marks.push({ shape: "band", from: lower, to: upper + MS[base.granularity], tone: "envelope" });
  }
  marks.push({ shape: "band", from, to, tone });

  return {
    kind: "time-of-day", tick, ticks: TIME_GRANULARITIES, cells, groups: groupsOf(cells), marks,
    lo: cells[0].from, hi: cells[cells.length - 1].to,
  };
};

// --- 長さの線 ----------------------------------------------------------------

const FIXED_TICKS: readonly Granularity[] = ["week", "day", "hour", "minute", "second", "millisecond"];
const CALENDAR_TICKS: readonly Granularity[] = ["year", "month"];
const DURATION_UNIT_LABEL: Partial<Record<Granularity, string>> = {
  year: "年", month: "か月", week: "週間", day: "日", hour: "時間", minute: "分", second: "秒", millisecond: "ミリ秒",
};

const durationAxis = (
  value: TemporalObject, base: Duration, wanted: Granularity | undefined, pan: number,
): Axis | undefined => {
  // 年・月だけの長さは月数で、固定の長さはミリ秒で測る。混ざっていたら 1 本の線に置けない
  const calendar = base.isCalendarDependent;
  if (calendar && base.fixedMilliseconds !== 0) return undefined;
  const ticks = calendar ? CALENDAR_TICKS : FIXED_TICKS;
  const sizeOf = (g: Granularity): number =>
    calendar ? (g === "year" ? 12 : 1) : MS[g as keyof typeof MS];
  const length = (d: Duration): number => (calendar ? d.totalMonths : d.fixedMilliseconds);

  const len = length(base);
  const reach = Math.abs(len);
  const fits = [...ticks].reverse().find((g) => reach / sizeOf(g) <= CELL_COUNT - 2);
  const tick = wanted && ticks.includes(wanted) ? wanted : fits ?? ticks[0];
  const size = sizeOf(tick);

  // 0 から始める（負の長さなら 0 で終わる）。送れば先が見える
  const firstIndex = (len < 0 ? -(CELL_COUNT - 1) : 0) + pan;
  const cells = Array.from({ length: CELL_COUNT }, (_, i) => {
    const k = firstIndex + i;
    return {
      key: `${tick}:${k}`, from: k * size, to: (k + 1) * size, label: `${k + (len < 0 ? 0 : 1)}`,
      group: DURATION_UNIT_LABEL[tick] ?? GRANULARITY_LABEL[tick],
    };
  });

  const marks: AxisMark[] = [];
  const tone = value instanceof Approximate ? "fuzzy" : "solid";
  marks.push({ shape: "band", from: Math.min(0, len), to: Math.max(0, len), tone });
  if (value instanceof Uncertain) {
    const margin = value.margin;
    // 幅が同じ物差しで測れるときだけ、ありうる範囲を重ねる
    if (margin.isCalendarDependent === calendar && (calendar ? margin.fixedMilliseconds === 0 : true)) {
      marks.push({ shape: "band", from: len - Math.abs(length(margin)), to: len + Math.abs(length(margin)), tone: "envelope" });
    }
  }

  return {
    kind: "duration", tick, ticks, cells, groups: groupsOf(cells), marks,
    lo: cells[0].from, hi: cells[cells.length - 1].to,
  };
};

/** いまより 1 段粗い／細かい目盛り。無ければ undefined */
export const neighborTick = (axis: Axis, direction: "coarser" | "finer"): Granularity | undefined => {
  const i = axis.ticks.indexOf(axis.tick);
  return axis.ticks[direction === "coarser" ? i - 1 : i + 1];
};

/** 目盛りが値の粒度より細かいか（説明の文言に使う） */
export const isTickFinerThan = (axis: Axis, granularity: Granularity): boolean => isFiner(axis.tick, granularity);
