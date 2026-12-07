import type { ConstraintViolation, WorkingDay } from "../../domain/index.js";
import { isShiftIntervalConstraintType, isShiftPairingConstraintType } from "../../domain/index.js";
import { SHIFT_WISH_MISMATCH } from "../shiftWishOptions.js";

/**
 * violationMarkPlacement — スタッフ行の違反の印を「どのセルに、何列ぶん」置くかを決める
 *
 * ルール: **違反1件に印は1つ。印は違反が覆う範囲の末尾のセルに置き、そこから左へ伸ばす。**
 *
 * 印はセルの中の絶対配置要素なので、行や列の番号を数えずにセルの位置へ自然に追従する。
 * 末尾に置くのは重なり順のため：セル（選択中は z-index:1 の重なりを作る）は DOM の後ろほど
 * 上に描かれるので、先頭に置くと後続の選択中のセルが帯を途中で隠してしまう。末尾から左へ
 * 伸ばせば、帯がかかるセルはすべて DOM で前にあり、帯の下に入る。
 *
 *   range    = 連勤など複数日の違反。末尾のセルから span 列ぶん左へ1本の帯を伸ばす
 *   corner   = 1セルで完結する違反（可能勤務帯の外に入れた、など）。そのセルの右上の角に置く。
 *              帯（下端）とは場所が違うので、連勤の範囲の中にあっても両方見える
 *   interval = 勤務間インターバル違反。違反しているのは2日の「間隔」なので、後の日のセルの
 *              左端＝境目に印を置く
 *
 * 希望の食い違いは希望の円そのものが印なので、ここでは扱わない（円が受け持つ）。
 * 以前は「1日の違反＝希望の食い違い」と決め打ちしていたので、希望以外の1日の違反は
 * 希望の円が無いセルでは何も描かれなかった（#216）。
 * 描画から切り離した純粋関数にしてあるので、DOM を用意せずに置き場所を固定できる。
 */
export type ViolationMarkKind = "range" | "corner" | "interval" | "pairing";

export type ViolationMark = {
  kind: ViolationMarkKind;
  violation: ConstraintViolation;
  /** 印を置くセルの日（表示中で、違反が覆う最後の日）。 */
  anchorDay: WorkingDay;
  /** 印が覆う列の数（置くセル自身を含む）。corner・interval では使わない。 */
  span: number;
  /**
   * 勤務間インターバルの印を置く境目。勤務表では常に後の日のセルの左端（"left"）。
   * 1セルだけを描くとき（cellFaceMarksOf）に、そのセルが前の日なら右端（"right"）になる。
   */
  edge?: "left" | "right";
};

/** 違反の種類から印の形を決める（勤務表・1セルの描画で共通） */
const markKindOf = (violation: ConstraintViolation): ViolationMarkKind =>
  isShiftIntervalConstraintType(violation.constraintType)
    ? "interval"
    : isShiftPairingConstraintType(violation.constraintType)
      ? "pairing"
      : violation.days.length > 1
        ? "range"
        : "corner";

/** 表示中の日（列）の並びの中で、違反が覆う日の最初と最後の位置。1日も表示されていなければ undefined。 */
const visibleSpan = (
  violation: ConstraintViolation,
  days: readonly WorkingDay[]
): { first: number; last: number } | undefined => {
  let first = -1;
  let last = -1;
  days.forEach((day, i) => {
    if (!violation.coversDay(day)) return;
    if (first < 0) first = i;
    last = i;
  });
  return first < 0 ? undefined : { first, last };
};

/**
 * そのスタッフの違反のうち、セルに重ねて描くものの置き場所を返す。
 * 表示中の日にかからない違反は描かない。勤務間インターバルは境目の後ろ側の日が
 * 見えていなければ描かない（境目が表の外にあるので）。
 */
export function violationMarksOf(
  violations: readonly ConstraintViolation[],
  staffId: string,
  days: readonly WorkingDay[]
): ViolationMark[] {
  const marks: ViolationMark[] = [];
  for (const violation of violations) {
    if (violation.staffId !== staffId) continue;
    // 希望の食い違いは希望の円が受け持つ（セルの中）
    if (violation.constraintType === SHIFT_WISH_MISMATCH) continue;
    const kind = markKindOf(violation);
    const span = visibleSpan(violation, days);
    if (!span) continue;
    const anchorDay = days[span.last];
    if (kind === "interval") {
      const lastDay = violation.days[violation.days.length - 1];
      if (!lastDay || !anchorDay.equals(lastDay) || span.first === span.last) continue;
    }
    // ペアリングは翌日のセル（to 側）に左向きの矢印を出す。
    // 「前日のペアリング要求に反している」ことを、翌日のセルから示す。
    if (kind === "pairing") {
      marks.push({
        kind,
        violation,
        anchorDay: days[span.last],
        span: 1,
        edge: "left",
      });
      continue;
    }
    marks.push({
      kind,
      violation,
      anchorDay,
      span: span.last - span.first + 1,
    });
  }
  return marks;
}

/**
 * 1セルだけを描くとき（勤務割当のドロップダウンの選択肢）の印。そのセルにかかる違反を、勤務表と
 * 同じ形の印にする（希望の食い違いは希望の円が受け持つので除く）。
 * 帯は1列ぶん。勤務間インターバルは、そのセルが後の日なら左の境目（勤務表と同じ）、前の日なら右の境目。
 */
export function cellFaceMarksOf(
  violations: readonly ConstraintViolation[],
  staffId: string,
  day: WorkingDay
): ViolationMark[] {
  const marks: ViolationMark[] = [];
  for (const violation of violations) {
    if (!violation.coversCell(staffId, day)) continue;
    if (violation.constraintType === SHIFT_WISH_MISMATCH) continue;
    const kind = markKindOf(violation);
    const lastDay = violation.days[violation.days.length - 1];
    // interval: 後の日の左端に印。pairing: 前の日の右端に矢印（次の日への要求）
    const edge =
      kind === "interval"
        ? lastDay?.equals(day) ? "left" : "right"
        : kind === "pairing"
          ? lastDay?.equals(day) ? "left" : "right"
          : undefined;
    marks.push({
      kind,
      violation,
      anchorDay: day,
      span: 1,
      ...(edge ? { edge } : {}),
    });
  }
  return marks;
}
