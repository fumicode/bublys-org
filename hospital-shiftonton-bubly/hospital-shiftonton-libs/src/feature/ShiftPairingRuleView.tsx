'use client';

import { FC, useMemo } from "react";
import { ConstraintSet, DutyTypeSet, WorkShift } from "@bublys-org/hospital-shiftonton-model";
import { ShiftPairingRuleDiagram } from "../ui/ShiftPairingRuleDiagram.js";
import { useObject } from "../objects/repository.js";
import { DUTY_TYPE_SET_TYPE, CONSTRAINT_SET_TYPE } from "../objects/hospitalObjects.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";

type ShiftPairingRuleViewProps = {
  constraintSetId?: string;
  ruleKey: string;
};

const ShiftPairingRuleViewBody: FC<ShiftPairingRuleViewProps> = ({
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
    () => constraints?.shiftPairingRule(ruleKey),
    [constraints, ruleKey],
  );

  if (!rule) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        必須シーケンスのルール「{ruleKey}」が見つかりません。
      </div>
    );
  }

  return <ShiftPairingRuleDiagram rule={rule} workShifts={workShifts} />;
};

export const ShiftPairingRuleView: FC<ShiftPairingRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <ShiftPairingRuleViewBody {...props} />
  </ConstraintSetWorld>
);
