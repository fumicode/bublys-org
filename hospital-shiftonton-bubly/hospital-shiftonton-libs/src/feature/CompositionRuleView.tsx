'use client';

/**
 * CompositionRuleView — 構成ルール1件のバブルの中身（feature 層）。
 *
 * 制約セットから該当ルールを取り出し、勤務帯セットの DutyType と一緒に
 * CompositionRuleDiagram へ渡す。構造は読み取り専用、最小人数だけ編集可能。
 */
import { FC, useMemo, useCallback } from "react";
import { DutyTypeSet } from "@bublys-org/hospital-shiftonton-model";
import { CompositionRuleDiagram } from "../ui/CompositionRuleDiagram.js";
import { useObject } from "../objects/repository.js";
import { DUTY_TYPE_SET_TYPE } from "../objects/hospitalObjects.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";
import { useConstraintSetEditor } from "./useConstraintSetEditor.js";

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

  const { constraintSet, canEdit, commit } = useConstraintSetEditor(constraintSetId);

  const rule = useMemo(
    () => constraintSet?.compositionRule(ruleKey),
    [constraintSet, ruleKey],
  );

  const onSetMinCount = useCallback(
    (role: string, minCount: number) => {
      commit((set) => {
        const r = set.compositionRule(ruleKey);
        if (!r) return set;
        return set.updateCompositionRule(r.setMinCount(role, minCount));
      });
    },
    [commit, ruleKey],
  );

  if (!rule) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        構成ルール「{ruleKey}」が見つかりません。
      </div>
    );
  }

  return (
    <CompositionRuleDiagram
      rule={rule}
      dutyTypes={dutyTypes}
      onSetMinCount={canEdit ? onSetMinCount : undefined}
    />
  );
};

export const CompositionRuleView: FC<CompositionRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <CompositionRuleViewBody {...props} />
  </ConstraintSetWorld>
);
