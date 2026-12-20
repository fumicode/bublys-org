'use client';

import { FC, useCallback, useMemo } from "react";
import { Staff } from "@bublys-org/hotel-shift-puzzle-model";
import { personalConstraintSpecOf } from "../ui/constraint-icons/personalConstraintSpecs.js";
import { PersonalConstraintView } from "../ui/PersonalConstraintView.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";
import { useConstraintSetEditor } from "./useConstraintSetEditor.js";
import { useObjects } from "../objects/repository.js";
import { STAFF_TYPE } from "../objects/hotelObjects.js";

type Props = {
  constraintSetId?: string;
  specKey: string;
};

const PersonalConstraintBubbleViewBody: FC<Props> = ({
  constraintSetId,
  specKey,
}) => {
  const spec = personalConstraintSpecOf(specKey);
  const { constraintSet, canEdit, commit } =
    useConstraintSetEditor(constraintSetId);

  const staffList = useObjects<Staff>(STAFF_TYPE);
  const staff = useMemo(
    () => staffList.map((s) => ({ id: s.id, name: s.name })),
    [staffList]
  );

  const overrideOf = useCallback(
    (staffId: string) =>
      constraintSet ? spec?.readOverride(constraintSet, staffId) : undefined,
    [constraintSet, spec]
  );

  if (!spec) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        制約「{specKey}」が見つかりません。
      </div>
    );
  }

  if (!constraintSet) {
    return (
      <div style={{ padding: 16, color: "#888", fontSize: "0.85em" }}>
        制約セットを読み込み中…
      </div>
    );
  }

  return (
    <PersonalConstraintView
      spec={spec}
      enabled={spec.readEnabled(constraintSet)}
      defaultValue={spec.readDefault(constraintSet)}
      overrideOf={overrideOf}
      staff={staff.length > 0 ? staff : undefined}
      onCommit={
        canEdit
          ? {
              setEnabled: (v) => commit((set) => spec.applyEnabled(set, v)),
              setDefault: (key) => commit((set) => spec.applyDefault(set, key)),
              setOverride: (staffId, key) =>
                commit((set) => spec.applyOverride(set, staffId, key)),
            }
          : undefined
      }
    />
  );
};

export const PersonalConstraintBubbleView: FC<Props> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <PersonalConstraintBubbleViewBody {...props} />
  </ConstraintSetWorld>
);
