'use client';

/**
 * **時の机** ── 時間の値を取り出す入口。
 *
 * - いま：時計を読んで、同じ瞬間を 11 の粒度で並べる（どれも掴める）
 * - 読む：人の言い方（「22時から翌日の5時まで」「3時間ぐらい」）を値にする
 * - 見本：粒度・区間・長さ・日付なしの時刻・曖昧さの例
 *
 * 時計を読むのはここ（フィーチャー層）。モデルは時計を知らない。
 */
import { FC, useMemo, useState } from "react";
import styled from "styled-components";
import {
  Approximate, CalendarUnit, Century, Day, Decade, Duration, GRANULARITIES, GRANULARITY_LABEL, Instant, Month,
  type TemporalObject, TimeOfDay, TimeOfDayRange, TimeRange, Uncertain, Year, readTemporal,
} from "@bublys-org/toki-model";
import { TemporalChip } from "../ui/TemporalChip.js";

const readClock = (): Instant => Instant.fromDate(new Date(), "local");

const PHRASES = [
  "21世紀", "2026年12月", "12月18日の15時台", "6時00分", "22時から翌日の5時まで",
  "3時間ぐらい", "1時間±5分", "2026年12月18日から20日まで", "午後3時ごろ",
];

const SAMPLES: { title: string; values: TemporalObject[] }[] = [
  {
    title: "区間",
    values: [
      TimeRange.of(Day.of(2026, 12, 18), Day.of(2026, 12, 20)),
      TimeRange.of(Instant.of(2026, 12, 18, 16, 30), Instant.of(2026, 12, 18, 18, 0)),
      TimeOfDayRange.of(TimeOfDay.hours(22), TimeOfDay.hours(5).onNextDay()),
    ],
  },
  {
    title: "長さ",
    values: [Duration.hours(3), Duration.minutes(90), Duration.days(2), Duration.months(1)],
  },
  {
    title: "日付なしの時刻",
    values: [TimeOfDay.hours(6), TimeOfDay.of(6, 0), TimeOfDay.of(16, 30), TimeOfDay.hours(5).onNextDay()],
  },
  {
    title: "曖昧さ",
    values: [
      Approximate.of(Year.of(2026)),
      Approximate.of(Duration.hours(3)),
      Approximate.of(TimeOfDay.hours(6)),
      Uncertain.of(Duration.hours(1), Duration.minutes(5)),
      Uncertain.of(TimeOfDay.hours(15), Duration.minutes(10)),
    ],
  },
  {
    title: "暦の単位",
    values: [Century.of(21), Decade.of(2020), Year.of(2026), Month.of(2026, 12), Day.of(2026, 12, 18)],
  },
];

export const TokiDesk: FC = () => {
  const [now, setNow] = useState<Instant>(readClock);
  const [text, setText] = useState("");

  const nowUnits = useMemo(() => GRANULARITIES.map((g) => CalendarUnit.containing(g, now)), [now]);
  const nowTime = useMemo(() => TimeOfDay.of(now.fields.hour, now.fields.minute), [now]);
  const thisYear = now.fields.year;
  const read = useMemo(
    () => (text.trim() ? readTemporal(text, { referenceYear: thisYear }) : undefined),
    [text, thisYear],
  );

  return (
    <StyledDesk>
      <section>
        <h3>
          いま
          <button type="button" onClick={() => setNow(readClock())}>時計を読み直す</button>
        </h3>
        <ul className="e-now">
          {nowUnits.map((unit) => (
            <li key={unit.granularity}>
              <span className="e-name">{GRANULARITY_LABEL[unit.granularity]}</span>
              <TemporalChip value={unit} />
            </li>
          ))}
          <li>
            <span className="e-name">一点</span>
            <TemporalChip value={now} />
          </li>
          <li>
            <span className="e-name">時刻だけ</span>
            <TemporalChip value={nowTime} />
          </li>
        </ul>
      </section>

      <section>
        <h3>読む</h3>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="例：22時から翌日の5時まで"
          aria-label="時間の言い方"
        />
        <div className="e-read">
          {read ? (
            <TemporalChip value={read} size="medium" />
          ) : (
            <span className="e-note">
              {text.trim() ? "読めない言い方" : `年の無い月日は今年（${thisYear}年）として読む`}
            </span>
          )}
        </div>
        <div className="e-phrases">
          {PHRASES.map((phrase) => (
            <button key={phrase} type="button" onClick={() => setText(phrase)}>{phrase}</button>
          ))}
        </div>
      </section>

      {SAMPLES.map((group) => (
        <section key={group.title}>
          <h3>{group.title}</h3>
          <div className="e-chips">
            {group.values.map((value) => <TemporalChip key={value.notation} value={value} />)}
          </div>
        </section>
      ))}

      <p className="e-note">札は掴んで運べる。ダブルクリックで、その値を調整する泡が開く。</p>
    </StyledDesk>
  );
};

const StyledDesk = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px;
  color: #1f2d3d;
  font-size: 13px;

  section { display: flex; flex-direction: column; gap: 6px; }

  h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    font-size: 13px;
    color: #44566a;
  }
  h3 button,
  .e-phrases button {
    border: 1px solid rgba(40, 70, 120, 0.3);
    border-radius: 999px;
    background: #fff;
    padding: 1px 8px;
    font-size: 12px;
    font-weight: 400;
    color: #1f2d3d;
    cursor: pointer;
  }
  h3 button:hover,
  .e-phrases button:hover { background: #e8f1fb; }

  .e-now { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
  .e-now li { display: grid; grid-template-columns: 5em 1fr; align-items: center; justify-items: start; }
  .e-name { color: #5a6b7d; }

  input {
    padding: 4px 8px;
    border: 1px solid rgba(40, 70, 120, 0.3);
    border-radius: 6px;
    font: inherit;
  }
  .e-read { min-height: 30px; display: flex; align-items: center; }
  .e-phrases,
  .e-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .e-note { margin: 0; color: #5a6b7d; font-size: 12px; }
`;
