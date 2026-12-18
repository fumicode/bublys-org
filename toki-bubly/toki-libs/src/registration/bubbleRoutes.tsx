"use client";
/** 時のバブリで何が開けるか ── url と、それを描く部品の対応表 */
import { useMemo } from "react";
import { BubbleRoute } from "@bublys-org/bubbles-ui";
import { TokiDesk } from "../feature/TokiDesk.js";
import { TokiValue } from "../feature/TokiValue.js";
import { temporalFromUrl } from "../domain/tokiUrl.js";

/** 時の机。値を取り出す入口 */
const DeskBubble: BubbleRoute["Component"] = () => <TokiDesk />;

/**
 * 時間の値 1 つ。url は `toki/<正準表記>`（`toki/2026-12-18`、`toki/PT3H`）。
 * ★ 値は url から読む（`bubble.params` ではなく）。表記はエンコードして載っている。
 */
const ValueBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const value = useMemo(() => temporalFromUrl(bubble.url), [bubble.url]);
  if (!value) {
    return <div style={{ padding: 12, opacity: 0.7 }}>この url は時間の値として読めません。</div>;
  }
  // url が変わったら（別の値から出発し直したら）、中の調整も最初から
  return <TokiValue key={bubble.url} initial={value} />;
};

export const tokiBubbleRoutes: BubbleRoute[] = [
  { pattern: /^toki$/, type: "toki-desk", Component: DeskBubble,
    bubbleOptions: { defaultSize: { width: 420, height: 620 } } },
  { pattern: /^toki\/[^/]+$/, type: "toki-value", Component: ValueBubble,
    bubbleOptions: { defaultSize: { width: 440, height: 600 } } },
];
