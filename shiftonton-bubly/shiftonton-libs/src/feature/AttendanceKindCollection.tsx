'use client';

import { FC, useEffect } from "react";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import styled from "styled-components";
import {
  AttendanceKind,
  AttendanceKindSet,
  defaultAttendanceKindSetFor,
  type TallyContribution,
} from "@bublys-org/shiftonton-model";
import { AttendanceKindListView } from "../ui/AttendanceKindListView.js";
import { useObject, useObjectsPending } from "../objects/repository.js";
import {
  ATTENDANCE_KIND_SET_TYPE,
  WORKSHIFT_SET_TYPE,
  globalAttendanceKindSetId,
  globalWorkShiftSetId,
} from "../objects/shiftontonObjects.js";
import { useAttendanceDictionaryShell } from "../objects/attendanceDictionary.js";
import type { WorkShiftSet } from "@bublys-org/shiftonton-model";
import { useCurrentOrganization } from "./OrganizationContext.js";

const newAttendanceKindId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `duty-${Date.now()}`;

type AttendanceKindCollectionProps = {
  /** @deprecated Organization から取得する。互換のため残す */
  formatId?: string;
};

/**
 * グローバルの勤怠区分セット（テンプレート）を編集するバブル。
 * WorkShiftCollection と同じパターン。形態に応じたプリセットで初期化し、
 * 以後はバブルの中で自由に編集できる。
 */
export const AttendanceKindCollection: FC<AttendanceKindCollectionProps> = ({
  formatId: formatIdProp,
}) => {
  const org = useCurrentOrganization();
  const formatId = formatIdProp ?? org?.formatId ?? "hotel";
  const globalId = globalAttendanceKindSetId(formatId);
  const { dictionary: set, update, save } = useAttendanceDictionaryShell(globalId);
  // 保存された勤怠区分セットがまだ無ければ、形態の既定で用意する。古い勤務帯セットが
  // 残っていれば勤務の区分はそこから引き継ぐ（休日・休暇の区分だけ既定で補う）。
  const stored = useObject<AttendanceKindSet>(ATTENDANCE_KIND_SET_TYPE, globalId);
  const legacy = useObject<WorkShiftSet>(WORKSHIFT_SET_TYPE, globalWorkShiftSetId(formatId));

  const pending = useObjectsPending();
  useEffect(() => {
    if (pending) return;
    if (!stored) {
      save(defaultAttendanceKindSetFor(formatId, globalId, legacy));
    }
  }, [pending, stored, legacy, save, globalId, formatId]);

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
        newAttendanceKindId(),
        draft.name.trim() || "新しい勤怠区分",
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
          draft.name.trim() || "勤怠区分",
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
        <BubbleHeader title={`勤怠区分 (${types.length})`} />
      </div>
      <AttendanceKindListView
        attendanceKinds={types}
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
