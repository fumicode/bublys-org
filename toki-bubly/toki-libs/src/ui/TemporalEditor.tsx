/**
 * **時間の値を調整する部品**（プレゼンテーショナル）。
 *
 * 値は不変なので、どの操作も「次の値」を `onChange` に渡すだけ。
 * 作れない値（実在しない日付・終わりが始まりより前の区間）になる操作は、
 * `onReject` に理由を渡して何も変えない。
 *
 * ## 調整の決まり
 *
 * - **梯子の段は粒度。** 段の ◀ ▶ は「その粒度の歩幅でずらす」（値の粒度は変わらない）。
 *   「12月18日」を月の段で進めると「1月18日」。
 * - **粒度を変えるのは、段のボタン**（あらくする／こまかくする）。
 *   こまかくするのは「中のどれか 1 つを選ぶ」ことで、最初の 1 つに着く。
 * - 段に出ている札・中身の札は、どれも掴める／ダブルクリックで開ける。
 */
import { FC, ReactNode, useState } from "react";
import styled from "styled-components";
import {
  Approximate, CalendarUnit, DURATION_UNITS, Day, Duration, type DurationUnit, GRANULARITIES,
  GRANULARITY_LABEL, type Granularity, Instant, TIME_GRANULARITIES, type TemporalKind, type TemporalObject,
  TemporalValue, TimeOfDay, TimeOfDayRange, TimeRange, type TimeRangeBound, Uncertain, isFiner,
} from "@bublys-org/toki-model";
import { DropSlot } from "./DropSlot.js";
import { TemporalChip } from "./TemporalChip.js";
import { CHILD_GRANULARITIES, shortLabel } from "./shortLabel.js";

export type EditorProps<T extends TemporalObject = TemporalObject> = {
  value: T;
  onChange: (next: TemporalObject) => void;
  /** 作れない値になる操作をしたとき、その理由 */
  onReject?: (reason: string) => void;
};

/** 次の値を作ってみて、作れたら渡す。作れなければ理由を渡す */
const attempt = (
  make: () => TemporalObject,
  { onChange, onReject }: Pick<EditorProps, "onChange" | "onReject">,
): void => {
  try {
    onChange(make());
  } catch (e) {
    onReject?.(e instanceof Error ? e.message : String(e));
  }
};

const POSITION_KINDS: readonly TemporalKind[] = [...GRANULARITIES, "instant"];

// ---------------------------------------------------------------------------

/** 値の種類に合った調整の部品を出す */
export const TemporalEditor: FC<EditorProps> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  if (value instanceof CalendarUnit) return <CalendarUnitEditor value={value} {...p} />;
  if (value instanceof Instant) return <InstantEditor value={value} {...p} />;
  if (value instanceof TimeRange) return <TimeRangeEditor value={value} {...p} />;
  if (value instanceof Duration) return <DurationEditor value={value} {...p} />;
  if (value instanceof TimeOfDay) return <TimeOfDayEditor value={value} {...p} />;
  if (value instanceof TimeOfDayRange) return <TimeOfDayRangeEditor value={value} {...p} />;
  if (value instanceof Approximate) return <ApproximateEditor value={value} {...p} />;
  if (value instanceof Uncertain) return <UncertainEditor value={value} {...p} />;
  return null;
};

// --- 段 ---------------------------------------------------------------------

type RowProps = {
  name: string;
  current?: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  children?: ReactNode;
  action?: { label: string; onClick: () => void };
};

const Row: FC<RowProps> = ({ name, current, onPrev, onNext, children, action }) => (
  <div className="e-row" data-current={current ? "" : undefined}>
    <span className="e-name">{name}</span>
    <button type="button" className="e-step" onClick={onPrev} disabled={!onPrev} aria-label={`${name}を1つ前へ`}>
      ◀
    </button>
    <span className="e-mid">{children}</span>
    <button type="button" className="e-step" onClick={onNext} disabled={!onNext} aria-label={`${name}を1つ後へ`}>
      ▶
    </button>
    {action ? (
      <button type="button" className="e-action" onClick={action.onClick}>
        {action.label}
      </button>
    ) : (
      <span className="e-action is-empty" />
    )}
  </div>
);

// --- 暦の単位 ----------------------------------------------------------------

/** 作れる範囲の外（年 1〜9999）に出るときは undefined */
const safeUnit = (make: () => CalendarUnit): CalendarUnit | undefined => {
  try {
    return make();
  } catch {
    return undefined;
  }
};

export const CalendarUnitEditor: FC<EditorProps<CalendarUnit>> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  return (
    <StyledEditor>
      <div className="e-ladder" role="group" aria-label="粒度の梯子">
        {GRANULARITIES.map((g) => {
          const own = g === value.granularity;
          const finer = isFiner(g, value.granularity);
          const at = finer ? undefined : safeUnit(() => value.to(g));
          return (
            <Row
              key={g}
              name={GRANULARITY_LABEL[g]}
              current={own}
              onPrev={finer ? undefined : () => attempt(() => value.shiftBy(-1, g), p)}
              onNext={finer ? undefined : () => attempt(() => value.shiftBy(1, g), p)}
              action={
                own
                  ? undefined
                  : {
                      label: finer ? "こまかくする" : "あらくする",
                      onClick: () => attempt(() => value.to(g), p),
                    }
              }
            >
              {at && <TemporalChip value={at} selected={own} />}
            </Row>
          );
        })}
      </div>
      <UnitChildren unit={value} />
      <SpanFacts span={value} />
    </StyledEditor>
  );
};

/** 中身 ── その単位に重なる、より細かい単位を並べる。月を日に割るときは暦の形（月曜始まり） */
const UnitChildren: FC<{ unit: CalendarUnit }> = ({ unit }) => {
  const choices = CHILD_GRANULARITIES[unit.granularity];
  const [picked, setPicked] = useState<Granularity | undefined>(undefined);
  if (choices.length === 0) return null;
  const granularity = picked && choices.includes(picked) ? picked : choices[0];
  const children = unit.units(granularity, { limit: 400 });
  const asCalendar = granularity === "day" && unit.granularity !== "week";
  const blanks = asCalendar ? (children[0] as Day).dayOfWeek - 1 : 0;

  return (
    <section className="e-section">
      <header className="e-section-head">
        <span>中身</span>
        {choices.map((g) => (
          <button
            key={g}
            type="button"
            className="e-tab"
            data-current={g === granularity ? "" : undefined}
            onClick={() => setPicked(g)}
          >
            {GRANULARITY_LABEL[g]}
          </button>
        ))}
      </header>
      {asCalendar && (
        <div className="e-grid is-calendar e-weekdays" aria-hidden>
          {["月", "火", "水", "木", "金", "土", "日"].map((w) => <span key={w}>{w}</span>)}
        </div>
      )}
      <div className={`e-grid${asCalendar ? " is-calendar" : ""}`}>
        {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
        {children.map((child) => (
          <span key={child.notation} className="e-cell" data-outside={unit.contains(child) ? undefined : ""}>
            <TemporalChip value={child} text={shortLabel(child)} bare />
          </span>
        ))}
      </div>
    </section>
  );
};

/** 区間について言えること ── 始まり・終わり（含まない）・長さ */
const SpanFacts: FC<{ span: CalendarUnit | TimeRange }> = ({ span }) => (
  <section className="e-section">
    <header className="e-section-head"><span>この区間</span></header>
    <dl className="e-facts">
      <dt>始まり</dt>
      <dd><TemporalChip value={span.start} /></dd>
      <dt>終わり（含まない）</dt>
      <dd><TemporalChip value={span.end} /></dd>
      <dt>長さ</dt>
      <dd><TemporalChip value={span.duration()} /></dd>
    </dl>
  </section>
);

// --- 一点 -------------------------------------------------------------------

export const InstantEditor: FC<EditorProps<Instant>> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  return (
    <StyledEditor>
      <div className="e-ladder" role="group" aria-label="粒度の梯子">
        {GRANULARITIES.map((g) => {
          const at = safeUnit(() => CalendarUnit.containing(g, value));
          return (
            <Row
              key={g}
              name={GRANULARITY_LABEL[g]}
              onPrev={() => attempt(() => value.minus(Duration.ofGranularity(1, g)), p)}
              onNext={() => attempt(() => value.plus(Duration.ofGranularity(1, g)), p)}
              action={at && { label: "この区間にする", onClick: () => onChange(at) }}
            >
              {at && <TemporalChip value={at} />}
            </Row>
          );
        })}
      </div>
      <p className="e-note">一点は幅を持たない。段の札は、この一点を含む区間。</p>
    </StyledEditor>
  );
};

// --- 長さ -------------------------------------------------------------------

const DURATION_UNIT_LABEL: Record<DurationUnit, string> = {
  years: "年", months: "か月", weeks: "週間", days: "日", hours: "時間", minutes: "分", seconds: "秒", milliseconds: "ミリ秒",
};

export const DurationEditor: FC<EditorProps<Duration>> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  const balanced = value.balanced();
  return (
    <StyledEditor>
      <div className="e-ladder" role="group" aria-label="長さの成分">
        {DURATION_UNITS.map((unit) => (
          <Row
            key={unit}
            name={DURATION_UNIT_LABEL[unit]}
            current={value.get(unit) !== 0}
            onPrev={() => attempt(() => value.with(unit, value.get(unit) - 1), p)}
            onNext={() => attempt(() => value.with(unit, value.get(unit) + 1), p)}
          >
            <input
              className="e-number"
              type="number"
              aria-label={DURATION_UNIT_LABEL[unit]}
              value={value.get(unit)}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n)) attempt(() => value.with(unit, n), p);
              }}
            />
          </Row>
        ))}
      </div>
      <p className="e-note">
        {value.isCalendarDependent
          ? "年・月を含むので、暦の上に置くまで長さは決まらない（1か月が何日かは月による）。"
          : "固定の長さ。"}
        言われた単位のまま持つ（90分を1時間30分に直さない）。
      </p>
      {!balanced.equals(value) && (
        <div className="e-inline">
          <span>繰り上げると</span>
          <TemporalChip value={balanced} />
          <button type="button" className="e-action" onClick={() => onChange(balanced)}>
            繰り上げる
          </button>
        </div>
      )}
    </StyledEditor>
  );
};

// --- 日付なしの時刻 ----------------------------------------------------------

const TIME_VALUE: Record<(typeof TIME_GRANULARITIES)[number], (t: TimeOfDay) => number | undefined> = {
  hour: (t) => t.hour,
  minute: (t) => t.minute,
  second: (t) => t.second,
  millisecond: (t) => t.millisecond,
};

export const TimeOfDayEditor: FC<EditorProps<TimeOfDay>> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  return (
    <StyledEditor>
      <div className="e-ladder" role="group" aria-label="時刻の梯子">
        <Row
          name="日"
          onPrev={() => attempt(() => value.withDayOffset(value.dayOffset - 1), p)}
          onNext={() => attempt(() => value.withDayOffset(value.dayOffset + 1), p)}
        >
          <span className="e-plain">{value.dayOffsetLabel || "基準の日"}</span>
        </Row>
        {TIME_GRANULARITIES.map((g) => {
          const said = !isFiner(g, value.granularity);
          const own = g === value.granularity;
          return (
            <Row
              key={g}
              name={GRANULARITY_LABEL[g]}
              current={own}
              onPrev={said ? () => attempt(() => value.shift(-1, g), p) : undefined}
              onNext={said ? () => attempt(() => value.shift(1, g), p) : undefined}
              action={
                own
                  ? undefined
                  : said
                    ? { label: "ここまでにする", onClick: () => attempt(() => value.truncate(g), p) }
                    : { label: "ここまで言う", onClick: () => attempt(() => value.refine(g), p) }
              }
            >
              <span className="e-plain">{said ? TIME_VALUE[g](value) : "（言わない）"}</span>
            </Row>
          );
        })}
      </div>
      <p className="e-note">
        日付は決まっていない。言っていない単位は持たない（6時 と 6時0分 は別の値）。
      </p>
      <PlaceOnDay place={(day) => value.on(day)} />
    </StyledEditor>
  );
};

/** 日を落とすと、その日に置いた値が出る（日付なしの時刻 → 暦の上の区間） */
const PlaceOnDay: FC<{ place: (day: Day) => TemporalObject }> = ({ place }) => {
  const [day, setDay] = useState<Day | undefined>(undefined);
  return (
    <section className="e-section">
      <header className="e-section-head"><span>暦の上に置く</span></header>
      <DropSlot accept={["day"]} hint="日を落とす" onDropValue={(v) => v instanceof Day && setDay(v)}>
        {day && (
          <>
            <TemporalChip value={day} />
            <span>に置くと</span>
            <TemporalChip value={place(day)} />
          </>
        )}
      </DropSlot>
    </section>
  );
};

// --- 区間 -------------------------------------------------------------------

const BoundRow: FC<{
  name: string;
  bound: TimeRangeBound;
  accept: readonly TemporalKind[];
  /** 次の端を作る手順を受け取る（作れなければ、受け取った側が理由を出す） */
  onBound: (make: () => TimeRangeBound) => void;
}> = ({ name, bound, accept, onBound }) => {
  // 端が一点なら分の歩幅で、暦の単位ならその単位の歩幅で動かす
  const step = (n: number) =>
    bound instanceof Instant ? bound.plus(Duration.minutes(n)) : bound.shift(n);
  return (
    <div className="e-bound">
      <Row name={name} onPrev={() => onBound(() => step(-1))} onNext={() => onBound(() => step(1))}>
        <TemporalChip value={bound} />
      </Row>
      <DropSlot
        accept={accept}
        hint={`別の値を落として${name}を差し替える`}
        onDropValue={(v) => (v instanceof Instant || v instanceof CalendarUnit) && onBound(() => v)}
      />
    </div>
  );
};

export const TimeRangeEditor: FC<EditorProps<TimeRange>> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  return (
    <StyledEditor>
      <BoundRow
        name="始まり"
        bound={value.from}
        accept={POSITION_KINDS}
        onBound={(from) => attempt(() => TimeRange.of(from(), value.to), p)}
      />
      <BoundRow
        name="終わり"
        bound={value.to}
        accept={POSITION_KINDS}
        onBound={(to) => attempt(() => TimeRange.of(value.from, to()), p)}
      />
      <p className="e-note">
        端は言われた粒度のまま持つ。端が暦の単位なら、その単位の全体が入る。
      </p>
      <SpanFacts span={value} />
    </StyledEditor>
  );
};

export const TimeOfDayRangeEditor: FC<EditorProps<TimeOfDayRange>> = ({ value, onChange, onReject }) => {
  const p = { onChange, onReject };
  const bound = (name: string, time: TimeOfDay, make: (t: TimeOfDay) => TimeOfDayRange) => (
    <div className="e-bound">
      <Row
        name={name}
        onPrev={() => attempt(() => make(time.shift(-1)), p)}
        onNext={() => attempt(() => make(time.shift(1)), p)}
      >
        <TemporalChip value={time} />
      </Row>
      <DropSlot
        accept={["time-of-day"]}
        hint={`時刻を落として${name}を差し替える`}
        onDropValue={(v) => v instanceof TimeOfDay && attempt(() => make(v), p)}
      />
    </div>
  );
  return (
    <StyledEditor>
      {bound("始まり", value.start, (t) => TimeOfDayRange.of(t, value.end))}
      {bound("終わり", value.end, (t) => TimeOfDayRange.of(value.start, t))}
      <dl className="e-facts">
        <dt>長さ</dt>
        <dd><TemporalChip value={value.duration()} /></dd>
        <dt>日をまたぐか</dt>
        <dd>{value.crossesMidnight ? "またぐ" : "またがない"}</dd>
      </dl>
      <PlaceOnDay place={(day) => value.on(day)} />
    </StyledEditor>
  );
};

// --- 曖昧さ -----------------------------------------------------------------

/** 包みの中の値を調整して、同じ包みで包み直す */
const rewrap = (
  wrap: (inner: TemporalValue) => TemporalObject,
  { onChange, onReject }: Pick<EditorProps, "onChange" | "onReject">,
) => (next: TemporalObject) => {
  if (next instanceof TemporalValue) attempt(() => wrap(next), { onChange, onReject });
};

export const ApproximateEditor: FC<EditorProps<Approximate>> = ({ value, onChange, onReject }) => (
  <StyledEditor>
    <p className="e-note">
      概算。どれだけずれうるかは言われていない（幅は持たない）。下は、もとの値の調整。
    </p>
    <TemporalEditor
      value={value.value}
      onChange={rewrap((inner) => Approximate.of(inner), { onChange, onReject })}
      onReject={onReject}
    />
  </StyledEditor>
);

export const UncertainEditor: FC<EditorProps<Uncertain>> = ({ value, onChange, onReject }) => {
  const envelope = value.envelope();
  return (
    <StyledEditor>
      <dl className="e-facts">
        {envelope ? (
          <>
            <dt>ありうる範囲</dt>
            <dd><TemporalChip value={envelope} /></dd>
          </>
        ) : (
          <>
            <dt>下限</dt>
            <dd><TemporalChip value={value.lower} /></dd>
            <dt>上限</dt>
            <dd><TemporalChip value={value.upper} /></dd>
          </>
        )}
      </dl>
      <section className="e-section">
        <header className="e-section-head"><span>誤差の幅（±）</span><TemporalChip value={value.margin} /></header>
        <DurationEditor
          value={value.margin}
          onChange={(next) => next instanceof Duration && onChange(Uncertain.of(value.value, next))}
          onReject={onReject}
        />
      </section>
      <section className="e-section">
        <header className="e-section-head"><span>基準の値</span><TemporalChip value={value.value} /></header>
        <TemporalEditor
          value={value.value}
          onChange={rewrap((inner) => Uncertain.of(inner, value.margin), { onChange, onReject })}
          onReject={onReject}
        />
      </section>
    </StyledEditor>
  );
};

// ---------------------------------------------------------------------------

const StyledEditor = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: #1f2d3d;
  font-size: 13px;

  .e-ladder { display: flex; flex-direction: column; gap: 2px; }

  .e-row {
    display: grid;
    grid-template-columns: 4.2em 26px minmax(0, 1fr) 26px 7.5em;
    align-items: center;
    gap: 4px;
    padding: 2px 4px;
    border-radius: 6px;
  }
  .e-row[data-current] { background: rgba(25, 118, 210, 0.1); }
  .e-row[data-current] .e-name { font-weight: 700; }

  .e-name { color: #44566a; }
  .e-mid { display: flex; justify-content: center; min-width: 0; }
  .e-plain { font-variant-numeric: tabular-nums; }

  .e-step {
    width: 26px;
    height: 24px;
    border: 1px solid rgba(40, 70, 120, 0.25);
    border-radius: 6px;
    background: #fff;
    color: #2a4a75;
    font-size: 10px;
    cursor: pointer;
  }
  .e-step:disabled { opacity: 0.25; cursor: default; }
  .e-step:not(:disabled):hover { background: #e8f1fb; }

  .e-action {
    border: none;
    background: none;
    padding: 2px 4px;
    color: #1565c0;
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    white-space: nowrap;
  }
  .e-action:hover { text-decoration: underline; }
  .e-action.is-empty { cursor: default; }

  .e-number {
    width: 6em;
    padding: 2px 6px;
    border: 1px solid rgba(40, 70, 120, 0.25);
    border-radius: 6px;
    text-align: right;
    font: inherit;
    font-variant-numeric: tabular-nums;
  }

  .e-section { display: flex; flex-direction: column; gap: 6px; }
  .e-section-head {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    color: #44566a;
    border-top: 1px solid rgba(40, 70, 120, 0.15);
    padding-top: 8px;
  }
  .e-tab {
    border: 1px solid rgba(40, 70, 120, 0.25);
    border-radius: 999px;
    background: #fff;
    padding: 0 8px;
    font-size: 12px;
    cursor: pointer;
  }
  .e-tab[data-current] { background: #1976d2; border-color: #1976d2; color: #fff; }

  .e-grid { display: flex; flex-wrap: wrap; gap: 4px; }
  .e-grid.is-calendar { display: grid; grid-template-columns: repeat(7, 1fr); justify-items: center; }
  .e-weekdays { color: #6b7c8f; font-size: 12px; }
  .e-cell[data-outside] { opacity: 0.45; }

  .e-facts {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 4px 10px;
    align-items: center;
    margin: 0;
  }
  .e-facts dt { color: #44566a; }
  .e-facts dd { margin: 0; }

  .e-bound { display: flex; flex-direction: column; gap: 4px; }
  .e-inline { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .e-note { margin: 0; color: #5a6b7d; font-size: 12px; line-height: 1.6; }
`;
