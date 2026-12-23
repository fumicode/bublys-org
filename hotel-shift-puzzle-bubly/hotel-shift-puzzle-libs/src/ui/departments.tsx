'use client';

/**
 * 部署の名前の引き方 ── **部署の名前は、どこでも部署（Department）から引く。**
 * スタッフが持つのは部署の id だけなので、画面に出すところは必ずここを通す
 * （id は人に見せない。店舗の名前と同じ考え方）。
 *
 * 値を用意するのは feature 層（`feature/DepartmentsScope`）。用意されていない所では、
 * id をそのまま名前として読む（部署を独立させる前の名前がこれに当たる）。
 */
import { FC, createContext, useContext, useState } from "react";
import { TextField } from "@mui/material";
import type { Department } from "../domain/index.js";

export type DepartmentLookup = {
  /** いま選べる部署 */
  list: readonly Department[];
  /** id → 名前（未所属は空文字列） */
  nameOf: (departmentId: string) => string;
  /** 部署の名前を直す（直せない所では undefined） */
  rename?: (departmentId: string, name: string) => void;
};

const NO_DEPARTMENTS: DepartmentLookup = { list: [], nameOf: (id) => id };

const DepartmentsContext = createContext<DepartmentLookup>(NO_DEPARTMENTS);

export const DepartmentsProvider = DepartmentsContext.Provider;

export const useDepartmentLookup = (): DepartmentLookup => useContext(DepartmentsContext);

/** 部署の名前（未所属なら何も出さない） */
export const DepartmentName: FC<{ id: string; fallback?: string }> = ({ id, fallback = "" }) => {
  const { nameOf } = useDepartmentLookup();
  return <>{(id && nameOf(id)) || fallback}</>;
};

/** 所属を 1 つ選ぶ（選べるのは 1 つだけ＝排他）。値は部署の id、空文字列＝未所属 */
export const DepartmentSelect: FC<{
  value: string;
  onChange: (departmentId: string) => void;
  label?: string;
  className?: string;
}> = ({ value, onChange, label = "部署", className }) => {
  const { list, nameOf } = useDepartmentLookup();
  // 一覧に無い部署（削除された部署など）を指していても、いまの値は選択肢に出す
  const missing = value !== "" && !list.some((d) => d.id === value);
  return (
    <TextField
      select
      className={className}
      variant="standard"
      size="small"
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
    >
      <option value="">（未所属）</option>
      {missing && <option value={value}>{nameOf(value)}</option>}
      {list.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}
        </option>
      ))}
    </TextField>
  );
};

/**
 * 直せる部署名。ダブルクリックでその場で直す（Enter で確定、Esc でやめる）。
 * 直すのは部署そのものなので、そこに所属する全員の表示が変わる。
 */
export const EditableDepartmentName: FC<{ id: string; fallback?: string }> = ({ id, fallback = "" }) => {
  const { nameOf, rename } = useDepartmentLookup();
  const [draft, setDraft] = useState<string | undefined>();
  const name = id ? nameOf(id) : "";
  if (!id || !rename) return <>{name || fallback}</>;
  if (draft === undefined) {
    return (
      <span
        title="ダブルクリックで部署の名前を直す（所属する全員の表示が変わります）"
        onDoubleClick={(e) => {
          e.stopPropagation();
          setDraft(name);
        }}
      >
        {name}
      </span>
    );
  }
  const commit = () => {
    rename(id, draft);
    setDraft(undefined);
  };
  return (
    <input
      autoFocus
      aria-label="部署の名前"
      value={draft}
      style={{ font: "inherit", width: "100%", boxSizing: "border-box" }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onMouseDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        // 勤務表のキーボード操作に拾われないように、ここで止める
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setDraft(undefined);
      }}
    />
  );
};
