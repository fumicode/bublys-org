'use client';

/**
 * CompositionRuleView — 構成ルール1件のバブルの中身（feature 層）。
 *
 * 制約セットから該当ルールを取り出し、勤務帯セットの DutyType と一緒に
 * CompositionRuleDiagram へ渡す。いまは読み取り専用。
 */
import { FC, useMemo } from "react";
import { ConstraintSet, DutyTypeSet } from "@bublys-org/hospital-shiftonton-model";
import { CompositionRuleDiagram } from "../ui/CompositionRuleDiagram.js";
import { useObject } from "../objects/repository.js";
import { DUTY_TYPE_SET_TYPE, CONSTRAINT_SET_TYPE } from "../objects/hospitalObjects.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";

type CompositionRuleViewProps = {
  constraintSetId?: string;
  ruleKey: string;
};

const CompositionRuleViewBody: FC<CompositionRuleViewProps> = ({
  constraintSetId,
  ruleKey,
}) => {
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, constraintSetId);
  const dutyTypes = useMemo(
    () => dutyTypeSet?.types ?? [],
    [dutyTypeSet],
  );
  const constraints = useObject<ConstraintSet>(CONSTRAINT_SET_TYPE, constraintSetId);

  const rule = useMemo(
    () => constraints?.compositionRule(ruleKey),
    [constraints, ruleKey],
  );

  if (!rule) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        構成ルール「{ruleKey}」が見つかりません。
      </div>
    );
  }

  return <CompositionRuleDiagram rule={rule} dutyTypes={dutyTypes} />;
};

export const CompositionRuleView: FC<CompositionRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <CompositionRuleViewBody {...props} />
  </ConstraintSetWorld>
);
