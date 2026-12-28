'use client';

import { FC, useMemo } from "react";
import { WorldLineScopeView } from "@bublys-org/bubbles-ui";
import { useWorld } from "../objects/world.js";
import { LeaveWalletWorld } from "./LeaveWalletWorld.js";
import { worldLineViewBindings } from "./scheduleWorldLineKeys.js";

const Body: FC = () => {
  const { here: scope } = useWorld();
  const keyBindings = useMemo(() => worldLineViewBindings(scope), [scope]);
  if (!scope.graph.state.rootNodeId) {
    return (
      <div style={{ padding: 24, color: "#888", fontSize: "0.85em" }}>
        まだ増減がありません。付与・使用を記録すると、ここに経緯が残ります。
      </div>
    );
  }
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <WorldLineScopeView scope={scope} keyBindings={keyBindings} nameable />
    </div>
  );
};

/** おやすみ財布の世界線 ── 1ノードが1回の増減。押すとその時点の財布に戻って見られる */
export const LeaveWalletWorldLineView: FC<{ staffId: string }> = ({ staffId }) => (
  <LeaveWalletWorld staffId={staffId}>
    <Body />
  </LeaveWalletWorld>
);
