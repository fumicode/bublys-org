/**
 * **このバブリの定義** ── 名前・見せ方・大元の url から何を開くかを書く 1 か所。
 *
 * OS からは `{origin}/bubly.js` として読み込まれ、`registerBubly` で登録される。
 * 時のバブリは「人が日常で扱う時間の値」を、掴んで運べて・粒度ごとに調整できる泡にする。
 */
import React from "react";
import { registerBubly, Bubly } from "@bublys-org/bubbles-ui";
import AccessTimeIcon from "@mui/icons-material/AccessTime";

import { tokiBubbleRoutes } from "@bublys-org/toki-libs";

const TokiBubly: Bubly = {
  name: "toki",
  version: "0.0.1",
  label: "時",
  icon: React.createElement(AccessTimeIcon, { color: "action" }),
  initialBubbleUrls: ["toki"],
  backdropColor: "hsl(215, 38%, 20%)",

  register(context) {
    context.registerBubbleRoutes(tokiBubbleRoutes);
  },
};

registerBubly(TokiBubly);

export default TokiBubly;
