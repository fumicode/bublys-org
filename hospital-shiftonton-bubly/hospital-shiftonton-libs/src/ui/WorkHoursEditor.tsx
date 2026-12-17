'use client';

/**
 * WorkHoursEditor — 勤務時間の詳細（全体と、休憩または勤務の時間帯）を編集する部品（仮置き）
 *
 * 帯の上で、端をつまむと伸び縮み、真ん中をつまむと動く。空いたところをドラッグすると足せる。
 * 帯の下では、休憩（または勤務）の時間帯を文字で書ける。左に1行1つで書き、右にその行の
 * 時間帯を並べる（行と行が横に揃う）。欄を行き来せずに打てるようにするため。
 *
 * 文字を時間帯に読むのは TimeRangeLinesInterpreter。既定は決まった書き方を読むもの
 * （すぐ出る・オフラインで動く）。LLM などに付け替えるときは、同じ形の関数を渡すだけでよい。
 *
 * 編集中は不変条件を破った途中の形も持てるよう、生の数（WorkHoursDraft）で持つ。
 * 作れるかどうかはドメイン（WorkHoursByBreaks / WorkHoursByWorks）に聞き、作れなければ理由を出す。
 *
 * 純粋な表示部品。Redux は触らない。
 */
import { FC, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  NIGHT_BAND,
  formatTimeRangeLines,
  nightWorkMinutesOf,
  parseTimeRangeLines,
  workHoursFromPlain,
  type TimeRangeLine,
  type TimeRangeLinesContext,
  type WorkHours,
} from "../domain/index.js";

type Raw = { start: number; end: number };

/** 編集中の勤務時間。by は「どちらで書くか」（業務上の意味はなく、書く人の好み） */
export type WorkHoursDraft = {
  by: "breaks" | "works";
  span: Raw;
  entries: Raw[];
  /** 文字の欄が読めていない（読めない行がある・解釈中）とき、その理由。読めていれば無し */
  textIssue?: string;
};

export type BuiltWorkHours =
  | { hours: WorkHours; error?: undefined }
  | { hours?: undefined; error: string };

/** 下書きからドメインの勤務時間を作る。作れなければ理由を返す */
export function buildWorkHours(d: WorkHoursDraft): BuiltWorkHours {
  const word = entryWord(d.by);
  if (d.textIssue) return { error: d.textIssue };
  if (!(d.span.start < d.span.end)) {
    return { error: `全体の時間帯が「始まり < 終わり」になっていない（${clock(d.span.start)}〜${clock(d.span.end)}）` };
  }
  const bad = d.entries.findIndex((e) => !(e.start < e.end));
  if (bad >= 0) {
    return { error: `${word}${bad + 1}の時間帯が「始まり < 終わり」になっていない` };
  }
  try {
    const hours =
      d.by === "breaks"
        ? workHoursFromPlain({ by: "breaks", span: d.span, breaks: d.entries })
        : workHoursFromPlain({ by: "works", span: d.span, works: d.entries });
    return { hours };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** 勤務時間から下書きを作る（書いた形のまま開く） */
export function draftFromWorkHours(h: WorkHours): WorkHoursDraft {
  const plain = h.toPlain();
  return {
    by: plain.by,
    span: { ...plain.span },
    entries: (plain.by === "breaks" ? plain.breaks : plain.works).map((r) => ({ ...r })),
  };
}

/**
 * 開始・終了・休憩分しか無い勤務区分から、最初の下書きを作る。
 * 休憩の位置は分からないので、休憩分の長さで全体の真ん中に置いておく（あとで動かしてもらう）。
 */
export function seedWorkHoursDraft(
  start: number,
  end: number,
  breakMinutes: number,
): WorkHoursDraft {
  const entries: Raw[] = [];
  if (breakMinutes > 0 && end - start > breakMinutes + 2 * SNAP) {
    const mid = Math.round((start + end - breakMinutes) / 2 / SNAP) * SNAP;
    entries.push({ start: mid, end: mid + breakMinutes });
  }
  return { by: "breaks", span: { start, end }, entries };
}

// ── 文字を時間帯に読む口 ──

/** 文字を行ごとの時間帯に読む。返す配列は行と1対1。LLM でも差し替えられるよう非同期 */
export type TimeRangeLinesInterpreter = (
  text: string,
  context: TimeRangeLinesContext,
  signal: AbortSignal,
) => Promise<TimeRangeLine[]>;

/** 既定：決まった書き方（12:00-12:45）を読む */
export const notationInterpreter: TimeRangeLinesInterpreter = async (text, context) =>
  parseTimeRangeLines(text, context);

/** 全体が日をまたぐときだけ、始まりより早い時刻を翌日と読む */
const linesContextOf = (span: Raw): TimeRangeLinesContext =>
  span.end > 1440 ? { dayStart: span.start } : {};

// ── 時刻 ──

const SNAP = 15;
const MAX = 48 * 60;

const entryWord = (by: WorkHoursDraft["by"]) => (by === "breaks" ? "休憩" : "勤務");

function clock(m: number): string {
  const day = m >= 1440 ? "翌" : m < 0 ? "前日" : "";
  const mm = ((m % 1440) + 1440) % 1440;
  return `${day}${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, "0")}`;
}

function parseClock(s: string): number | undefined {
  const m = s.trim().match(/^(翌)?\s*(\d{1,2})[:：](\d{2})$/);
  if (!m) return undefined;
  const v = (m[1] ? 1440 : 0) + Number(m[2]) * 60 + Number(m[3]);
  return v >= 0 && v <= MAX && Number(m[3]) < 60 ? v : undefined;
}

function hm(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}時間${m ? `${m}分` : ""}`;
}

/** 軸 anchor と、つまんで動かした先 m から時間帯を作る。長さは少なくとも1目盛り */
function spanFrom(anchor: number, m: number): Raw {
  return m >= anchor ? { start: anchor, end: Math.max(m, anchor + SNAP) } : { start: m, end: anchor };
}

/**
 * 時間帯ごとの問題（無ければ undefined）。エラーをその時間帯のそばに出すために、どれが悪いかを引く。
 * 判定の正はドメイン（buildWorkHours）で、ここは「どれか」を指すためだけに同じ条件を見る。
 */
export function entryIssues(d: WorkHoursDraft): (string | undefined)[] {
  return d.entries.map((e, i) => {
    // そばに出すので短く（どれと重なるかは、相手も赤くなるので見て分かる）
    if (!(e.start < e.end)) return "逆向き";
    if (e.start < d.span.start || e.end > d.span.end) return "はみ出し";
    const j = d.entries.findIndex((o, k) => k !== i && o.start < o.end && o.start < e.end && e.start < o.end);
    if (j >= 0) return "重なり";
    return undefined;
  });
}

const sameRanges = (a: readonly Raw[], b: readonly Raw[]) =>
  a.length === b.length && a.every((r, i) => r.start === b[i].start && r.end === b[i].end);

// ── 時刻の入力欄（打ち終えたら確定。途中の文字は持つ） ──

const ClockInput: FC<{ value: number; onCommit: (v: number) => void; label: string }> = ({
  value,
  onCommit,
  label,
}) => {
  const [text, setText] = useState(clock(value));
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(clock(value));
    setBad(false);
  }, [value]);
  const commit = () => {
    const v = parseClock(text);
    if (v === undefined) {
      setBad(true);
      return;
    }
    setBad(false);
    if (v !== value) onCommit(v);
  };
  return (
    <input
      className={`e-clock${bad ? " is-bad" : ""}`}
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          // フォームの Enter（勤務区分の確定）より先に、この欄を確定させる
          e.stopPropagation();
          e.preventDefault();
          commit();
        }
      }}
    />
  );
};

// ── 時間帯1つ（TimeRange）を表す部品 ──

const TimeRangeChip: FC<{
  range: Raw;
  kind: WorkHoursDraft["by"];
  /** この時間帯の問題。あればそばに出す */
  issue?: string;
  onRemove?: () => void;
}> = ({ range, kind, issue, onRemove }) => (
  <>
  <span className={`e-range is-${kind}${issue ? " is-bad" : ""}`} title={issue}>
    {clock(range.start)}〜{clock(range.end)}
    <span className="e-range-min">{range.end - range.start}分</span>
    {onRemove && (
      <button
        type="button"
        className="e-range-del"
        aria-label={`${clock(range.start)}〜${clock(range.end)}を消す`}
        onClick={onRemove}
      >
        ×
      </button>
    )}
  </span>
  {issue && <span className="e-line-error">{issue}</span>}
  </>
);

// ── 時間順のアイコン（階段） ──

/**
 * 時間帯を1段ずつ右へずらして積むと階段になる。時間順なら階段がきれいに並び、
 * 順番が違えば段が崩れる。崩れた段は、ボタンに乗ると階段へ揃う（押せば揃うと見せる）。
 */
const STAIRS = [
  // 崩れたときのずれ（横・縦・傾き）。並びの中身とは関係なく、崩れた形をいつも同じに描く
  { dx: 7, dy: 0.6, rot: 9 },
  { dx: -4, dy: -0.4, rot: -7 },
  { dx: 3, dy: 0.5, rot: 6 },
  { dx: -9, dy: 0, rot: -11 },
];

const StairsIcon: FC<{ tidy: boolean }> = ({ tidy }) => (
  <svg className={`e-stairs${tidy ? " is-tidy" : ""}`} viewBox="0 0 24 20" width={24} height={20} aria-hidden>
    {STAIRS.map((d, i) => (
      <rect
        key={i}
        x={i * 4}
        y={1.5 + i * 4.5}
        width={10}
        height={3.2}
        rx={1}
        style={
          {
            "--dx": `${d.dx}px`,
            "--dy": `${d.dy}px`,
            "--rot": `${d.rot}deg`,
            "--delay": `${i * 45}ms`,
          } as React.CSSProperties
        }
      />
    ))}
  </svg>
);

// ── 捨てる穴 ──

/**
 * 引き剥がした時間帯の下に開く黒い穴と、うっすらゴミ箱。falling のときは影が穴へ落ちていき、穴も閉じる。
 * SVG のいちばん最後に描く（手前に出る）ので、2・3段目の上へ持っていっても隠れない。
 */
const TrashHole: FC<{ ghost: Ghost; falling?: boolean }> = ({ ghost, falling }) => {
  const cx = ghost.x + ghost.w / 2;
  const holeY = ghost.y + ghost.h + 9;
  const rx = Math.max(14, Math.min(40, ghost.w / 2 + 6));
  return (
    <g className={`e-trash${falling ? " is-falling" : ""}`} pointerEvents="none">
      <g className="e-hole" style={{ transformOrigin: `${cx}px ${holeY}px` }}>
        <ellipse cx={cx} cy={holeY} rx={rx} ry={5} className="e-hole-pit" />
        {/* うっすらゴミ箱 */}
        <g className="e-trash-icon" transform={`translate(${cx + rx + 3}, ${holeY - 7})`}>
          <rect x={0} y={2} width={9} height={1.4} rx={0.5} />
          <rect x={3} y={0.6} width={3} height={1.6} rx={0.5} />
          <path d="M1 4.2 h7 l-0.7 8.3 h-5.6 z" />
        </g>
      </g>
      <rect
        x={ghost.x} y={ghost.y} width={ghost.w} height={ghost.h} rx={2}
        className={`e-blk is-${ghost.kind} e-ghost`}
        style={{ transformOrigin: `${cx}px ${holeY}px` }}
      />
    </g>
  );
};

// ── 本体 ──

type Props = {
  draft: WorkHoursDraft;
  onChange: (draft: WorkHoursDraft) => void;
  /** 添える注意書き（推して置いた形のときなど） */
  note?: string;
  /** 文字を時間帯に読むもの。省略時は決まった書き方を読む */
  interpret?: TimeRangeLinesInterpreter;
};

type Drag = {
  kind: string;
  index: number;
  grab: number;
  orig: Raw;
  /** つまんだ点（SVG の座標）。上下に引き剥がす判定に使う */
  grabX: number;
  grabY: number;
};

/** 引き剥がした時間帯の影（SVG の座標）。穴は影の下に開く */
type Ghost = { index: number; x: number; y: number; w: number; h: number; kind: WorkHoursDraft["by"] };

/** 上下にこれだけ引くと、全体の帯から剥がれる（SVG の座標） */
const TEAR = 16;
/** 落ちて消えるまでの時間 */
const FALL_MS = 420;

const W = 520;
const PADL = 64;
const PADR = 12;
/** 数直線の帯（1段） */
const TOP = 22;
const LANE = 34;
/**
 * 奥行き：いま触っている方が手前（大きく、帯から浮いて影を落とす）、もう一方は奥（帯に彫った
 * 半透明のくぼみ）。どちらが手前かが、そのまま「何で書いているか」。
 * 奥の方に触ると入れ替わって手前に来る（書き方の切り替えはこれだけ）。
 */
const FRONT = { y: TOP + 3, h: LANE - 6 };
const BACK = { y: TOP + 10, h: LANE - 20 };
const PLATE = { y: TOP + 7, h: LANE - 14 };

export const WorkHoursEditor: FC<Props> = ({ draft, onChange, note, interpret = notationInterpreter }) => {
  const built = buildWorkHours(draft);
  const word = entryWord(draft.by);
  const issues = entryIssues(draft);
  // 手前はいま書いている方、奥はもう一方（書いたものから引き算で出る）
  const derivedKind: WorkHoursDraft["by"] = draft.by === "works" ? "breaks" : "works";
  const derived = built.hours ? (derivedKind === "works" ? built.hours.works : built.hours.breaks) : [];

  // 描く範囲は全体の前後2時間（時間単位）。ドラッグ中は固定する（範囲が動くとつまんだ所がずれる）
  const liveRange = rangeAround(draft.span);
  const [frozen, setFrozen] = useState<Raw | undefined>(undefined);
  const range = frozen ?? liveRange;
  const x = (m: number) => PADL + ((m - range.start) / (range.end - range.start)) * (W - PADL - PADR);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<Drag | undefined>(undefined);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  /** 画面の点を SVG の座標へ */
  const svgPoint = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { px: 0, py: 0 };
    return { px: ((clientX - rect.left) / rect.width) * W, py: ((clientY - rect.top) / rect.height) * H };
  };

  // 引き剥がしているあいだの影と、捨てて落ちていく影
  const [torn, setTorn] = useState<Ghost | undefined>(undefined);
  const tornRef = useRef<Ghost | undefined>(undefined);
  const [falling, setFalling] = useState<(Ghost & { key: number }) | undefined>(undefined);

  const minuteAt = (clientX: number, r: Raw): number => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * W;
    const m = r.start + ((px - PADL) / (W - PADL - PADR)) * (r.end - r.start);
    return Math.max(0, Math.min(MAX, Math.round(m / SNAP) * SNAP));
  };

  useEffect(() => {
    if (!frozen) return;
    const r = frozen;
    const move = (ev: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const m = minuteAt(ev.clientX, r);
      const d = draftRef.current;
      const span = { ...d.span };
      const entries = d.entries.map((e) => ({ ...e }));
      // 端をつまんだら、もう一方の端を軸に伸び縮みする。軸を越えたら向きが入れ替わる
      // （右から左へ引いても「始まり < 終わり」が崩れない。マウスで壊れた形を作らない）
      if (drag.kind === "span-start") Object.assign(span, spanFrom(drag.orig.end, m));
      else if (drag.kind === "span-end") Object.assign(span, spanFrom(drag.orig.start, m));
      else if (drag.kind === "start") entries[drag.index] = spanFrom(drag.orig.end, m);
      else if (drag.kind === "end") entries[drag.index] = spanFrom(drag.orig.start, m);
      else if (drag.kind === "move") {
        // 上下に一定量引くと、全体の帯から剥がれて手について回る（離すと捨てる）。戻せばまた貼り付く
        const { px, py } = svgPoint(ev.clientX, ev.clientY);
        const xr = (v: number) => PADL + ((v - r.start) / (r.end - r.start)) * (W - PADL - PADR);
        if (Math.abs(py - drag.grabY) > TEAR) {
          const ghost: Ghost = {
            index: drag.index,
            x: xr(drag.orig.start) + (px - drag.grabX),
            y: FRONT.y + (py - drag.grabY),
            w: Math.max(2, xr(drag.orig.end) - xr(drag.orig.start)),
            h: FRONT.h,
            kind: d.by,
          };
          tornRef.current = ghost;
          setTorn(ghost);
          // 剥がしているあいだは元の場所に置いたまま（捨てなければ、元に戻る）
          entries[drag.index] = { ...drag.orig };
          onChange({ ...d, span, entries, textIssue: undefined });
          return;
        }
        tornRef.current = undefined;
        setTorn(undefined);
        // 0:00 より前・描ける範囲より後へは出さない（マイナスの時刻を作らない）
        const delta = Math.max(-drag.orig.start, Math.min(MAX - drag.orig.end, m - drag.grab));
        entries[drag.index] = { start: drag.orig.start + delta, end: drag.orig.end + delta };
      }
      onChange({ ...d, span, entries, textIssue: undefined });
    };
    const up = () => {
      dragRef.current = undefined;
      setFrozen(undefined);
      const ghost = tornRef.current;
      if (ghost) {
        // 剥がしたまま離したら、穴に落として捨てる
        tornRef.current = undefined;
        setTorn(undefined);
        const d = draftRef.current;
        onChange({ ...d, entries: d.entries.filter((_, k) => k !== ghost.index), textIssue: undefined });
        const key = Date.now();
        setFalling({ ...ghost, key });
        window.setTimeout(() => setFalling((f) => (f?.key === key ? undefined : f)), FALL_MS + 250);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frozen]);

  const startDrag = (kind: string, index: number) => (ev: React.PointerEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    const m = minuteAt(ev.clientX, range);
    if (kind === "create") {
      const entries = [...draft.entries, { start: m, end: m + SNAP }];
      onChange({ ...draft, entries, textIssue: undefined });
      const { px, py } = svgPoint(ev.clientX, ev.clientY);
      dragRef.current = { kind: "end", index: entries.length - 1, grab: m, orig: { start: m, end: m + SNAP }, grabX: px, grabY: py };
    } else {
      const orig = kind.startsWith("span") ? { ...draft.span } : { ...draft.entries[index] };
      const { px, py } = svgPoint(ev.clientX, ev.clientY);
      dragRef.current = { kind, index, grab: m, orig, grabX: px, grabY: py };
    }
    setFrozen(range);
  };

  /**
   * 奥の時間帯に触る：そちらを手前に出して（書き方を替えて）、そのままつまんで動かせるようにする。
   * 中身はいまの勤務時間の getter から取り直す。奥の方は作れているときにしか出ないので、替えられないことはない
   */
  const grabBack = (index: number) => (ev: React.PointerEvent) => {
    if (!built.hours) return;
    ev.preventDefault();
    ev.stopPropagation();
    const h = built.hours;
    const to = derivedKind;
    const entries = (to === "works" ? h.works : h.breaks).map((r) => ({ start: r.start, end: r.end }));
    onChange({ by: to, span: { start: h.span.start, end: h.span.end }, entries });
    const m = minuteAt(ev.clientX, range);
    const { px, py } = svgPoint(ev.clientX, ev.clientY);
    dragRef.current = { kind: "move", index, grab: m, orig: { ...entries[index] }, grabX: px, grabY: py };
    setFrozen(range);
  };

  // 目盛り（2時間ごと。範囲が広ければ4時間ごと）
  const step = range.end - range.start > 16 * 60 ? 240 : 120;
  const ticks: number[] = [];
  for (let m = Math.ceil(range.start / step) * step; m <= range.end; m += step) ticks.push(m);
  // 夜勤時間帯（毎日くり返す）
  const bands = [-1440, 0, 1440]
    .map((d) => ({ start: Math.max(range.start, NIGHT_BAND.start + d), end: Math.min(range.end, NIGHT_BAND.end + d) }))
    .filter((b) => b.start < b.end);

  const H = TOP + LANE + 6;
  /** 奥の上の縁に落ちる影（彫ってあるように見せる） */
  const shade = (s0: number, s1: number) => (
    <rect x={x(s0)} y={BACK.y} width={Math.max(2, x(s1) - x(s0))} height={3} rx={1} className="e-sunk-shade" pointerEvents="none" />
  );

  /** 奥：いま書いていない方（引き算で出たもの）。触ると手前に来る */
  const backLayer = (
    <g key={`back-${derivedKind}`} className="e-back">
      {derived.map((t, i) => (
        <g key={i}>
          <rect
            x={x(t.start)} y={BACK.y} width={Math.max(2, x(t.end) - x(t.start))} height={BACK.h} rx={2}
            className={`e-blk is-${derivedKind}`} onPointerDown={grabBack(i)}
          >
            <title>{entryWord(derivedKind)}を手前に出して動かす</title>
          </rect>
          {shade(t.start, t.end)}
        </g>
      ))}
    </g>
  );
  /** 手前：いま書いている方（つまんで動かす・端で伸び縮み・引き剥がして捨てる） */
  const frontLayer = (
    <g key={`front-${draft.by}`} className="e-front">
      {draft.entries.map((e, i) => (
        <g key={i} className={torn?.index === i ? "is-lifted" : undefined}>
          <rect
            x={x(e.start)} y={FRONT.y} width={Math.max(2, x(e.end) - x(e.start))} height={FRONT.h} rx={2}
            className={`e-blk is-${draft.by}${issues[i] ? " is-bad" : ""}`} onPointerDown={startDrag("move", i)}
          />
          <rect x={x(e.start) - 4} y={FRONT.y} width={8} height={FRONT.h} className="e-handle" onPointerDown={startDrag("start", i)} />
          <rect x={x(e.end) - 4} y={FRONT.y} width={8} height={FRONT.h} className="e-handle" onPointerDown={startDrag("end", i)} />
        </g>
      ))}
    </g>
  );

  return (
    <StyledEditor>
      <div className="e-head">
        <span className="e-span">
          全体
          <ClockInput label="全体の始まり" value={draft.span.start} onCommit={(v) => onChange({ ...draft, span: { ...draft.span, start: v } })} />
          〜
          <ClockInput label="全体の終わり" value={draft.span.end} onCommit={(v) => onChange({ ...draft, span: { ...draft.span, end: v } })} />
        </span>
      </div>

      <svg ref={svgRef} className="e-timeline" viewBox={`0 0 ${W} ${H}`}>
        {bands.map((b, i) => (
          <rect key={i} x={x(b.start)} y={14} width={x(b.end) - x(b.start)} height={H - 14} className="e-band" />
        ))}
        {ticks.map((m) => (
          <g key={m}>
            <line x1={x(m)} x2={x(m)} y1={14} y2={H} className={m % 1440 === 0 ? "e-day" : "e-tick"} />
            <text x={x(m)} y={10} className="e-tick-label">{clock(m)}</text>
          </g>
        ))}
        {/* 1段：全体の板の上に、いま書いている方が浮いた板（手前）、もう一方が彫ったくぼみ（奥） */}
        <text x={PADL - 6} y={TOP + LANE / 2} className="e-row-label">{word}で書く</text>
        <text x={PADL - 6} y={TOP + LANE / 2 + 10} className="e-row-sub">奥を触ると交代</text>
        <rect x={PADL} y={TOP} width={W - PADL - PADR} height={LANE} className="e-track" onPointerDown={startDrag("create", -1)} />
        <rect x={x(draft.span.start)} y={PLATE.y} width={Math.max(2, x(draft.span.end) - x(draft.span.start))} height={PLATE.h} rx={3} className="e-span-bar" onPointerDown={startDrag("create", -1)} />
        <rect x={x(draft.span.start) - 5} y={TOP} width={10} height={LANE} className="e-handle" onPointerDown={startDrag("span-start", -1)} />
        <rect x={x(draft.span.end) - 5} y={TOP} width={10} height={LANE} className="e-handle" onPointerDown={startDrag("span-end", -1)} />
        {/* 奥から順に描く */}
        {backLayer}
        {frontLayer}
        {/* 引き剥がした影と、その下に開く穴。離すと穴に落ちて消える（いちばん手前に描く） */}
        {torn && <TrashHole ghost={torn} />}
        {falling && <TrashHole key={falling.key} ghost={falling} falling />}
      </svg>

      <EntriesText draft={draft} onChange={onChange} interpret={interpret} />

      {note && <div className="e-note">{note}</div>}
      {built.hours ? (
        <div className="e-result">
          実働 <b>{hm(built.hours.workMinutes)}</b>
          <span className="e-sep">／</span>
          夜勤時間帯（16:30〜翌8:30）にかかる実働 <b>{hm(nightWorkMinutesOf(built.hours))}</b>
        </div>
      ) : (
        <div className="e-error" role="alert">作れない：{built.error}</div>
      )}
    </StyledEditor>
  );
};

/**
 * 休憩（または勤務）の時間帯を文字で書く欄。左に1行1つで書き、右に各行の時間帯を横に揃えて並べる。
 *
 * 真実は下書きの entries。文字は書くための写しで、帯をドラッグして entries が変わったら書き直す。
 * 文字が全部読めたら entries に入れる。読めない行があれば entries は動かさず、理由（textIssue）を持たせる。
 */
const EntriesText: FC<{
  draft: WorkHoursDraft;
  onChange: (draft: WorkHoursDraft) => void;
  interpret: TimeRangeLinesInterpreter;
}> = ({ draft, onChange, interpret }) => {
  const word = entryWord(draft.by);
  const [text, setText] = useState(() => formatTimeRangeLines(draft.entries));
  // 行ごとの読み。undefined は解釈中
  const [lines, setLines] = useState<TimeRangeLine[] | undefined>(() =>
    draft.entries.map((r) => ({ ranges: [r] })),
  );
  // 文字から読んで入れた entries。これと違う entries が来たら、外（ドラッグ等）で変わったので書き直す
  const readRef = useRef<Raw[]>(draft.entries);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const ctxKey = JSON.stringify(linesContextOf(draft.span));

  useEffect(() => {
    if (sameRanges(readRef.current, draft.entries)) return;
    readRef.current = draft.entries;
    setText(formatTimeRangeLines(draft.entries));
    setLines(draft.entries.map((r) => ({ ranges: [r] })));
  }, [draft.entries]);

  const write = (t: string) => {
    setText(t);
    setLines(undefined);
    onChange({ ...draftRef.current, textIssue: "解釈中" });
  };

  // 文字が変わったら読む（解釈中に次の文字が来たら、前の読みは捨てる）
  useEffect(() => {
    if (lines !== undefined) return;
    const ac = new AbortController();
    interpret(text, JSON.parse(ctxKey), ac.signal).then(
      (result) => {
        if (ac.signal.aborted) return;
        setLines(result);
        const d = draftRef.current;
        const bad = result.findIndex((l) => l.error !== undefined);
        if (bad >= 0) {
          onChange({ ...d, textIssue: `${word}の${bad + 1}行目：${result[bad].error}` });
          return;
        }
        const entries = result.flatMap((l) => l.ranges ?? []);
        readRef.current = entries;
        onChange({ ...d, entries, textIssue: undefined });
      },
      (e) => {
        if (ac.signal.aborted) return;
        setLines([]);
        onChange({ ...draftRef.current, textIssue: `読めなかった：${String(e?.message ?? e)}` });
      },
    );
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, lines, ctxKey, interpret]);

  const textLines = text.split("\n");

  // 行 i の j 番目が entries の何番目か（全部読めて entries に入っているときだけ引ける）
  const issues = entryIssues(draft);
  const settled = draft.textIssue === undefined && lines !== undefined;
  const offsets = (lines ?? []).reduce<number[]>((acc, l, k) => [...acc, (acc[k] ?? 0) + (l.ranges?.length ?? 0)], []);
  const issueOf = (i: number, j: number) => (settled ? issues[(i === 0 ? 0 : offsets[i - 1]) + j] : undefined);

  /** i 行目の j 番目の時間帯を消す。その行が空になれば行ごと消す（文字を書き直して読み直す） */
  const removeAt = (i: number, j: number) => {
    const rest = (lines?.[i]?.ranges ?? []).filter((_, k) => k !== j);
    const next = textLines.flatMap((line, k) =>
      k !== i ? [line] : rest.length === 0 ? [] : [formatTimeRangeLines(rest).replace(/\n/g, " ")],
    );
    write(next.join("\n"));
  };

  // 時間順に並べ直す。読めない行があるときは並べない（その行をどこへ置くか決められない）
  const readable = lines !== undefined && lines.every((l) => l.error === undefined);
  const all = readable ? lines.flatMap((l) => l.ranges ?? []) : [];
  const sorted = [...all].sort((a, b) => a.start - b.start || a.end - b.end);
  const inOrder = readable && formatTimeRangeLines(sorted) === text;
  const sortByTime = () => write(formatTimeRangeLines(sorted));
  return (
    <div className="e-text">
      <div className="e-text-head">
        <span>{word}（1行に1つ）</span>
        <span className="e-text-tools">
          <button
            type="button"
            className={`e-sort${inOrder ? " is-in-order" : ""}`}
            aria-label="時間順に並べる"
            disabled={!readable || inOrder}
            title={!readable ? "読めない行があるので並べられない" : inOrder ? "時間順に並んでいる" : "時間順に並べる"}
            onClick={sortByTime}
          >
            <StairsIcon tidy={inOrder} />
          </button>
        </span>
      </div>
      <div className="e-text-cols">
        <textarea
          aria-label={`${word}の時間帯`}
          value={text}
          rows={Math.max(2, textLines.length)}
          wrap="off"
          spellCheck={false}
          placeholder={"12:00-12:45\n15:00-15:15"}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            // Enter は改行（勤務区分の確定へ流さない）
            if (e.key === "Enter") e.stopPropagation();
          }}
        />
        <ol className="e-lines" aria-label={`読んだ${word}`}>
          {textLines.map((_, i) => {
            const l = lines?.[i];
            return (
              <li key={i}>
                {lines === undefined ? (
                  <span className="e-line-pending">…</span>
                ) : l?.error !== undefined ? (
                  <span className="e-line-error" title={l.error}>{l.error}</span>
                ) : (
                  l?.ranges.map((r, j) => (
                    <TimeRangeChip
                      key={j}
                      range={r}
                      kind={draft.by}
                      issue={issueOf(i, j)}
                      onRemove={() => removeAt(i, j)}
                    />
                  ))
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};

function rangeAround(span: Raw): Raw {
  let start = Math.floor((Math.min(span.start, span.end) - 120) / 60) * 60;
  let end = Math.ceil((Math.max(span.start, span.end) + 120) / 60) * 60;
  if (end - start < 10 * 60) {
    const pad = (10 * 60 - (end - start)) / 2;
    start = Math.floor((start - pad) / 60) * 60;
    end = Math.ceil((end + pad) / 60) * 60;
  }
  return { start: Math.max(0, start), end: Math.min(MAX, end) };
}

/** 文字の欄の1行の高さ。左の行と右の行をこれで揃える */
const LINE = 24;
const TEXT_PAD = 3;

const StyledEditor = styled.div`
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  padding: 8px;
  background: #fff;
  font-size: 0.85em;

  .e-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .e-label {
    color: #888;
  }

  .e-span {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .e-clock {
    width: 62px;
    font: inherit;
    padding: 1px 4px;
    border: 1px solid #ccc;
    border-radius: 3px;
    &.is-bad {
      border-color: #d32f2f;
      background: #fff0f0;
    }
  }

  .e-timeline {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible; /* 引き剥がした時間帯は帯の外へも持ち出せる */
    margin: 6px 0 2px;
    position: relative;
    z-index: 1; /* 引き剥がした影は下の欄より手前 */
    user-select: none;
    touch-action: none;
  }
  .e-band {
    fill: rgba(110, 80, 200, 0.1);
  }
  .e-tick {
    stroke: #eee;
  }
  .e-day {
    stroke: #555;
    stroke-dasharray: 3 3;
  }
  .e-tick-label {
    font-size: 9px;
    fill: #888;
    text-anchor: middle;
  }
  .e-row-label {
    font-size: 10px;
    fill: #444;
    font-weight: 600;
    text-anchor: end;
  }
  .e-row-sub {
    font-size: 8px;
    fill: #999;
    text-anchor: end;
  }
  .e-track {
    fill: transparent;
    cursor: crosshair;
  }
  .e-span-bar {
    fill: #dfe3e8;
    fill-opacity: 0.75;
    stroke: #9aa3ad;
    cursor: crosshair;
    filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.12));
  }
  .e-handle {
    fill: rgba(0, 0, 0, 0.001);
    cursor: ew-resize;
    &:hover {
      fill: rgba(0, 0, 0, 0.18);
    }
  }
  .e-blk {
    stroke-width: 1.2;
    transition: filter 0.15s, fill-opacity 0.15s;
    &.is-works {
      fill: #c8efd4;
      stroke: #3a9d5d;
    }
    &.is-breaks {
      fill: #fde2c2;
      stroke: #e08a2c;
    }
    &.is-bad {
      fill: #ffcdd2;
      stroke: #d32f2f;
      stroke-width: 1.8;
    }
  }
  /* 手前：不透明で、帯から浮いて下に影を落とす。触れるともう少し浮く */
  .e-front {
    animation: e-rise 0.24s cubic-bezier(0.34, 1.5, 0.64, 1);
    transform-box: fill-box;
    transform-origin: center;
    g > .e-blk:first-child {
      cursor: grab;
      filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.28));
      &:hover {
        filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.35));
      }
    }
  }
  /* 奥：帯に彫った半透明のくぼみ。下の帯や夜勤の色が透ける。触れると少し濃くなる（呼んでいる） */
  .e-back {
    animation: e-sink 0.24s ease-out;
    transform-box: fill-box;
    transform-origin: center;
    .e-blk {
      fill-opacity: 0.4;
      stroke-opacity: 0.55;
      cursor: pointer;
      &:hover {
        fill-opacity: 0.75;
        stroke-opacity: 1;
      }
    }
  }
  .e-sunk-shade {
    fill: rgba(0, 0, 0, 0.14);
  }
  @keyframes e-rise {
    from { transform: translateY(4px) scaleY(0.6); opacity: 0.5; }
    to { transform: none; opacity: 1; }
  }
  @keyframes e-sink {
    from { transform: translateY(-4px) scaleY(1.6); opacity: 0.6; }
    to { transform: none; opacity: 1; }
  }

  /* 引き剥がし中：元の場所は抜け殻（点線）にする */
  .e-front .is-lifted .e-blk:first-child {
    fill: transparent;
    stroke-dasharray: 3 2;
    opacity: 0.6;
    filter: none;
  }
  .e-ghost {
    filter: drop-shadow(0 4px 3px rgba(0, 0, 0, 0.3));
    opacity: 0.9;
  }
  .e-hole {
    animation: e-hole-open 0.18s ease-out;
  }
  .e-hole-pit {
    fill: #111;
    filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.35));
  }
  .e-trash-icon {
    fill: #999;
    opacity: 0.45;
  }
  /* 落ちる：影が穴の中心へ縮みながら沈み、少し遅れて穴が閉じる */
  .e-trash.is-falling .e-ghost {
    animation: e-fall ${FALL_MS}ms cubic-bezier(0.55, 0, 0.9, 0.4) forwards;
  }
  .e-trash.is-falling .e-hole {
    animation: e-hole-close 0.22s ease-in ${FALL_MS - 60}ms forwards;
  }
  @keyframes e-hole-open {
    from { transform: scale(0.2); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }
  @keyframes e-hole-close {
    to { transform: scale(0); opacity: 0; }
  }
  @keyframes e-fall {
    0% { transform: none; opacity: 1; }
    30% { transform: translateY(-3px) scale(0.95); opacity: 1; }
    100% { transform: translateY(2px) scale(0.05, 0.02); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .e-hole,
    .e-front,
    .e-back,
    .e-trash.is-falling .e-ghost,
    .e-trash.is-falling .e-hole {
      animation: none;
    }
    .e-trash.is-falling {
      display: none;
    }
  }

  /* 文字で書く欄：左の行と右の行を同じ高さで揃える */
  .e-text {
    margin: 6px 0 4px;
  }
  /* 見出しも本体と同じ2カラム。右のカラムの右上に並べ替えのボタン */
  .e-text-head {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px;
    align-items: end;
    color: #888;
    margin-bottom: 2px;
  }
  .e-text-tools {
    text-align: right;
  }
  .e-sort {
    display: inline-flex;
    border: 1px solid #ccc;
    background: #fff;
    border-radius: 4px;
    padding: 2px 4px;
    cursor: pointer;
    transition: border-color 0.2s, background 0.2s;
    &:disabled {
      cursor: default;
    }
    /* 時間順：きれいな階段で、静かに休む */
    &.is-in-order {
      border-color: #c8e6c9;
      background: #f4fbf4;
    }
    /* 押せるとき：乗ると揃う */
    &:not(:disabled):hover {
      border-color: #e08a2c;
      background: #fff7ee;
    }
  }
  .e-stairs {
    overflow: visible; /* 崩れた段が枠からはみ出しても切らない */
  }
  .e-stairs rect {
    fill: #e08a2c;
    transform-box: fill-box;
    transform-origin: center;
    /* 崩れた段 */
    transform: translate(var(--dx), var(--dy)) rotate(var(--rot));
    /* 戻るときは、ゆっくり崩れる */
    transition: transform 0.35s ease-in;
  }
  .e-stairs.is-tidy rect {
    fill: #66bb6a;
    transform: none;
  }
  .e-sort:disabled:not(.is-in-order) .e-stairs rect {
    fill: #c4c4c4;
  }
  /* 乗ると、段が1つずつ弾むように階段へ揃う */
  .e-sort:not(:disabled):hover .e-stairs rect {
    transform: none;
    transition: transform 0.45s cubic-bezier(0.34, 1.7, 0.64, 1) var(--delay);
  }
  @media (prefers-reduced-motion: reduce) {
    .e-stairs rect,
    .e-sort:not(:disabled):hover .e-stairs rect {
      transition: none;
    }
  }
  .e-text-cols {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px;
    align-items: start;
  }
  .e-text-cols textarea {
    box-sizing: border-box;
    width: 100%;
    margin: 0;
    padding: ${TEXT_PAD}px 6px;
    border: 1px solid #ccc;
    border-radius: 3px;
    font-family: ui-monospace, Menlo, monospace;
    font-size: 13px;
    line-height: ${LINE}px;
    resize: none;
    overflow-x: auto;
    overflow-y: hidden;
    white-space: pre;
  }
  .e-lines {
    list-style: none;
    margin: 0;
    padding: ${TEXT_PAD + 1}px 0 0; /* textarea の枠（1px）＋上の余白と揃える */
    li {
      height: ${LINE}px;
      display: flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
      overflow: hidden;
    }
  }
  .e-range {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: ${LINE - 4}px;
    box-sizing: border-box;
    padding: 0 6px;
    border-radius: 3px;
    border: 1px solid;
    &.is-breaks {
      background: #fde2c2;
      border-color: #e08a2c;
    }
    &.is-works {
      background: #c8efd4;
      border-color: #3a9d5d;
    }
    &.is-bad {
      background: #ffcdd2;
      border-color: #d32f2f;
    }
  }
  .e-range-min {
    color: #777;
    font-size: 0.9em;
  }
  .e-range-del {
    border: none;
    background: none;
    padding: 0 0 0 2px;
    font: inherit;
    line-height: 1;
    color: #999;
    cursor: pointer;
    &:hover {
      color: #d32f2f;
    }
  }
  .e-line-pending {
    color: #bbb;
  }
  .e-line-error {
    color: #c62828;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .e-result {
    color: #444;
    .e-sep {
      color: #ccc;
      margin: 0 4px;
    }
  }
  .e-error {
    color: #c62828;
  }
  .e-note {
    color: #8d6e00;
    background: #fff8e1;
    border-radius: 3px;
    padding: 2px 6px;
    margin-bottom: 4px;
  }
`;
