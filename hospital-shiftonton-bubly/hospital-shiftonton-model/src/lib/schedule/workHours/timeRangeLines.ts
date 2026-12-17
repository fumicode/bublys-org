/**
 * 時間帯を文字で書く（原則1行に1つ）
 *
 *   12:00-12:45
 *   15:00-15:15
 *
 * - 1行に1つが原則。空白で区切れば1行に複数も書ける
 * - 区切りは - 〜 ~ のどれでも。時刻は 12:00 / 12 / 翌1:00 / 25:00。全角でもよい
 * - 終わりが始まりより前なら、終わりを翌日と読む（23:30-0:15）
 * - 日をまたぐ勤務（dayStart を渡す）では、dayStart より早い時刻を翌日と読む
 *
 * 読むのは形だけ。休憩が全体の内側か等の不変条件は WorkHours が見る。
 */
import type { TimeRangePlain } from './TimeRange.js';

const DAY = 1440;

/** 1行の読み。空行は ranges が空 */
export type TimeRangeLine =
  | { ranges: TimeRangePlain[]; error?: undefined }
  | { ranges?: undefined; error: string };

export type TimeRangeLinesContext = {
  /** これより早い時刻を翌日と読む（日をまたぐ勤務の始まり）。省略時は送らない */
  dayStart?: number;
};

function normalize(s: string): string {
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/：/g, ':')
    .replace(/[〜～~－ー—–]/g, '-')
    .replace(/[、，,・\t]/g, ' ');
}

const TIME = String.raw`(翌)?(\d{1,2})(?::(\d{2}))?`;
const RANGE = new RegExp(String.raw`^${TIME}-${TIME}$`);

type Time = { minutes: number; nextDay: boolean };

function time(next: string | undefined, h: string, m: string | undefined): Time | undefined {
  const mm = m === undefined ? 0 : Number(m);
  const minutes = Number(h) * 60 + mm;
  if (mm >= 60 || minutes > 2 * DAY) return undefined;
  return { minutes: minutes + (next ? DAY : 0), nextDay: !!next };
}

/** 翌 と書いていない時刻を、base より前にならないよう翌日へ送る */
const notBefore = (t: Time, base: number) => (!t.nextDay && t.minutes < base ? t.minutes + DAY : t.minutes);

export function parseTimeRangeLine(line: string, ctx: TimeRangeLinesContext = {}): TimeRangeLine {
  const words = normalize(line)
    .replace(/\s*-\s*/g, '-')
    .trim()
    .split(/\s+/)
    .filter((w) => w !== '');
  const ranges: TimeRangePlain[] = [];
  for (const w of words) {
    const m = w.match(RANGE);
    if (!m) return { error: `「${w}」が読めない（例: 12:00-12:45）` };
    const s = time(m[1], m[2], m[3]);
    const e = time(m[4], m[5], m[6]);
    if (!s || !e) return { error: `「${w}」の時刻が読めない` };
    const start = ctx.dayStart === undefined ? s.minutes : notBefore(s, ctx.dayStart);
    ranges.push({ start, end: notBefore(e, start) });
  }
  return { ranges };
}

/** 行ごとに読む。返す配列は行と1対1 */
export function parseTimeRangeLines(text: string, ctx: TimeRangeLinesContext = {}): TimeRangeLine[] {
  return text.split('\n').map((line) => parseTimeRangeLine(line, ctx));
}

export function formatClock(m: number): string {
  const mm = ((m % DAY) + DAY) % DAY;
  return `${m >= DAY ? '翌' : ''}${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}`;
}

/** 1行に1つで書く。読み直すと同じ時間帯になる */
export function formatTimeRangeLines(ranges: readonly TimeRangePlain[]): string {
  return ranges.map((r) => `${formatClock(r.start)}-${formatClock(r.end)}`).join('\n');
}
