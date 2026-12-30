'use client';

import { FC, useEffect } from "react";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import styled from "styled-components";
import { defaultAttendanceKindSetFor } from "@bublys-org/shiftonton-model";
import { WorkShiftListView } from "../ui/WorkShiftListView.js";
import { useObjectsPending } from "../objects/repository.js";
import { globalAttendanceKindSetId } from "../objects/shiftontonObjects.js";
import {
  attendanceKindSetIdOf,
  useAttendanceDictionaryShell,
} from "../objects/attendanceDictionary.js";
import { useCurrentOrganization } from "./OrganizationContext.js";

/** 新しい勤務帯の ID を生成する */
const newWorkShiftId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `shift-${Date.now()}`;

type WorkShiftCollectionProps = {
  /** @deprecated Organization から取得する。互換のため残す */
  formatId?: string;
};

/**
 * テンプレートの辞書のうち、勤務の区分（勤務帯）を編集するバブル。
 * ここで整えた勤務帯が、勤務表作成時にコピーされて各勤務表の辞書になる。
 * 書く先は勤怠区分セット1つ（勤怠区分のバブルと同じもの）。並びは勤務帯セットの決まり。
 */
export const WorkShiftCollection: FC<WorkShiftCollectionProps> = ({ formatId: formatIdProp }) => {
  const org = useCurrentOrganization();
  const formatId = formatIdProp ?? org?.formatId ?? "hotel";
  const globalId = globalAttendanceKindSetId(formatId);
  const { dictionary, update, save } = useAttendanceDictionaryShell(globalId);

  // 無ければ既定のグローバルセットをその場で用意する。
  // 状態が揃うまでは動かさない（追い出されただけのセットを既定で上書きしないため）。
  const pending = useObjectsPending();
  useEffect(() => {
    if (pending) return;
    if (!dictionary) {
      save(defaultAttendanceKindSetFor(formatId, attendanceKindSetIdOf(globalId)));
    }
  }, [pending, dictionary, save, globalId, formatId]);

  const shifts = dictionary?.workKinds() ?? [];

  // 勤務帯の追加／編集を確定する（フォームの ✅ 押下時に1回だけ呼ばれる → 保存も1回）。
  const handleCommitShift = (
    id: string | null,
    draft: { name: string; hour: number }
  ) => {
    const name = draft.name.trim() || "新しい勤務帯";
    if (id === null) {
      update((s) => s.addWorkShift({ id: newWorkShiftId(), name, start: { hour: draft.hour } }));
    } else {
      // 改名と時刻変更をまとめて1インスタンスにして保存（1コミット）
      update((s) => s.rename(id, name).changeStart(id, { hour: draft.hour }));
    }
  };

  const handleRemove = (id: string) => update((s) => s.remove(id));

  return (
    <StyledContainer>
      <div className="e-header">
        <BubbleHeader title={`勤務帯 (${shifts.length})`} />
      </div>
      <WorkShiftListView
        workShifts={shifts}
        onCommitShift={handleCommitShift}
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
