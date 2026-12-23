'use client';

import { FC, useMemo } from "react";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import styled from "styled-components";
import { Staff } from "@bublys-org/hotel-shift-puzzle-model";
import { StaffListView } from "../ui/StaffListView.js";
import { useObjects, useObjectRepo } from "../objects/repository.js";
import { STAFF_TYPE } from "../objects/hotelObjects.js";
import { staffProfileResolver } from "./staffProfile.js";

/** 新しいスタッフの ID を生成する */
const newStaffId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `staff-${Date.now()}`;

export const StaffCollection: FC = () => {
  const staffList = useObjects<Staff>(STAFF_TYPE);
  const actions = useObjectRepo<Staff>(STAFF_TYPE);
  // 名前の横の記号は、勤務表と同じ引き方で読む（名簿は勤務表の外なので既定値だけ）
  const profileOf = useMemo(
    () => staffProfileResolver({ staffList }),
    [staffList]
  );

  const handleCreate = (name: string, department: string) => {
    actions.save(new Staff({ id: newStaffId(), name, departmentId: department || undefined }));
  };

  const handleRename = (id: string, name: string) => {
    const staff = staffList.find((s) => s.id === id);
    if (staff) actions.save(staff.rename(name));
  };

  const handleRemove = (id: string) => {
    actions.remove(id);
  };

  return (
    <StyledContainer>
      <div className="e-header">
        <BubbleHeader title={`スタッフ一覧 (${staffList.length}名)`} />
      </div>
      <StaffListView
        staffList={staffList}
        onCreate={handleCreate}
        onRename={handleRename}
        onRemove={handleRemove}
        profileOf={profileOf}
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
