import { FC } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import BlurOnIcon from "@mui/icons-material/BlurOn";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import DateRangeIcon from "@mui/icons-material/DateRange";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import MoreTimeIcon from "@mui/icons-material/MoreTime";
import PushPinIcon from "@mui/icons-material/PushPin";
import ScheduleIcon from "@mui/icons-material/Schedule";
import TodayIcon from "@mui/icons-material/Today";
import TuneIcon from "@mui/icons-material/Tune";
import { type TemporalKind, isGranularity, isFiner } from "@bublys-org/toki-model";

type Props = { kind: TemporalKind; fontSize?: "small" | "inherit" | "medium" };

/** 値の種類ごとのアイコン。暦の単位は「日より粗い・日・日より細かい」の 3 つに分ける */
export const TemporalKindIcon: FC<Props> = ({ kind, fontSize = "inherit" }) => {
  if (isGranularity(kind)) {
    if (kind === "day") return <TodayIcon fontSize={fontSize} />;
    return isFiner(kind, "day") ? <ScheduleIcon fontSize={fontSize} /> : <CalendarMonthIcon fontSize={fontSize} />;
  }
  switch (kind) {
    case "instant": return <PushPinIcon fontSize={fontSize} />;
    case "time-range": return <DateRangeIcon fontSize={fontSize} />;
    case "duration": return <HourglassEmptyIcon fontSize={fontSize} />;
    case "time-of-day": return <AccessTimeIcon fontSize={fontSize} />;
    case "time-of-day-range": return <MoreTimeIcon fontSize={fontSize} />;
    case "approximate": return <BlurOnIcon fontSize={fontSize} />;
    case "uncertain": return <TuneIcon fontSize={fontSize} />;
  }
};

/** 値の種類の呼び名 */
export const TEMPORAL_KIND_LABEL: Record<TemporalKind, string> = {
  century: "世紀",
  decade: "年代",
  year: "年",
  quarter: "四半期",
  month: "月",
  week: "週",
  day: "日",
  hour: "時（1時間の区間）",
  minute: "分（1分間の区間）",
  second: "秒（1秒間の区間）",
  millisecond: "ミリ秒（1ミリ秒間の区間）",
  instant: "一点",
  "time-range": "区間",
  duration: "長さ",
  "time-of-day": "日付なしの時刻",
  "time-of-day-range": "日付なしの時刻の区間",
  approximate: "概算",
  uncertain: "誤差つき",
};
