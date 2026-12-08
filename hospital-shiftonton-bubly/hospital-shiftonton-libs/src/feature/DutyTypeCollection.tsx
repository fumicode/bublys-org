'use client';

import { FC, useEffect } from "react";
import styled from "styled-components";
import {
  DutyType,
  DutyTypeSet,
  createHospitalDutyTypeSet,
  type TallyContribution,
} from "@bublys-org/hospital-shiftonton-model";
import { DutyTypeListView } from "../ui/DutyTypeListView.js";
import {
  useObjectShell,
  useObjectRepo,
  useObjectsPending,
} from "../objects/repository.js";
import {
  DUTY_TYPE_SET_TYPE,
  globalDutyTypeSetId,
} from "../objects/hospitalObjects.js";

const newDutyTypeId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `duty-${Date.now()}`;

type DutyTypeCollectionProps = {
  formatId?: string;
};

/**
 * グローバルの勤務区分セット（テンプレート）を編集するバブル。
 * 形態に応じたプリセットで初期化し、
 * 以後はバブルの中で自由に編集できる。
 */
export const DutyTypeCollection: FC<DutyTypeCollectionProps> = ({
  formatId = "hospital",
}) => {
  const globalId = globalDutyTypeSetId(formatId);
  const { object: set, update } = useObjectShell<DutyTypeSet>(
    DUTY_TYPE_SET_TYPE,
    globalId,
  );
  const repo = useObjectRepo<DutyTypeSet>(DUTY_TYPE_SET_TYPE);

  const pending = useObjectsPending();
  useEffect(() => {
    if (pending) return;
    if (!set) {
      repo.save(createHospitalDutyTypeSet(globalId));
    }
  }, [pending, set, repo, globalId]);

  const types = set?.types ?? [];

  const handleCommit = (
    id: string | null,
    draft: {
      name: string;
      shortName: string;
      present: boolean;
      startHour: number | undefined;
      startMin: number | undefined;
      endHour: number | undefined;
      endMin: number | undefined;
      tallyContributions: TallyContribution[];
      aliases: string[];
      inputKey: string;
    },
  ) => {
    const start =
      draft.startHour !== undefined
        ? { hour: draft.startHour, minute: draft.startMin }
        : undefined;
    const end =
      draft.endHour !== undefined
        ? { hour: draft.endHour, minute: draft.endMin }
        : undefined;

    if (id === null) {
      const dt = DutyType.of(
        newDutyTypeId(),
        draft.name.trim() || "新しい勤務区分",
        draft.shortName.trim() || "?",
        {
          present: draft.present,
          start,
          end,
          tallyContributions: draft.tallyContributions,
          aliases: draft.aliases.length > 0 ? draft.aliases : undefined,
          // 空でも空文字で残す（「無しと決めた」。既定の入力キーを補わせない）
          inputKey: draft.inputKey.trim(),
        },
      );
      update((s) => s.addType(dt));
    } else {
      update((s) => {
        const dt = DutyType.of(
          id,
          draft.name.trim() || "勤務区分",
          draft.shortName.trim() || "?",
          {
            present: draft.present,
            start,
            end,
            tallyContributions: draft.tallyContributions,
            aliases: draft.aliases.length > 0 ? draft.aliases : undefined,
            // 空でも空文字で残す（「無しと決めた」。既定の入力キーを補わせない）
            inputKey: draft.inputKey.trim(),
          },
        );
        const idx = s.types.findIndex((t) => t.id === id);
        if (idx < 0) return s;
        const next = [...s.types];
        next[idx] = dt;
        return new DutyTypeSet({ ...s.state, types: next });
      });
    }
  };

  const handleRemove = (id: string) => update((s) => s.remove(id));

  return (
    <StyledContainer>
      <div className="e-header">
        <h3>勤務区分 ({types.length})</h3>
      </div>
      <DutyTypeListView
        dutyTypes={types}
        onCommit={handleCommit}
        onRemove={handleRemove}
      />
    </StyledContainer>
  );
};

const StyledContainer = styled.div`
  .e-header {
    margin-bottom: 4px;

    h3 {
      margin: 0;
    }
  }
`;
