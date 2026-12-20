'use client';

import { FC, useMemo } from "react";
import { AffinityRulesConfig, Staff } from "@bublys-org/hotel-shift-puzzle-model";
import { AffinityRuleSingleView } from "../ui/AffinityRuleSingleView.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";
import { useConstraintSetEditor } from "./useConstraintSetEditor.js";
import { useWorkingStaff } from "./workingStaff.js";

type AffinityRuleSinglePanelProps = {
  constraintSetId?: string;
  pairKey: string;
};

const Body: FC<AffinityRuleSinglePanelProps> = ({ constraintSetId, pairKey }) => {
  const { constraintSet, isGlobal } = useConstraintSetEditor(constraintSetId);
  const { staffList } = useWorkingStaff(isGlobal ? undefined : constraintSetId);

  const affinityConfig = useMemo(
    () =>
      constraintSet?.getConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY) ??
      new AffinityRulesConfig({ rules: [], anchors: [] }),
    [constraintSet]
  );

  const rule = useMemo(
    () => affinityConfig.rules.find((r) => r.key === pairKey),
    [affinityConfig, pairKey]
  );

  const staffById = useMemo(() => {
    const m = new Map<string, Staff>();
    for (const s of staffList) m.set(s.id, s);
    return m;
  }, [staffList]);

  if (!rule) {
    return (
      <div style={{ padding: 16, color: "#999", textAlign: "center" }}>
        斥力ペアが見つかりません
      </div>
    );
  }

  return (
    <AffinityRuleSingleView
      rule={rule}
      staffA={staffById.get(rule.staffIdA)}
      staffB={staffById.get(rule.staffIdB)}
    />
  );
};

export const AffinityRuleSinglePanel: FC<AffinityRuleSinglePanelProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <Body {...props} />
  </ConstraintSetWorld>
);
