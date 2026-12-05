'use client';

import { FC, useMemo } from "react";
import { ConstraintSet, DutyTypeSet, WorkShift } from "@bublys-org/hospital-shiftonton-model";
import { ShiftIntervalRuleDiagram } from "../ui/ShiftIntervalRuleDiagram.js";
import { useObject } from "../objects/repository.js";
import { DUTY_TYPE_SET_TYPE, CONSTRAINT_SET_TYPE } from "../objects/hospitalObjects.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";

type ShiftIntervalRuleViewProps = {
  /** どの制約セットか（"global" か scheduleId） */
  constraintSetId?: string;
  /** 表示する勤務間インターバルのルールキー（例: "late"） */
  ruleKey: string;
};

/**
 * 勤務間インターバルのルール1件をビジュアル化するバブルの中身。
 * 制約セット（グローバルのテンプレート／勤務表ごとの独自セット）から該当ルールを取り出し、
 * その勤務表の勤務帯セットと一緒に {@link ShiftIntervalRuleDiagram} へ渡す。
 *
 * 翌日の選択肢は「この勤務表が持っている勤務帯」なので勤務帯セットが要る。ルールだけだと
 * 禁止されている勤務帯しか分からず、「では何なら入れるのか」が描けない。
 *
 * 責任者ルールのバブル（LeaderRuleView）と違い、いまは読み取り専用。
 */
const ShiftIntervalRuleViewBody: FC<ShiftIntervalRuleViewProps> = ({
  constraintSetId,
  ruleKey,
}) => {
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, constraintSetId);
  const workShifts = useMemo(
    () => (dutyTypeSet?.presentTypes() ?? []).map((dt) => new WorkShift({
      id: dt.id, name: dt.name, startMinute: dt.startMinute ?? 0, shortName: dt.shortName,
    })),
    [dutyTypeSet],
  );
  const constraints = useObject<ConstraintSet>(CONSTRAINT_SET_TYPE, constraintSetId);

  const rule = useMemo(
    () => constraints?.shiftIntervalRule(ruleKey),
    [constraints, ruleKey]
  );

  if (!rule) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        勤務間インターバルのルール「{ruleKey}」が見つかりません。
      </div>
    );
  }

  return <ShiftIntervalRuleDiagram rule={rule} workShifts={workShifts} />;
};

/**
 * その制約セットの世界に入ってから中身を描く。
 * 包まないと勤務表の世界ではなくグローバル台帳を読んでしまう（責任者ルールのバブルと同じ）。
 */
export const ShiftIntervalRuleView: FC<ShiftIntervalRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <ShiftIntervalRuleViewBody {...props} />
  </ConstraintSetWorld>
);
