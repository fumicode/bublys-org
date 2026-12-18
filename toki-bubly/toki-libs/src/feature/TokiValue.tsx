'use client';

/**
 * **時間の値 1 つの泡** ── その値から出発する調整台。
 *
 * 泡の url は「どの値から始めたか」で、調整した「いまの値」はこの泡の中だけの状態
 * （世界線には載せない。暦のカレンダーが見ている月を自分で持つのと同じ）。
 * いまの値はいつも見出しの札に出ていて、そこから掴んで運べる。
 * いちばん上の数直線に、いまの値が点か帯として出る（調整すると付いて動く）。
 *
 * ## 組み立ての決まり（落として作る）
 *
 * - 位置（暦の単位・一点）に位置を落とす → 2 つを端にした区間（早いほうが始まり）
 * - 日付なしの時刻に時刻を落とす → 時刻の区間（落としたほうが終わり）
 * - 正確な値に長さを落とす → その長さを幅にした誤差つきの値
 */
import { FC, useState } from "react";
import styled from "styled-components";
import {
  Approximate, CalendarUnit, Duration, GRANULARITIES, Instant, type TemporalKind, type TemporalObject,
  TemporalValue, TimeOfDay, TimeOfDayRange, TimeRange, Uncertain,
} from "@bublys-org/toki-model";
import { DropSlot } from "../ui/DropSlot.js";
import { TemporalChip } from "../ui/TemporalChip.js";
import { TemporalEditor } from "../ui/TemporalEditor.js";
import { TimeAxis } from "../ui/TimeAxis.js";
import { TEMPORAL_KIND_LABEL } from "../ui/TemporalKindIcon.js";

const POSITION_KINDS: readonly TemporalKind[] = [...GRANULARITIES, "instant"];

const startOf = (p: Instant | CalendarUnit): Instant => (p instanceof Instant ? p : p.start);

export const TokiValue: FC<{ initial: TemporalObject }> = ({ initial }) => {
  const [value, setValue] = useState<TemporalObject>(initial);
  const [rejected, setRejected] = useState<string | undefined>(undefined);

  const change = (next: TemporalObject) => {
    setValue(next);
    setRejected(undefined);
  };
  const attempt = (make: () => TemporalObject) => {
    try {
      change(make());
    } catch (e) {
      setRejected(e instanceof Error ? e.message : String(e));
    }
  };

  const exact = value instanceof TemporalValue ? value : undefined;
  const isPosition = value instanceof Instant || value instanceof CalendarUnit;

  return (
    <StyledValue>
      {/* いちばん上に数直線：いまの値が、線の上の点か帯として見える */}
      <TimeAxis value={value} />

      <header className="e-head">
        <TemporalChip value={value} size="large" />
        <div className="e-meta">
          <span>{TEMPORAL_KIND_LABEL[value.kind]}</span>
          <code>{value.notation}</code>
        </div>
      </header>

      <div className="e-tools">
        {exact && (
          <>
            <button type="button" onClick={() => change(Approximate.of(exact))}>
              {exact instanceof Duration ? "ぐらい" : "ごろ"} にする
            </button>
            <button type="button" onClick={() => change(Uncertain.of(exact, Duration.zero))}>
              ± を付ける
            </button>
          </>
        )}
        {value instanceof Approximate && (
          <button type="button" onClick={() => change(Uncertain.of(value.value, Duration.zero))}>
            幅を言う（± にする）
          </button>
        )}
        {value instanceof Uncertain && (
          <button type="button" onClick={() => change(Approximate.of(value.value))}>
            幅を言わない（概算にする）
          </button>
        )}
        {(value instanceof Approximate || value instanceof Uncertain) && (
          <button type="button" onClick={() => change(value.value)}>曖昧さを外す</button>
        )}
        {!value.equals(initial) && (
          <button type="button" onClick={() => change(initial)}>もとに戻す</button>
        )}
      </div>

      {rejected && <p className="e-rejected" role="alert">{rejected}</p>}

      <TemporalEditor value={value} onChange={change} onReject={setRejected} />

      {exact && (
        <section className="e-compose">
          <h4>落として組み立てる</h4>
          {isPosition && (
            <DropSlot
              accept={POSITION_KINDS}
              hint="位置を落とす → この値との区間にする"
              onDropValue={(dropped) => {
                if (!(dropped instanceof Instant || dropped instanceof CalendarUnit)) return;
                attempt(() =>
                  startOf(dropped).isBefore(startOf(value))
                    ? TimeRange.of(dropped, value)
                    : TimeRange.of(value, dropped),
                );
              }}
            />
          )}
          {value instanceof TimeOfDay && (
            <DropSlot
              accept={["time-of-day"]}
              hint="時刻を落とす → この時刻からその時刻までの区間にする"
              onDropValue={(dropped) =>
                dropped instanceof TimeOfDay && attempt(() => TimeOfDayRange.of(value, dropped))
              }
            />
          )}
          <DropSlot
            accept={["duration"]}
            hint="長さを落とす → その幅の誤差（±）を付ける"
            onDropValue={(dropped) => dropped instanceof Duration && attempt(() => Uncertain.of(exact, dropped))}
          />
        </section>
      )}
    </StyledValue>
  );
};

const StyledValue = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  color: #1f2d3d;
  font-size: 13px;

  .e-head { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
  .e-meta { display: flex; align-items: center; gap: 8px; color: #5a6b7d; font-size: 12px; }
  .e-meta code {
    padding: 0 6px;
    border-radius: 4px;
    background: rgba(40, 70, 120, 0.08);
    font-size: 12px;
  }

  .e-tools { display: flex; flex-wrap: wrap; gap: 6px; }
  .e-tools button {
    border: 1px solid rgba(40, 70, 120, 0.3);
    border-radius: 999px;
    background: #fff;
    padding: 2px 10px;
    font-size: 12px;
    color: #1f2d3d;
    cursor: pointer;
  }
  .e-tools button:hover { background: #e8f1fb; }

  .e-rejected {
    margin: 0;
    padding: 4px 8px;
    border-radius: 6px;
    background: rgba(198, 40, 40, 0.1);
    color: #a02020;
    font-size: 12px;
  }

  .e-compose { display: flex; flex-direction: column; gap: 6px; }
  .e-compose h4 {
    margin: 0;
    padding-top: 8px;
    border-top: 1px solid rgba(40, 70, 120, 0.15);
    font-size: 13px;
    color: #44566a;
  }
`;
