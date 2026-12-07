import type {
  CellValuePreview,
  ConstraintViolation,
  ShiftCell,
  WorkShift,
  WorkingDay,
} from "../../domain/index.js";
import { SHIFT_WISH_MISMATCH } from "../shiftWishOptions.js";
import type { ShiftOptionFace } from "./ShiftSuggestionDropdown.js";
import { cellFaceMarksOf } from "./violationMarkPlacement.js";
import type { WishEntry } from "./wishSummary.js";

/**
 * 選択肢（セルの値）を引くキー。**値が違えばキーも違う**（休みは区分＝reason まで含める）。
 * 休みを kind だけで引くと、週休・年休・研修…が全部同じキーになり、最後の1つのプレビュー
 * （希望と違う、など）が休みの選択肢すべてに出る。
 */
export const optionKeyOf = (cell: ShiftCell): string =>
  cell.kind === "work"
    ? `work:${cell.shiftId}`
    : cell.kind === "day-off"
      ? `day-off:${cell.reason ?? ""}`
      : cell.kind;

/**
 * その値を入れると制約に引っかかるか。選択肢に違反の要約が出る条件と同じ
 * （このセルにかかる違反がある、または、セルに印の出ない日単位の違反が新しく出る）。
 */
export const previewViolates = (
  preview: CellValuePreview | undefined,
  staffId: string,
  day: WorkingDay
): boolean =>
  !!preview &&
  (preview.after.some((v) => v.coversCell(staffId, day)) ||
    preview.introduced.some((v) => !v.coversCell(staffId, day)));

/**
 * ルール: **リストでは、制約に引っかからない選択肢を上に並べる。**
 * 引っかかる選択肢は消さずに下へ回すだけ（入れたら違反として出る、は変えない。#216）。
 * それぞれの中の並び（在席→不在）は元のまま。「未定に戻す」は違反と関係なく末尾に置く。
 */
export function clearOptionsFirst<T>(
  options: readonly T[],
  violates: (option: T) => boolean,
  isClear: (option: T) => boolean
): T[] {
  const rest = options.filter((o) => !isClear(o));
  return [
    ...rest.filter((o) => !violates(o)),
    ...rest.filter((o) => violates(o)),
    ...options.filter(isClear),
  ];
}

const sameCell = (a: ShiftCell, b: ShiftCell): boolean => optionKeyOf(a) === optionKeyOf(b);

type OptionFaceContext = {
  staffId: string;
  day: WorkingDay;
  shiftMap: Map<string, WorkShift>;
  wishEntries: WishEntry[];
  /** そのセルの唯一の提案（候補集合が1つに絞られた値）。無ければ undefined */
  forced?: ShiftCell;
};

/**
 * 選択肢1つの「入れたときのセルの姿」を組み立てる。
 *
 *   - 印・希望の円 … 入れたあとの盤面で**このセルにかかる違反**（勤務表のセルに出るものと同じ）
 *   - 違反         … このセルにかかる違反＋新しく出る違反のうちセルに印の出ないもの
 *                   （必要人数・責任者のような日単位の違反。勤務表では列の警告として出る）。
 *                   選択肢には短い要約（labels＝違反の summary）を出し、文（messages）はホバーに任せる
 *   - 破線（提案） … 候補集合がこの値1つに絞られたときだけ
 *
 * preview が無ければ（制約を渡されていない）違反は描かない。
 */
export function optionFaceOf(
  cell: ShiftCell,
  preview: CellValuePreview | undefined,
  ctx: OptionFaceContext
): ShiftOptionFace {
  const onCell = (preview?.after ?? []).filter((v) => v.coversCell(ctx.staffId, ctx.day));
  const offCell = (preview?.introduced ?? []).filter(
    (v) => !v.coversCell(ctx.staffId, ctx.day)
  );
  const seen = new Set<string>();
  const messages: string[] = [];
  const labels: string[] = [];
  for (const v of [...onCell, ...offCell] as ConstraintViolation[]) {
    if (seen.has(v.key)) continue;
    seen.add(v.key);
    messages.push(v.message);
    const label = v.summary;
    if (!labels.includes(label)) labels.push(label);
  }
  return {
    cell,
    shift: cell.kind === "work" ? ctx.shiftMap.get(cell.shiftId) : undefined,
    wishEntries: ctx.wishEntries,
    marks: cellFaceMarksOf(onCell, ctx.staffId, ctx.day),
    wishViolation: onCell.find((v) => v.constraintType === SHIFT_WISH_MISMATCH),
    labels,
    messages,
    proposed: !!ctx.forced && sameCell(ctx.forced, cell),
  };
}
