/**
 * このバブリのオブジェクト型を登録する（副作用）。
 *
 * 型の定義は objects/shiftontonObjects.ts に1箇所集約。ここでは登録を実行するだけ。
 *
 * それに加えて、世界線には保存されないが画面の上ではひとつの「もの」として振る舞う型
 * （勤務日・責任者ルール・シフト希望の月と入力表）も登録する。ObjectView の約束
 * （ドラッグでき、ダブルクリックでバブルが開く）を満たすにはドラッグ種別が要るため。
 * 名前は ui/viewObjectTypes.ts。
 */
import React from "react";
import EventIcon from "@mui/icons-material/Event";
import GppGoodIcon from "@mui/icons-material/GppGood";
import PublicIcon from "@mui/icons-material/Public";
import ParkIcon from "@mui/icons-material/Park";
import BoltIcon from "@mui/icons-material/Bolt";
import TuneIcon from "@mui/icons-material/Tune";
import HourglassBottomIcon from "@mui/icons-material/HourglassBottom";
import EditCalendarIcon from "@mui/icons-material/EditCalendar";
import EditNoteIcon from "@mui/icons-material/EditNote";
import DescriptionIcon from "@mui/icons-material/Description";
import { registerObjectType } from "@bublys-org/bubbles-ui";
import { registerObjects } from "./objects/framework.js";
import { SHIFTONTON_OBJECTS } from "./objects/shiftontonObjects.js";
import {
  SCHEDULE_DAY_VIEW_TYPE,
  SCHEDULE_LEADER_RULE_VIEW_TYPE,
  SCHEDULE_WORLD_LINE_VIEW_TYPE,
  LEAVE_WALLET_WORLD_LINE_VIEW_TYPE,
  SCHEDULE_WORLD_LINE_TREE_VIEW_TYPE,
  CONSTRAINT_LIMIT_VIEW_TYPE,
  SHIFT_INTERVAL_RULE_VIEW_TYPE,
  SHIFT_WISH_MONTH_VIEW_TYPE,
  STAFF_SHIFT_WISH_SHEET_VIEW_TYPE,
  PERSONAL_CONSTRAINT_VIEW_TYPE,
  SHIFT_EXCEL_VIEW_TYPE,
  SCHEDULE_CONSTRAINTS_VIEW_TYPE,
  SHIFT_COMMANDS_VIEW_TYPE,
  AFFINITY_RULES_VIEW_TYPE,
  COMPOSITION_RULE_VIEW_TYPE,
  SHIFT_PAIRING_RULE_VIEW_TYPE,
} from "./ui/viewObjectTypes.js";

registerObjects(SHIFTONTON_OBJECTS);

registerObjectType(
  SCHEDULE_DAY_VIEW_TYPE,
  React.createElement(EventIcon, { fontSize: "small" })
);
registerObjectType(
  SCHEDULE_LEADER_RULE_VIEW_TYPE,
  React.createElement(GppGoodIcon, { fontSize: "small" })
);
registerObjectType(
  SCHEDULE_WORLD_LINE_VIEW_TYPE,
  React.createElement(PublicIcon, { fontSize: "small" })
);
registerObjectType(
  LEAVE_WALLET_WORLD_LINE_VIEW_TYPE,
  React.createElement(PublicIcon, { fontSize: "small" })
);
registerObjectType(
  SCHEDULE_WORLD_LINE_TREE_VIEW_TYPE,
  React.createElement(ParkIcon, { fontSize: "small" })
);
registerObjectType(
  CONSTRAINT_LIMIT_VIEW_TYPE,
  React.createElement(TuneIcon, { fontSize: "small" })
);
registerObjectType(
  SHIFT_INTERVAL_RULE_VIEW_TYPE,
  React.createElement(HourglassBottomIcon, { fontSize: "small" })
);
registerObjectType(
  SHIFT_WISH_MONTH_VIEW_TYPE,
  React.createElement(EditCalendarIcon, { fontSize: "small" })
);
registerObjectType(
  STAFF_SHIFT_WISH_SHEET_VIEW_TYPE,
  React.createElement(EditNoteIcon, { fontSize: "small" })
);
registerObjectType(
  PERSONAL_CONSTRAINT_VIEW_TYPE,
  React.createElement(TuneIcon, { fontSize: "small" })
);
registerObjectType(
  SHIFT_EXCEL_VIEW_TYPE,
  React.createElement(DescriptionIcon, { fontSize: "small" })
);
registerObjectType(
  SCHEDULE_CONSTRAINTS_VIEW_TYPE,
  React.createElement(TuneIcon, { fontSize: "small" })
);
registerObjectType(
  SHIFT_COMMANDS_VIEW_TYPE,
  React.createElement(BoltIcon, { fontSize: "small" })
);
registerObjectType(
  AFFINITY_RULES_VIEW_TYPE,
  React.createElement(TuneIcon, { fontSize: "small" })
);
registerObjectType(
  COMPOSITION_RULE_VIEW_TYPE,
  React.createElement(TuneIcon, { fontSize: "small" })
);
registerObjectType(
  SHIFT_PAIRING_RULE_VIEW_TYPE,
  React.createElement(TuneIcon, { fontSize: "small" })
);
