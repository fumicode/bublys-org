import {
  type CalendarUnit, Day, Decade, type Granularity, Hour, Millisecond, Minute, Month, Quarter, Second, Week, Year,
} from "@bublys-org/toki-model";

/**
 * 親の中に並べるときの短い呼び名（「2026年12月18日」→「18」）。
 * 親が分かっている所でだけ使う。単独で出すときは `label`。
 */
export const shortLabel = (unit: CalendarUnit): string => {
  if (unit instanceof Decade) return `${unit.startYear}年代`;
  if (unit instanceof Year) return `${unit.year}年`;
  if (unit instanceof Quarter) return `第${unit.quarter}四半期`;
  if (unit instanceof Month) return `${unit.month}月`;
  if (unit instanceof Week) return `第${unit.week}週`;
  if (unit instanceof Day) return `${unit.day}`;
  if (unit instanceof Hour) return `${unit.hour}時`;
  if (unit instanceof Minute) return `${unit.minute}分`;
  if (unit instanceof Second) return `${unit.second}秒`;
  if (unit instanceof Millisecond) return `${unit.millisecond}`;
  return unit.label;
};

/**
 * その粒度の「中身」として並べてよい粒度（先頭が既定）。
 * 多すぎて並べられないもの（世紀 → 日、秒 → ミリ秒）は入れていない。
 */
export const CHILD_GRANULARITIES: Record<Granularity, readonly Granularity[]> = {
  century: ["decade", "year"],
  decade: ["year", "quarter", "month"],
  year: ["month", "quarter", "week"],
  quarter: ["month", "week", "day"],
  month: ["day", "week"],
  week: ["day"],
  day: ["hour"],
  hour: ["minute"],
  minute: ["second"],
  second: [],
  millisecond: [],
};
