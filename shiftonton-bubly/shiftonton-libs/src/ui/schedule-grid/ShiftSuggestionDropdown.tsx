import { FC } from "react";
import styled from "styled-components";
import { Popper } from "@mui/material";
import { slotOfCell } from "../../domain/index.js";
import type {
  ConstraintViolation,
  ShiftCell,
  ShiftSuggestion,
  AttendanceKind,
} from "../../domain/index.js";
import { CellFace } from "./CellFace.js";
import { cellFaceStyles } from "./cellFaceStyles.js";
import { PROPOSAL_BORDER, VIOLATION_STRONG } from "./cellSymbols.js";
import type { ViolationMark } from "./violationMarkPlacement.js";
import type { WishEntry } from "./wishSummary.js";

/**
 * 選択肢1つの「入れたときのセルの姿」。描くのは CellFace（勤務表のセルと同じ部品）。
 */
export type ShiftOptionFace = {
  /** その選択肢を入れたときのセルの値 */
  cell: ShiftCell;
  /** 出勤なら解決済みの勤務帯 */
  shift?: AttendanceKind;
  /** そのセルの希望（勤務表のセルと同じ円で描く） */
  wishEntries: WishEntry[];
  /** 入れたあとのセルにかかる違反の印（勤務表と同じ形） */
  marks: ViolationMark[];
  /** 入れたあとに希望と食い違うなら、その違反（円を赤くする） */
  wishViolation?: ConstraintViolation;
  /** 添える違反の短い要約（違反の summary。重複なし）。選択肢に並べる */
  labels: string[];
  /** 違反の文（ホバーで読む詳しい内容） */
  messages: string[];
  /** 候補集合がこの値1つに絞られた（唯一の提案）。勤務表のセルの破線と同じ意味 */
  proposed: boolean;
};

type ShiftSuggestionDropdownProps = {
  open: boolean;
  /** アンカー（選択セルの DOM）。 */
  anchorEl: HTMLElement | null;
  /** 表示する候補。 */
  suggestions: ShiftSuggestion[];
  /** ハイライト中の候補インデックス。 */
  activeIndex: number;
  /** 候補を選んだとき（クリック）。セルはその候補だけになる */
  onPick: (s: ShiftSuggestion) => void;
  /** 候補の横の「＋」「−」を押したとき。いまの中身に足す／それだけを外す */
  onToggle: (s: ShiftSuggestion) => void;
  /** その候補がいまの中身に入っているか（「＋」でなく「−」にする） */
  isInCell: (s: ShiftSuggestion) => boolean;
  /** 選択肢の「入れたときのセルの姿」。 */
  faceOf: (s: ShiftSuggestion) => ShiftOptionFace;
  /** 休みの理由（勤怠区分の id）→ セルに出す短い文字 */
  dayOffLabelOf?: (reason: string | undefined) => string | undefined;
};

/**
 * 勤務割当の入力補助ドロップダウン（純粋表示）。
 * キーボード入力・ダブルクリック用。AIの未来分岐提案とは別系統。
 * グリッドのキーボードフォーカスを奪わないよう、Menu ではなく Popper を使う。
 *
 * ルール: **選択肢は「それを入れたときのセルの姿」で描く。** 勤務表のセルと同じ部品（CellFace）・
 * 同じスタイル（cellFaceStyles）なので、色・形の意味は勤務表と1対1で対応する。
 *   - 値＝勤務帯色＋開始時刻の「時」／休、希望＝円（叶わなければ赤い円）、
 *     違反＝勤務表と同じ印（連勤は下端の帯・1セルは右上の三角・勤務間インターバルは境目）
 *   - 破線の枠＝唯一の提案（候補集合がその値1つに絞られた）。勤務表のセルの破線と同じ意味で、
 *     候補が2つ以上残っているときや確定済みのセルでは使わない
 * 違反が出る選択肢も消さず・押せなくもしない（入れたら違反として出る、がルール。#216）。
 * 並び順もハイライトの初期位置（先頭）も変えない。
 *
 * 行を押すと「その候補だけ」になる。勤務と休みを併せ持たせる（午前休など）のは、行の右端の
 * 「＋」（いまの中身に足す。勤務は1つなので替わる）と「−」（それだけを外す）。
 * 使い方は一番下に1行で書いておく（見れば分かるように）。
 */
/** attendance suggestions の在席→不在の区切り位置を返す（-1 = 区切り不要） */
function attendanceSeparatorIndex(suggestions: ShiftSuggestion[]): number {
  let lastPresent = -1;
  for (let i = 0; i < suggestions.length; i++) {
    const s = suggestions[i];
    if (s.kind === "attendance" && s.attendanceKind.present) lastPresent = i;
  }
  if (lastPresent < 0) return -1;
  const next = suggestions[lastPresent + 1];
  if (next && next.kind === "attendance" && !next.attendanceKind.present) return lastPresent;
  return -1;
}

export const ShiftSuggestionDropdown: FC<ShiftSuggestionDropdownProps> = ({
  open,
  anchorEl,
  suggestions,
  activeIndex,
  onPick,
  onToggle,
  isInCell,
  faceOf,
  dayOffLabelOf,
}) => {
  const sepIdx = attendanceSeparatorIndex(suggestions);
  return (
    <Popper
      open={open && !!anchorEl && suggestions.length > 0}
      anchorEl={anchorEl}
      placement="bottom-start"
      style={{ zIndex: 1300 }}
    >
      <StyledList>
        {suggestions.map((s, i) => (
          <ShiftOptionRow
            key={s.kind === "work" ? s.shift.id : s.kind === "attendance" ? s.attendanceKind.id : s.kind}
            suggestion={s}
            face={faceOf(s)}
            active={i === activeIndex}
            onPick={() => onPick(s)}
            onToggle={() => onToggle(s)}
            inCell={isInCell(s)}
            dayOffLabelOf={dayOffLabelOf}
            separator={i === sepIdx}
          />
        ))}
        <div className="e-hint">
          <div>クリック / Enter：これだけにする</div>
          <div>＋ / Alt(⌥)+Enter：いまの中身に足す・外す</div>
        </div>
      </StyledList>
    </Popper>
  );
};

type ShiftOptionRowProps = {
  suggestion: ShiftSuggestion;
  face: ShiftOptionFace;
  active: boolean;
  onPick: () => void;
  onToggle: () => void;
  /** いまの中身に入っている */
  inCell: boolean;
  dayOffLabelOf?: (reason: string | undefined) => string | undefined;
  /** 在席→不在の区切り線をこの行の下に描く */
  separator?: boolean;
};

/** 選択肢1行（セルの姿・名前・違反の文） */
const ShiftOptionRow: FC<ShiftOptionRowProps> = ({
  suggestion: s,
  face,
  active,
  onPick,
  onToggle,
  inCell,
  dayOffLabelOf,
  separator,
}) => {
  const name =
    s.kind === "work"
      ? s.shift.name
      : s.kind === "attendance"
        ? s.attendanceKind.name
        : s.kind === "day-off"
          ? "休み"
          : "未定（クリア）";

  let className = "e-option";
  if (active) className += " is-active";
  if (face.proposed) className += " is-proposed";
  if (s.kind === "undecided") className += " is-clear";
  if (separator) className += " is-separator";

  return (
    <div
      className={className}
      title={face.messages.length > 0 ? face.messages.join("\n") : undefined}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPick}
    >
      <span className="e-face-frame">
        <CellFace
          slot={slotOfCell(face.cell)}
          shift={face.shift}
          wishEntries={face.wishEntries}
          violationMarks={face.marks}
          wishViolation={face.wishViolation}
          dayOffLabelOf={dayOffLabelOf}
          cellClassName="is-option-face"
        />
      </span>
      <span className="e-text">
        <span className="e-name">{name}</span>
        {s.kind === "work" && <span className="e-sub">{s.shift.startTimeLabel}</span>}
        {s.kind === "attendance" && s.attendanceKind.timeRangeLabel && (
          <span className="e-sub">{s.attendanceKind.timeRangeLabel}</span>
        )}
        {face.proposed && <span className="e-proposed-label">提案</span>}
        {face.labels.length > 0 && (
          <span className="e-violation">{face.labels.join("・")}</span>
        )}
      </span>
      {/* 「未定」は足せないので出さない */}
      {s.kind !== "undecided" && (
        <button
          type="button"
          tabIndex={-1}
          className={`e-toggle${inCell ? " is-in-cell" : ""}`}
          aria-label={inCell ? `${name}を外す` : `${name}を足す`}
          title={inCell ? `${name}だけを外す` : `いまの中身に${name}を足す`}
          onClick={(e) => {
            e.stopPropagation(); // 行のクリック（これだけにする）にしない
            onToggle();
          }}
        >
          {inCell ? "−" : "＋"}
        </button>
      )}
    </div>
  );
};

const StyledList = styled.div`
  ${cellFaceStyles}

  margin-top: 2px;
  min-width: 150px;
  max-width: 300px;
  max-height: 300px;
  overflow-y: auto;
  padding: 3px;
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 3px 12px rgba(0, 0, 0, 0.16), 0 1px 2px rgba(0, 0, 0, 0.12);
  font-size: 12px;

  /* 1行＝1選択肢（セルの姿・名前・時刻・違反の文を横に並べる） */
  .e-option {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 4px;
    border-radius: 4px;
    cursor: pointer;
    &:hover {
      background: #f5f5f5;
    }
    &.is-active {
      background: #e8f0fe;
    }
  }
  .e-option.is-clear {
    margin-top: 2px;
    border-top: 1px solid #eee;
    border-radius: 0 0 4px 4px;
    color: #757575;
  }
  .e-option.is-separator {
    margin-bottom: 2px;
    border-bottom: 1px solid #e0e0e0;
    border-radius: 4px 4px 0 0;
  }

  /* セルの姿（CellFace）を縮めて置く。操作は行が受けるので、中の印・円は押せなくする */
  .e-face-frame {
    flex: none;
    display: inline-flex;
    padding: 1px;
    border: 1px solid transparent;
    border-radius: 5px;
  }
  .e-cell.is-option-face {
    width: 34px; /* 「AM年」が1行で入る幅 */
    white-space: nowrap;
    min-height: 22px;
    height: 22px;
    padding: 0;
    box-sizing: border-box;
    border: 1px solid #e0e0e0;
    border-radius: 3px;
    background: #fff;
    font-size: 11px;
    cursor: inherit;
    &,
    * {
      pointer-events: none;
    }
    &:hover {
      box-shadow: none;
    }
    .e-shift-hour {
      font-size: 1.1em;
    }
    /* 縮めたセルに合わせて希望の円・違反の印も詰める */
    .e-wish-badge {
      width: 16px;
      height: 16px;
    }
    .e-violation-corner::before {
      width: 7px;
      height: 7px;
    }
    .e-violation-bar {
      height: 3px;
    }
  }
  .e-cell.is-option-face.e-off {
    background: #f5f5f5;
  }

  /* 唯一の提案: 勤務表のセルの提案（.e-forced-value）と同じ破線で囲む */
  .e-option.is-proposed .e-face-frame {
    border: ${PROPOSAL_BORDER};
  }
  .e-proposed-label {
    flex: none;
    padding: 0 3px;
    border: ${PROPOSAL_BORDER};
    border-radius: 3px;
    color: #616161;
    font-size: 10px;
    line-height: 14px;
  }

  .e-text {
    display: flex;
    align-items: baseline;
    gap: 5px;
    min-width: 0;
    white-space: nowrap;
  }
  .e-name {
    flex: none;
  }
  .e-sub {
    flex: none;
    color: #9e9e9e;
    font-size: 11px;
  }
  /* いまの中身に足す「＋」・それだけを外す「−」（入っているものは塗って見分ける） */
  .e-toggle {
    flex: none;
    margin-left: auto;
    width: 22px;
    height: 20px;
    padding: 0;
    border: 1px solid #cfd8dc;
    border-radius: 4px;
    background: #fff;
    color: #546e7a;
    font-size: 12px;
    line-height: 1;
    cursor: pointer;
    &:hover {
      border-color: #1976d2;
      color: #1976d2;
    }
    &.is-in-cell {
      border-color: #90caf9;
      background: #e3f2fd;
      color: #1565c0;
    }
  }
  .e-hint {
    position: sticky;
    bottom: -3px; /* リストの padding ぶん下げ、スクロールしても下端に貼りつく */
    padding: 4px 4px 5px;
    border-top: 1px solid #eee;
    background: #fff;
    color: #757575;
    font-size: 10px;
    line-height: 1.5;
    z-index: 3; /* セルの姿の中の印（z-index 2 まで）より手前 */
  }
  .e-sub-arrow {
    flex: none;
    color: #9e9e9e;
    font-size: 10px;
    margin-left: auto;
  }
  .e-violation {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: ${VIOLATION_STRONG};
    font-size: 11px;
  }
`;
