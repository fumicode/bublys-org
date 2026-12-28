import type { CSSProperties, FC } from "react";
import type { DayOffStyleMark } from "./dayOffStyleMarkPlacement.js";

type DayOffStyleMarksProps = {
  marks: readonly DayOffStyleMark[];
};

export const DayOffStyleMarks: FC<DayOffStyleMarksProps> = ({ marks }) => (
  <>
    {marks.map((mark) => (
      <span
        key={`style:${mark.anchorDay.key}`}
        className="e-day-off-style-bar"
        style={{ ["--span" as string]: mark.span } as CSSProperties}
        title={mark.summary}
      />
    ))}
  </>
);
