/**
 * 時のバブリが自分で名乗る ── 時間の値の型（アイコン・url・開き方・見分け方）。
 * なぜ持ち主が名乗るのかは `users-libs` の同名ファイルの註。
 *
 * ★ 型は**値の種類ごと**に名乗る（`Day`・`Duration`・`TimeOfDay`…）。
 *   受け取る側が「日だけ受ける」「長さだけ受ける」を、掴んだ荷物の型で選べるように。
 * ★ id は正準表記。値オブジェクトなので、同じ値なら同じ id になる。
 */
import React from "react";
import {
  registerObjectBubble, registerObjectIdentity, registerObjectType, registerObjectUrl,
} from "@bublys-org/bubbles-ui";
import {
  Approximate, Century, Day, Decade, Duration, Hour, Instant, Millisecond, Minute, Month, Quarter, Second,
  type TemporalKind, TemporalObject, TimeOfDay, TimeOfDayRange, TimeRange, Uncertain, Week, Year,
} from "@bublys-org/toki-model";
import { TOKI_TYPE_NAME, tokiUrlOfNotation } from "./domain/tokiUrl.js";
import { TemporalKindIcon } from "./ui/TemporalKindIcon.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CLASSES: Record<TemporalKind, new (...args: any[]) => TemporalObject> = {
  century: Century,
  decade: Decade,
  year: Year,
  quarter: Quarter,
  month: Month,
  week: Week,
  day: Day,
  hour: Hour,
  minute: Minute,
  second: Second,
  millisecond: Millisecond,
  instant: Instant,
  "time-range": TimeRange,
  duration: Duration,
  "time-of-day": TimeOfDay,
  "time-of-day-range": TimeOfDayRange,
  approximate: Approximate,
  uncertain: Uncertain,
};

for (const kind of Object.keys(CLASSES) as TemporalKind[]) {
  const typeName = TOKI_TYPE_NAME[kind];
  registerObjectType(typeName, React.createElement(TemporalKindIcon, { kind, fontSize: "small" }));
  registerObjectUrl(typeName, tokiUrlOfNotation);
  registerObjectBubble(typeName, { openingPosition: "bubble-side-right" });
  registerObjectIdentity(typeName, {
    class: CLASSES[kind],
    getId: (obj) => (obj as TemporalObject).notation,
  });
}
