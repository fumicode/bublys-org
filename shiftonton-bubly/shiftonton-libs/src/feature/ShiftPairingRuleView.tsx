'use client';

/**
 * ShiftPairingRuleView — 必須シーケンス1件のバブルの中身（feature 層）。
 *
 * useConstraintSetEditor から制約セットと勤務帯を取得し、
 * ShiftPairingRuleDiagram へ渡す。
 */
import { FC, useMemo } from "react";
import { ShiftPairingConfig } from "@bublys-org/shiftonton-model";
import { ShiftPairingRuleDiagram } from "../ui/ShiftPairingRuleDiagram.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";
import { useConstraintSetEditor } from "./useConstraintSetEditor.js";

type ShiftPairingRuleViewProps = {
  constraintSetId?: string;
  ruleKey: string;
};

const ShiftPairingRuleViewBody: FC<ShiftPairingRuleViewProps> = ({
  constraintSetId,
  ruleKey,
}) => {
  const { constraintSet, workShifts } = useConstraintSetEditor(constraintSetId);

  const rule = useMemo(
    () => constraintSet
      ?.getConfig<ShiftPairingConfig>(ShiftPairingConfig.KEY)
      ?.rule(ruleKey),
    [constraintSet, ruleKey],
  );

  if (!rule) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        必須シーケンスのルール「{ruleKey}」が見つかりません。
      </div>
    );
  }

  return <ShiftPairingRuleDiagram rule={rule} workShifts={[...workShifts]} />;
};

export const ShiftPairingRuleView: FC<ShiftPairingRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <ShiftPairingRuleViewBody {...props} />
  </ConstraintSetWorld>
);
