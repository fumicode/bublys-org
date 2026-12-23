'use client';

import { FC, ReactNode, useMemo } from "react";
import { Department, Staff } from "@bublys-org/hotel-shift-puzzle-model";
import { DepartmentsProvider, type DepartmentLookup } from "../ui/departments.js";
import { useObjectRepo, useObjects, useRemovedIds } from "../objects/repository.js";
import { DEPARTMENT_TYPE, STAFF_TYPE } from "../objects/hotelObjects.js";

/**
 * 部署の読み書きの出どころ（選べる部署・id → 名前・名前を直す口）。
 * 記録された部署に、名簿のスタッフが指しているのに記録の無い部署（独立させる前の名前）を足して読む。
 * 記録の無い部署は、名前を直したときに初めて記録される（読んだだけでは保存しない）。
 */
export function useDepartments(): DepartmentLookup & {
  add: (name: string) => void;
  remove: (departmentId: string) => void;
} {
  const recorded = useObjects<Department>(DEPARTMENT_TYPE);
  const removedIds = useRemovedIds(DEPARTMENT_TYPE);
  const staffList = useObjects<Staff>(STAFF_TYPE);
  const repo = useObjectRepo<Department>(DEPARTMENT_TYPE);
  return useMemo(() => {
    const resolve = (id: string) => Department.resolve(recorded, id, removedIds);
    return {
      list: Department.listFor(recorded, staffList.map((s) => s.departmentId), removedIds),
      nameOf: (id) => (id ? resolve(id).name : ""),
      rename: (id, name) => {
        // 削除した部署は直さない（直すと、消したはずの部署が戻ってくる）
        if (!id || removedIds.has(id)) return;
        const before = resolve(id);
        const after = before.rename(name);
        if (after !== before) repo.save(after);
      },
      // id の採番はここ（ドメインは採番しない）
      add: (name) => {
        const trimmed = name.trim();
        if (trimmed) repo.save(Department.create({ id: crypto.randomUUID(), name: trimmed }));
      },
      remove: (id) => {
        // 記録の無い部署（独立させる前の名前）も消せるように、先に記録してから墓標を置く
        if (!recorded.some((d) => d.id === id)) repo.save(Department.fallback(id));
        repo.remove(id);
      },
    };
  }, [recorded, removedIds, staffList, repo]);
}

/** 配下の画面に、部署の名前の引き方を渡す（バブルごとに 1 つ。app 層がルートを包む） */
export const DepartmentsScope: FC<{ children: ReactNode }> = ({ children }) => {
  const { list, nameOf, rename } = useDepartments();
  const value = useMemo(() => ({ list, nameOf, rename }), [list, nameOf, rename]);
  return <DepartmentsProvider value={value}>{children}</DepartmentsProvider>;
};
