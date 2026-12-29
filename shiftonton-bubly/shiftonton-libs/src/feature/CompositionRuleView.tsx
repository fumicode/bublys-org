'use client';

/**
 * CompositionRuleView — 構成ルール1件のバブルの中身（feature 層）。
 *
 * 制約セットから該当ルールを取り出し、勤怠区分セットの AttendanceKind と一緒に
 * CompositionRuleDiagram へ渡す。構造は読み取り専用、最小人数だけ編集可能。
 */
import { FC, useMemo, useCallback } from "react";
import { ShiftCompositionConfig } from "@bublys-org/shiftonton-model";
import { CompositionRuleDiagram } from "../ui/CompositionRuleDiagram.js";
import { useAttendanceDictionary } from "../objects/attendanceDictionary.js";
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
  const dictionary = useAttendanceDictionary(constraintSetId);
  const attendanceKinds = useMemo(
    () => dictionary?.kinds ?? [],
    [dictionary],
  );

  const { constraintSet, canEdit, commit } = useConstraintSetEditor(constraintSetId);

  const rule = useMemo(
    () => constraintSet
      ?.getConfig<ShiftCompositionConfig>(ShiftCompositionConfig.KEY)
      ?.rule(ruleKey),
    [constraintSet, ruleKey],
  );

  const onSetMinCount = useCallback(
    (role: string, minCount: number) => {
      commit((set) =>
        set.updateConfig<ShiftCompositionConfig>(
          ShiftCompositionConfig.KEY,
          (config) => {
            const r = config.rule(ruleKey);
            if (!r) return config;
            const updated = r.setMinCount(role, minCount);
            return config.withState({
              rules: config.rules.map((rule) =>
                rule.key === ruleKey ? updated : rule,
              ),
            });
          },
        ),
      );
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
      attendanceKinds={attendanceKinds}
      onSetMinCount={canEdit ? onSetMinCount : undefined}
    />
  );
};

export const CompositionRuleView: FC<CompositionRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <CompositionRuleViewBody {...props} />
  </ConstraintSetWorld>
);
