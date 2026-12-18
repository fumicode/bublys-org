import { ComponentPropsWithoutRef, FC } from "react";
import styled from "styled-components";
import { ObjectView } from "@bublys-org/bubbles-ui";
import type { TemporalObject } from "@bublys-org/toki-model";
import { TOKI_TYPE_NAME, tokiUrl } from "../domain/tokiUrl.js";
import { TemporalKindIcon } from "./TemporalKindIcon.js";

type Props = {
  value: TemporalObject;
  /** 出す文字。省略すると値の呼び名（`label`）。格子の中では「18」のように短く言う */
  text?: string;
  /** 大きく出す（泡の見出し） */
  size?: "small" | "medium" | "large";
  /** アイコンを出さない（格子に詰めて並べるとき） */
  bare?: boolean;
  /** いま選ばれているもの */
  selected?: boolean;
  /** 押したとき（選ぶ）。開くのはダブルクリック */
  onClick?: () => void;
  title?: string;
};

/**
 * **時間の値 1 つの札。** どの種類の値も、これで出せば掴めて・開ける。
 *
 * 掴むと、値の種類の型（`type/day` など）と url（`toki/<表記>`）が荷物に載る。
 * ダブルクリックで、その値の泡が隣に開く。
 */
export const TemporalChip: FC<Props> = ({ value, text, size = "small", bare, selected, onClick, title }) => (
  <ObjectView
    type={TOKI_TYPE_NAME[value.kind]}
    url={tokiUrl(value)}
    label={value.label}
    openingPosition="bubble-side-right"
    onClick={onClick}
  >
    <StyledChip data-size={size} data-kind={value.kind} data-selected={selected ? "" : undefined} title={title ?? value.label}>
      {!bare && <TemporalKindIcon kind={value.kind} />}
      <span className="e-text">{text ?? value.label}</span>
    </StyledChip>
  </ObjectView>
);

const StyledChip = styled.span<ComponentPropsWithoutRef<"span">>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  /* 長い呼び名（区間など）は折り返す。泡の幅からはみ出させない */
  border-radius: 14px;
  border: 1px solid rgba(40, 70, 120, 0.22);
  background: rgba(255, 255, 255, 0.85);
  color: #1f2d3d;
  font-size: 13px;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;

  > svg { flex: none; }

  &[data-size="medium"] { font-size: 15px; padding: 3px 10px; }
  &[data-size="large"] { font-size: 20px; font-weight: 600; padding: 5px 14px; }

  /* 位置（暦の単位・一点・区間）は青、長さは緑、日付なしの時刻は橙、曖昧さは紫 */
  &[data-kind="duration"] { border-color: rgba(30, 120, 80, 0.35); background: rgba(232, 246, 238, 0.9); }
  &[data-kind="time-of-day"],
  &[data-kind="time-of-day-range"] { border-color: rgba(190, 110, 20, 0.35); background: rgba(253, 243, 228, 0.9); }
  &[data-kind="approximate"],
  &[data-kind="uncertain"] { border-color: rgba(120, 70, 170, 0.35); border-style: dashed; background: rgba(243, 236, 250, 0.9); }

  &[data-selected] { outline: 2px solid #1976d2; outline-offset: 1px; }
`;
