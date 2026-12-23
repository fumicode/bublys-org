'use client';

import { FC, useState } from "react";
import styled from "styled-components";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CloseIcon from "@mui/icons-material/Close";
import { ObjectView } from "@bublys-org/bubbles-ui";
import type { Department, Staff } from "../domain/index.js";
import { EditableDepartmentName } from "./departments.js";

type DepartmentBoardViewProps = {
  staffList: readonly Staff[];
  departments: readonly Department[];
  /** その人の所属を変える（空文字列＝未所属） */
  onAssign: (staffId: string, departmentId: string) => void;
  onAdd: (name: string) => void;
  onRename?: (departmentId: string, name: string) => void;
  onRemove: (departmentId: string) => void;
};

/**
 * 部署と所属の表 ── 行＝スタッフ、列＝部署。1 行で選べるのは 1 つだけ（所属は排他）。
 * 列の見出し（部署の名前）はダブルクリックで直せる。
 */
export const DepartmentBoardView: FC<DepartmentBoardViewProps> = ({
  staffList,
  departments,
  onAssign,
  onAdd,
  onRemove,
}) => {
  const [name, setName] = useState("");
  const countOf = (departmentId: string) =>
    staffList.filter((s) => s.departmentId === departmentId).length;
  const known = new Set(departments.map((d) => d.id));
  // 一覧に無い部署（削除された部署）を指す人は、未所属の列に印を付けて出す
  const isLost = (staff: Staff) => staff.departmentId !== "" && !known.has(staff.departmentId);
  const add = () => {
    if (!name.trim()) return;
    onAdd(name);
    setName("");
  };

  return (
    <StyledBoard>
      <h3 className="e-title">
        <ApartmentIcon fontSize="small" />
        部署と所属
      </h3>
      <p className="e-note">
        1人が所属できる部署は1つです。部署の名前はダブルクリックで直せます（所属する全員の表示が変わります）
      </p>
      <div className="e-scroll">
        <table className="e-table">
          <thead>
            <tr>
              <th className="e-staff-head">スタッフ ({staffList.length})</th>
              <th>
                未所属
                <span className="e-count">{staffList.length - staffList.filter((s) => known.has(s.departmentId)).length}</span>
              </th>
              {departments.map((d) => {
                const count = countOf(d.id);
                return (
                  <th key={d.id}>
                    <EditableDepartmentName id={d.id} />
                    <span className="e-count">{count}</span>
                    <button
                      type="button"
                      className="e-remove"
                      aria-label={`${d.name}を削除`}
                      title={count > 0 ? "所属している人がいる部署は消せません" : "この部署を削除"}
                      disabled={count > 0}
                      onClick={() => onRemove(d.id)}
                    >
                      <CloseIcon fontSize="inherit" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {staffList.map((staff) => (
              <tr key={staff.id}>
                <th scope="row" className="e-staff">
                  <ObjectView object={staff} label={staff.name} openingPosition="bubble-side-right">
                    <span>{staff.name}</span>
                  </ObjectView>
                </th>
                <td>
                  <input
                    type="radio"
                    name={`department:${staff.id}`}
                    aria-label={`${staff.name}：未所属`}
                    checked={!known.has(staff.departmentId)}
                    onChange={() => onAssign(staff.id, "")}
                  />
                  {isLost(staff) && <span className="e-lost" title="削除された部署を指しています">?</span>}
                </td>
                {departments.map((d) => (
                  <td key={d.id} className={staff.departmentId === d.id ? "is-on" : undefined}>
                    <input
                      type="radio"
                      name={`department:${staff.id}`}
                      aria-label={`${staff.name}：${d.name}`}
                      checked={staff.departmentId === d.id}
                      onChange={() => onAssign(staff.id, d.id)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form
        className="e-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          type="text"
          aria-label="新しい部署の名前"
          placeholder="新しい部署の名前"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" disabled={!name.trim()}>＋ 部署を追加</button>
      </form>
    </StyledBoard>
  );
};

const StyledBoard = styled.div`
  padding: 12px 16px 16px;
  font-size: 13px;
  color: #263238;

  .e-title {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: 15px;
  }

  .e-note {
    margin: 2px 0 8px;
    color: #78909c;
    font-size: 12px;
  }

  .e-scroll {
    max-height: 60vh;
    overflow: auto;
  }

  .e-table {
    border-collapse: collapse;

    th,
    td {
      padding: 3px 10px;
      border-bottom: 1px solid #eceff1;
      white-space: nowrap;
    }

    thead th {
      position: sticky;
      top: 0;
      z-index: 1;
      background: #fff;
      border-bottom: 1px solid #b0bec5;
      font-weight: 600;
      text-align: center;
    }

    td {
      text-align: center;
    }

    /* 選ばれている所属。行を横に追わなくても列で読めるように地を付ける */
    td.is-on {
      background: #e3f2fd;
    }

    .e-staff-head,
    .e-staff {
      text-align: left;
      font-weight: 400;
    }

    thead .e-staff-head {
      color: #78909c;
      font-size: 11px;
    }
  }

  .e-count {
    margin-left: 4px;
    color: #90a4ae;
    font-size: 11px;
    font-weight: 400;
  }

  .e-lost {
    margin-left: 2px;
    color: #90a4ae;
    font-size: 11px;
  }

  .e-remove {
    display: inline-flex;
    margin-left: 2px;
    padding: 1px;
    border: none;
    border-radius: 3px;
    background: none;
    color: #90a4ae;
    vertical-align: middle;
    cursor: pointer;

    &:hover:not(:disabled) {
      background: #eceff1;
      color: #37474f;
    }

    &:disabled {
      color: #dfe5e8;
      cursor: default;
    }
  }

  .e-add {
    display: flex;
    gap: 6px;
    margin-top: 10px;

    input {
      flex: 0 1 200px;
      padding: 2px 6px;
      border: 1px solid #cfd8dc;
      border-radius: 4px;
      font: inherit;
    }

    button {
      padding: 2px 10px;
      border: 1px solid #90a4ae;
      border-radius: 4px;
      background: #fff;
      font: inherit;
      cursor: pointer;

      &:disabled {
        color: #b0bec5;
        border-color: #cfd8dc;
        cursor: default;
      }
    }
  }
`;
