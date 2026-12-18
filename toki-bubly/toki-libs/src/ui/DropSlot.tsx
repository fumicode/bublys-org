import { ComponentPropsWithoutRef, FC, ReactNode, useMemo, useState } from "react";
import styled from "styled-components";
import { getDragType, hasDragPayload, parseDragPayload } from "@bublys-org/bubbles-ui";
import type { TemporalKind, TemporalObject } from "@bublys-org/toki-model";
import { TOKI_TYPE_NAME, temporalFromUrl } from "../domain/tokiUrl.js";

type Props = {
  /** 受け取る値の種類。掴まれている荷物の型で、落とす前に見分ける */
  accept: readonly TemporalKind[];
  onDropValue: (value: TemporalObject) => void;
  /** 何を落とす所か（空のときに出す） */
  hint: string;
  children?: ReactNode;
};

/**
 * **時間の値を落とせる所。**
 *
 * 受け取れる荷物が上に来たときだけ色が変わる ── 掴んだものがここに入るかどうかが、
 * 落とす前に分かる。中身の解釈は url（`toki/<表記>`）から値を戻すだけ。
 */
export const DropSlot: FC<Props> = ({ accept, onDropValue, hint, children }) => {
  const [over, setOver] = useState(false);
  const acceptTypes = useMemo(() => accept.map((kind) => getDragType(TOKI_TYPE_NAME[kind])), [accept]);

  return (
    <StyledSlot
      data-over={over ? "" : undefined}
      onDragOver={(e) => {
        // dragover では中身が読めないので、型だけを見る
        if (!hasDragPayload(e, { acceptTypes })) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const payload = parseDragPayload(e, { acceptTypes });
        const value = payload ? temporalFromUrl(payload.url) : undefined;
        if (!value) return;
        e.preventDefault();
        e.stopPropagation();
        onDropValue(value);
      }}
    >
      {children ?? <span className="e-hint">{hint}</span>}
      {children && <span className="e-hint is-sub">{hint}</span>}
    </StyledSlot>
  );
};

const StyledSlot = styled.div<ComponentPropsWithoutRef<"div">>`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 30px;
  padding: 4px 8px;
  border: 1px dashed rgba(40, 70, 120, 0.35);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.35);

  &[data-over] {
    border-style: solid;
    border-color: #1976d2;
    background: rgba(25, 118, 210, 0.12);
  }

  .e-hint { font-size: 12px; color: #5a6b7d; }
  .e-hint.is-sub { opacity: 0.75; }
`;
