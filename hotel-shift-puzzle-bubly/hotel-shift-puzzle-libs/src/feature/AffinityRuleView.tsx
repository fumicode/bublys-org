'use client';

import { FC, useCallback, useMemo } from "react";
import { getDragType, extractIdFromUrl } from "@bublys-org/bubbles-ui";
import { AffinityRulesConfig } from "@bublys-org/hotel-shift-puzzle-model";
import { AffinityRuleDiagram } from "../ui/AffinityRuleDiagram.js";
import { STAFF_TYPE } from "../objects/hotelObjects.js";
import { ConstraintSetWorld } from "./ConstraintSetWorld.js";
import { useConstraintSetEditor } from "./useConstraintSetEditor.js";
import { useWorkingStaff } from "./workingStaff.js";

type AffinityRuleViewProps = {
  constraintSetId?: string;
};

const AffinityRuleViewBody: FC<AffinityRuleViewProps> = ({
  constraintSetId,
}) => {
  const { constraintSet, isGlobal, commit } =
    useConstraintSetEditor(constraintSetId);
  const { staffList } = useWorkingStaff(isGlobal ? undefined : constraintSetId);

  const affinityConfig = useMemo(
    () =>
      constraintSet?.getConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY) ??
      new AffinityRulesConfig({ rules: [], anchors: [] }),
    [constraintSet]
  );

  const groups = useMemo(() => affinityConfig.groups, [affinityConfig]);

  const staffOf = useMemo(() => {
    const byId = new Map(staffList.map((s) => [s.id, s]));
    return (id: string) => byId.get(id);
  }, [staffList]);

  const dropAcceptTypes = useMemo(() => [getDragType(STAFF_TYPE)], []);

  const handleDropAnchor = useCallback(
    (url: string) => {
      const staffId = extractIdFromUrl(url);
      if (!staffId) return;
      commit((set) =>
        set.updateConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY, (c) =>
          c.addAnchor(staffId)
        )
      );
    },
    [commit]
  );

  const handleDropPartner = useCallback(
    (anchorStaffId: string, url: string) => {
      const staffId = extractIdFromUrl(url);
      if (!staffId) return;
      commit((set) =>
        set.updateConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY, (c) =>
          c.addPartner(anchorStaffId, staffId)
        )
      );
    },
    [commit]
  );

  const handleRemoveAnchor = useCallback(
    (anchorStaffId: string) => {
      commit((set) =>
        set.updateConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY, (c) =>
          c.removeAnchor(anchorStaffId)
        )
      );
    },
    [commit]
  );

  const handleRemovePartner = useCallback(
    (anchorStaffId: string, partnerStaffId: string) => {
      commit((set) =>
        set.updateConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY, (c) =>
          c.removePartner(anchorStaffId, partnerStaffId)
        )
      );
    },
    [commit]
  );

  return (
    <AffinityRuleDiagram
      groups={groups}
      allRules={affinityConfig.rules}
      staffOf={staffOf}
      dropAcceptTypes={dropAcceptTypes}
      onDropAnchor={handleDropAnchor}
      onDropPartner={handleDropPartner}
      onRemoveAnchor={handleRemoveAnchor}
      onRemovePartner={handleRemovePartner}
    />
  );
};

export const AffinityRuleView: FC<AffinityRuleViewProps> = (props) => (
  <ConstraintSetWorld constraintSetId={props.constraintSetId}>
    <AffinityRuleViewBody {...props} />
  </ConstraintSetWorld>
);
