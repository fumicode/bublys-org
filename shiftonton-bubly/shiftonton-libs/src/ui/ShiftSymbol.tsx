'use client';

import type { CSSProperties, FC, HTMLAttributes } from "react";
import styled from "styled-components";
import { shiftSymbolOf, type ShiftSymbolSource } from "./schedule-grid/shiftSymbol.js";

type ShiftSymbolProps = {
  /** 記号にする勤務帯（WorkShift）か勤怠区分（AttendanceKind）。引けなかったら undefined */
  of: ShiftSymbolSource | undefined;
  /** of が引けなかったときに文字にする id */
  fallbackId?: string;
  /** 一辺の大きさ（px）。文字もこれに合わせて決まる。既定 24 */
  size?: number;
} & Omit<HTMLAttributes<HTMLSpanElement>, "children">;

/**
 * 勤務帯の記号。勤務表のセルを、セルの外（一覧・ルールの図・見出し・文の中）へ持ち出した形。
 *
 * 文字と色は勤務表のセルと同じ所（schedule-grid/shiftSymbol.ts）から引くので、どこに置いても
 * 勤務表と同じ記号になる。ここで決めるのは「小さな四角に収める」ことだけ。
 * ホバーで勤務帯の名前を出す（title を渡せば上書き）。
 */
export const ShiftSymbol: FC<ShiftSymbolProps> = ({
  of,
  fallbackId,
  size = 24,
  title,
  style,
  className,
  ...rest
}) => {
  const face = shiftSymbolOf(of, fallbackId);
  return (
    <StyledSymbol
      className={className ? `e-shift-symbol ${className}` : "e-shift-symbol"}
      style={
        {
          "--shift-symbol-size": `${size}px`,
          background: face.bg,
          color: face.fg,
          ...style,
        } as CSSProperties
      }
      title={title ?? of?.name}
      {...rest}
    >
      {face.text}
    </StyledSymbol>
  );
};

const StyledSymbol = styled.span<HTMLAttributes<HTMLSpanElement>>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-sizing: border-box;
  /* 1〜2文字は正方形。「AM年」のような長い記号は横に伸ばす（切らない） */
  min-width: var(--shift-symbol-size);
  height: var(--shift-symbol-size);
  padding: 0 calc(var(--shift-symbol-size) * 0.12);
  border-radius: calc(var(--shift-symbol-size) * 0.16);
  font-size: calc(var(--shift-symbol-size) * 0.5);
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
  vertical-align: middle;
`;
