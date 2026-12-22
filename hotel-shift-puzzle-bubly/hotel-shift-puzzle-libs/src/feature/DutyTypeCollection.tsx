'use client';

import { FC, useEffect } from "react";
import styled from "styled-components";
import {
  AttendanceKind,
  AttendanceKindSet,
  createGovernmentAttendanceKindSet,
  type TallyContribution,
} from "@bublys-org/hotel-shift-puzzle-model";
import { DutyTypeListView } from "../ui/DutyTypeListView.js";
import {
  useObjectShell,
  useObjectRepo,
  useObjectsPending,
} from "../objects/repository.js";
import {
  DUTY_TYPE_SET_TYPE,
  globalDutyTypeSetId,
} from "../objects/hotelObjects.js";

const newDutyTypeId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `duty-${Date.now()}`;

type DutyTypeCollectionProps = {
  formatId?: string;
};

/**
 * グローバルの勤務区分セット（テンプレート）を編集するバブル。
 * WorkShiftCollection と同じパターン。形態に応じたプリセットで初期化し、
 * 以後はバブルの中で自由に編集できる。
 */
export const DutyTypeCollection: FC<DutyTypeCollectionProps> = ({
  formatId = "government",
}) => {
  const globalId = globalDutyTypeSetId(formatId);
  const { object: set, update } = useObjectShell<AttendanceKindSet>(
    DUTY_TYPE_SET_TYPE,
    globalId,
  );
  const repo = useObjectRepo<AttendanceKindSet>(DUTY_TYPE_SET_TYPE);

  const pending = useObjectsPending();
  useEffect(() => {
    if (pending) return;
    if (!set) {
      repo.save(createGovernmentAttendanceKindSet(globalId));
    }
  }, [pending, set, repo, globalId]);

  const types = set?.kinds ?? [];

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
      const dt = AttendanceKind.of(
        newDutyTypeId(),
        draft.name.trim() || "新しい勤務区分",
        draft.shortName.trim() || "?",
        {
          category: draft.present ? "work" : "dayOff",
          start,
          end,
          tallyContributions: draft.tallyContributions,
          aliases: draft.aliases.length > 0 ? draft.aliases : undefined,
        },
      );
      update((s) => s.add(dt));
    } else {
      update((s) => {
        const dt = AttendanceKind.of(
          id,
          draft.name.trim() || "勤務区分",
          draft.shortName.trim() || "?",
          {
            category: draft.present ? "work" : "dayOff",
            start,
            end,
            tallyContributions: draft.tallyContributions,
            aliases: draft.aliases.length > 0 ? draft.aliases : undefined,
          },
        );
        const idx = s.kinds.findIndex((t: AttendanceKind) => t.id === id);
        if (idx < 0) return s;
        const next = [...s.kinds];
        next[idx] = dt;
        return new AttendanceKindSet({ ...s.state, kinds: next });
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
