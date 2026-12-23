'use client';

import { FC } from "react";
import { Staff } from "@bublys-org/hotel-shift-puzzle-model";
import { DepartmentBoardView } from "../ui/DepartmentBoardView.js";
import { useObjectRepo, useObjects } from "../objects/repository.js";
import { STAFF_TYPE } from "../objects/hotelObjects.js";
import { useDepartments } from "./DepartmentsScope.js";

/**
 * 部署と所属のバブル ── 部署を作る・名前を直す・消す、スタッフの所属を選ぶ。
 * 所属はスタッフが持つ（部署の id を 1 つ）。ここで変えるのは名簿のスタッフ。
 * すでにある勤務表には名簿が焼き付いているので、そちらの所属は動かない（部署の名前は動く）。
 */
export const DepartmentBoard: FC = () => {
  const staffList = useObjects<Staff>(STAFF_TYPE);
  const staffRepo = useObjectRepo<Staff>(STAFF_TYPE);
  const departments = useDepartments();
  return (
    <DepartmentBoardView
      staffList={staffList}
      departments={departments.list}
      onAssign={(staffId, departmentId) => {
        const staff = staffList.find((s) => s.id === staffId);
        const next = staff?.changeDepartment(departmentId);
        if (next && next !== staff) staffRepo.save(next);
      }}
      onAdd={departments.add}
      onRename={departments.rename}
      onRemove={departments.remove}
    />
  );
};
