'use client';

/**
 * ShiftIntervalRuleDiagram — 勤務間インターバルのルールをビジュアル化する図。
 *
 * 「遅番の翌日に入れるのは休みか遅番だけ」を、左に前日のセル・右に翌日に入れるものだけを
 * 縦に並べ、その間を「帰宅からN時間あける」インターバルで結んで見せる。
 *
 * 純粋な表示：ShiftIntervalRule と勤務帯セットだけから導出する（特定の稼働日には依存しない）。
 * どれが許可かの判定はここで書き直さず、必ず rule.allowsNextDay() に訊く。
 */
import { FC } from "react";
import type { HTMLAttributes } from "react";
import styled from "styled-components";
import { ShiftIntervalRule, WorkShift } from "../domain/index.js";
import { ShiftSymbol } from "./ShiftSymbol.js";
import { DAY_OFF_SYMBOL, shiftSymbolOf } from "./schedule-grid/shiftSymbol.js";

type ShiftIntervalRuleDiagramProps = {
  /** 描画する宣言的ルール */
  rule: ShiftIntervalRule;
  /** この勤務表で使える勤務帯（開始時刻昇順）。翌日に入れるものを絞る元 */
  workShifts: WorkShift[];
};

// 行のレイアウト寸法（候補リストと SVG で座標を共有するため JS 側で持つ）
const ROW_H = 34; // 候補カードの高さ
const ROW_GAP = 8; // 行間
const SVG_W = 96; // 分岐部分の幅
const SPLIT_X = 26; // 幹から腕が分かれる点の x

const NEUTRAL = { bg: "#eceff1", fg: "#607d8b" };
/** カードの中の記号の大きさ */
const SYMBOL_SIZE = 24;

/** 翌日に選べるもの1つぶん。休みは勤務帯ではないので shiftId を持たない。 */
type NextOption = {
  key: string;
  label: string;
  /** 開始時刻など、ラベルの下に小さく出す補足 */
  sub?: string;
  shiftId?: string;
  /** カードに出す記号の出どころ（勤務帯、または休み） */
  symbol: WorkShift | typeof DAY_OFF_SYMBOL;
  allowed: boolean;
};

/** 線・枠の色。勤務帯なら勤務表のセルと同じ色、休みや引けない勤務帯は中立のグレー */
const colorOf = (shift?: WorkShift) => (shift ? shiftSymbolOf(shift) : NEUTRAL);

export const ShiftIntervalRuleDiagram: FC<ShiftIntervalRuleDiagramProps> = ({
  rule,
  workShifts,
}) => {
  // 前日のセル＝このルールが対象にする勤務帯（複数ある場合はすべて）。
  const fromNames = rule.fromShiftNames;
  const fromShifts = fromNames
    .map((name) => workShifts.find((w) => w.name === name))
    .filter((w): w is WorkShift => w !== undefined);
  const primaryFrom = colorOf(fromShifts[0]);

  // 翌日に入れるもの＝ルールが許可した勤務帯 ＋ 休み だけを並べる。
  // 「入れる／入れない」は必ずルールに訊く（表示側で判定を書き直さない）。
  // from が複数のとき、いずれかの from に対して allowed なら allowed とする。
  const options: NextOption[] = [
    ...workShifts
      .filter((shift) => fromNames.some((f) => rule.allowsNextDay(f, shift.name)))
      .map((shift) => ({
        key: shift.id,
        label: shift.name,
        sub: shift.startTimeLabel,
        shiftId: shift.id,
        symbol: shift,
        allowed: true,
      })),
    ...(fromNames.some((f) => rule.allowsNextDay(f, undefined))
      ? [{ key: "day-off", label: "休み", symbol: DAY_OFF_SYMBOL, allowed: true }]
      : []),
  ];

  const n = options.length;
  const nFrom = fromNames.length;
  const svgH = Math.max(ROW_H, n * ROW_H + (n - 1) * ROW_GAP);
  const midY = svgH / 2;
  const rowCenterY = (i: number) => i * (ROW_H + ROW_GAP) + ROW_H / 2;
  const fromListH = nFrom * ROW_H + (nFrom - 1) * ROW_GAP;
  const fromTopOffset = (svgH - fromListH) / 2;
  const fromCenterY = (i: number) => fromTopOffset + i * (ROW_H + ROW_GAP) + ROW_H / 2;

  return (
    <StyledDiagram>
      <div className="e-head">
        <span className="e-chip">{rule.label}</span>
        <span className="e-cond">
          「{fromNames.join("・")}」の翌日に入れるのは <strong>休み</strong> か{" "}
          <strong>
            {options
              .filter((o) => o.allowed && o.shiftId)
              .map((o) => o.label)
              .join("・") || "（なし）"}
          </strong>{" "}
          だけ
        </span>
      </div>

      <div className="e-body">
        {/* 前日: このルールの勤務帯（複数のときは縦に並べる） */}
        <div className="e-side">
          <span className="e-side-label">前日</span>
          <ul className="e-from-list" style={{ gap: ROW_GAP }}>
            {fromNames.map((name) => {
              const shift = workShifts.find((w) => w.name === name);
              const c = colorOf(shift);
              return (
                <li
                  key={name}
                  className="e-card e-prev"
                  style={{ borderColor: `${c.fg}59` }}
                >
                  {/* 勤務表のセルと同じ記号。名前は横に添える */}
                  <ShiftSymbol of={shift} fallbackId={name.slice(0, 1)} size={SYMBOL_SIZE} />
                  <span className="e-card-label">{name}</span>
                  {shift && <span className="e-card-sub">{shift.startTimeLabel}</span>}
                </li>
              );
            })}
          </ul>
        </div>

        {/* 間隔: 帰宅から次の勤務まで N 時間。ここが足りるかどうかが分岐の理由。 */}
        <div className="e-side">
          <span className="e-side-label" aria-hidden>
            &nbsp;
          </span>
          <div className="e-rest" title={rule.restReason}>
            <span className="e-rest-hours">{rule.minRestHours}時間</span>
            <span className="e-rest-caption">帰宅→次の勤務</span>
          </div>
        </div>

        {/* 分岐: 間隔が足りる先へはつながり、足りない先へは途切れる */}
        <div className="e-side">
          <span className="e-side-label" aria-hidden>
            &nbsp;
          </span>
          <svg
          className="e-branch"
          width={SVG_W}
          height={svgH}
          viewBox={`0 0 ${SVG_W} ${svgH}`}
          aria-hidden
        >
          {/* 幹（前日の勤務帯から分岐点まで）。from が複数なら各カードから合流する。 */}
          {fromNames.length === 1 ? (
            <path
              d={`M 0 ${midY} L ${SPLIT_X} ${midY}`}
              fill="none"
              stroke={primaryFrom.fg}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          ) : (
            fromNames.map((name, i) => {
              const shift = workShifts.find((w) => w.name === name);
              const c = colorOf(shift);
              const y = fromCenterY(i);
              const cx = SPLIT_X / 2;
              return (
                <path
                  key={name}
                  d={`M 0 ${y} C ${cx} ${y}, ${cx} ${midY}, ${SPLIT_X} ${midY}`}
                  fill="none"
                  stroke={c.fg}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              );
            })
          )}
          <circle cx={SPLIT_X} cy={midY} r={3.5} fill={primaryFrom.fg} />

          {options.map((option, i) => {
            const y = rowCenterY(i);
            const color = colorOf(workShifts.find((w) => w.id === option.shiftId));
            const cx = (SPLIT_X + SVG_W) / 2;
            return (
              <path
                key={option.key}
                d={`M ${SPLIT_X} ${midY} C ${cx} ${midY}, ${cx} ${y}, ${SVG_W} ${y}`}
                fill="none"
                stroke={color.fg}
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            );
          })}
          </svg>
        </div>

        {/* 翌日: 入れるものだけ */}
        <div className="e-side">
          <span className="e-side-label">翌日</span>
          <ul className="e-next" style={{ gap: ROW_GAP }}>
            {options.map((option) => {
              const color = colorOf(workShifts.find((w) => w.id === option.shiftId));
              return (
                <li
                  key={option.key}
                  className="e-card e-next-card"
                  style={{ borderColor: `${color.fg}59` }}
                  title={`${fromNames.join("・")}の翌日に${option.label}は入れる`}
                >
                  <ShiftSymbol of={option.symbol} size={SYMBOL_SIZE} title={option.label} />
                  <span className="e-card-label">{option.label}</span>
                  {option.sub && <span className="e-card-sub">{option.sub}</span>}
                  <span className="e-mark">○</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <p className="e-why">{rule.describe()}</p>
    </StyledDiagram>
  );
};

const StyledDiagram = styled.div<HTMLAttributes<HTMLDivElement>>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  font-size: 0.86em;
  color: #37474f;

  .e-head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .e-chip {
    padding: 2px 8px;
    border-radius: 999px;
    background: #fce4ec;
    color: #ad1457;
    border: 1px solid #f8bbd0;
    font-weight: 700;
    white-space: nowrap;
  }
  .e-cond {
    color: #546e7a;
    strong {
      color: #37474f;
    }
  }

  /* 各列は「見出し＋中身」の同じ形にしてある（間隔ピルと分岐SVGの見出しは空白）。
     こうしておくと align-items:center で揃えたとき、分岐SVGの行と翌日カードの行が
     ぴったり重なる（列の高さが 見出し＋中身 で等しくなるため）。見出しの高さが列ごとに
     違うと、腕の行き先とカードが1行ぶんずれる。 */
  .e-body {
    display: flex;
    align-items: center;
    gap: 4px;
    /* 狭いバブルでは列を潰さず横スクロールさせる。潰れると腕の行き先とカードがずれる。 */
    overflow-x: auto;
  }

  /* 前日／間隔／分岐／翌日 の各列 */
  .e-side {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .e-side-label {
    font-size: 0.78em;
    font-weight: 700;
    color: #90a4ae;
    text-align: center;
  }

  .e-card {
    box-sizing: border-box;
    /* 高さは SVG の行座標と共有しているので、縮ませない */
    flex: 0 0 auto;
    height: ${ROW_H}px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 9px 0 5px;
    border: 1px solid;
    border-radius: 6px;
    background: #fff;
    white-space: nowrap;
  }
  .e-card-label {
    font-weight: 700;
  }
  .e-card-sub {
    font-size: 0.8em;
    opacity: 0.75;
    font-variant-numeric: tabular-nums;
  }

  .e-from-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .e-next {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
  }
  .e-next-card {
    min-width: 104px;
  }
  .e-mark {
    /* ○ はカードの右端へ寄せる */
    margin-left: auto;
    font-weight: 700;
    color: #43a047;
  }

  /* 間隔（帰宅から次の勤務まで） */
  .e-rest {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    padding: 6px 8px;
    border: 1px dashed #b0bec5;
    border-radius: 8px;
    background: #fafafa;
  }
  .e-rest-hours {
    font-weight: 700;
    color: #37474f;
    font-variant-numeric: tabular-nums;
  }
  .e-rest-caption {
    font-size: 0.72em;
    color: #90a4ae;
    white-space: nowrap;
  }

  .e-branch {
    display: block;
    flex-shrink: 0;
  }

  .e-why {
    margin: 0;
    padding-top: 8px;
    border-top: 1px dashed #e0e4e7;
    color: #546e7a;
  }
`;
