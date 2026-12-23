import { FC } from "react";
import { addressOnlyUrlProps, CommentMark } from "@bublys-org/bubbles-ui";
import { CellFace, type CellFaceProps } from "./CellFace.js";

type ScheduleDataCellProps = Omit<
  CellFaceProps,
  "onMouseDown" | "onMouseEnter" | "onDoubleClick" | "accessory"
> & {
  /** セルを一意に指すキー（"staffId:dayKey"）。候補ドロップダウンのアンカー特定に使う */
  cellKey: string;
  /**
   * このセルが名乗る URL。名乗るだけで何も開かない（押しても勤務表のフォーカスは奪わない）。
   * 名乗っていれば、右クリックでコメントを付けられ、付いていれば角に印が出る（OS の機能）。
   */
  url?: string;
  /** 押した（左ボタン）。選択するのは受け取り側（修飾キーで範囲・飛び地） */
  onPress: (e: React.MouseEvent<HTMLDivElement>) => void;
  /** 押したまま入ってきた（ドラッグで範囲を広げる） */
  onDragEnter?: () => void;
  /** ダブルクリックで候補ドロップダウンを開く（マウス操作用） */
  onOpenEditor: () => void;
};

/**
 * 勤務表の 1 セル（スタッフ×日）。見た目は CellFace に任せ、ここは操作だけを足す。
 * 押して選択（Shift で範囲・Ctrl/Cmd で飛び地・ドラッグで範囲）、ダブルクリックで候補ドロップダウン
 * （キーボード操作と共通）。
 */
export const ScheduleDataCell: FC<ScheduleDataCellProps> = ({
  cellKey,
  url,
  onPress,
  onDragEnter,
  onOpenEditor,
  ...faceProps
}) => (
  <CellFace
    {...faceProps}
    {...(url ? addressOnlyUrlProps(url) : {})}
    role="button"
    data-cell-key={cellKey}
    onMouseDown={(e) => {
      if (e.button === 0) onPress(e);
    }}
    onMouseEnter={(e) => {
      // 押したまま入ってきた＝ドラッグで範囲を広げる
      if (e.buttons & 1) onDragEnter?.();
    }}
    onDoubleClick={onOpenEditor}
    // 角は左上＝希望の円、右上＝違反の角、下端＝帯で埋まっているので、印は左下の内側に置く
    accessory={<CommentMark url={url} className="e-cell-comment-mark" />}
  />
);
