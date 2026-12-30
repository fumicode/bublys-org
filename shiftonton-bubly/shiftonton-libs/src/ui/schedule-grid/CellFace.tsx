import { FC, HTMLAttributes, ReactNode, useContext } from "react";
import {
  urlProps,
  BubblesContext,
  CurrentBubbleContext,
} from "@bublys-org/bubbles-ui";
import {
  slotOfCell,
  type AttendanceSlot,
  type AttendanceKind,
  type ConstraintViolation,
  type ShiftCell,
} from "../../domain/index.js";
import { SHIFT_BG, SHIFT_FG } from "./constants.js";
import { DAY_OFF_BG } from "./cellSymbols.js";
import { wishText, type WishEntry } from "./wishSummary.js";
import { DAY_OFF_WISH, dayOffWishKey, workWishKey } from "../shiftWishOptions.js";
import { ViolationMarks } from "./ViolationMarks.js";
import type { ViolationMark } from "./violationMarkPlacement.js";
import { RunMarks } from "./RunMarks.js";
import type { RunMark } from "./runMarkPlacement.js";
import { DayOffStyleMarks } from "./DayOffStyleMarks.js";
import type { DayOffStyleMark } from "./dayOffStyleMarkPlacement.js";

export type CellFaceProps = {
  /** セルの中身（勤務・休日・休暇。併せ持てる。どちらも無ければ未定） */
  slot: AttendanceSlot;
  /** 出勤のとき解決済みの勤務帯（未解決/休み/未定なら undefined） */
  shift?: AttendanceKind;
  /** 未割当セルに薄く出す希望ヒント */
  wishEntries: WishEntry[];
  /**
   * このセルを末尾とする違反の印（連勤の赤帯・1セルの違反の角・勤務間インターバルの境目の印）。
   * 末尾のセルに置いて左へ伸ばす（置き場所の決め方は violationMarkPlacement.ts）。
   */
  violationMarks?: readonly ViolationMark[];
  /** このセルを末尾とする連勤・連休の細い線（選択中のスタッフの行だけ。runMarkPlacement.ts）。 */
  runMarks?: readonly RunMark[];
  /** このセルを末尾とする休みの形制約の橙点線（選択中のスタッフの行だけ。dayOffStyleMarkPlacement.ts）。 */
  dayOffStyleMarks?: readonly DayOffStyleMark[];
  /** 希望の食い違い。希望の円をオレンジにして表す（旧: 右上の ⊿） */
  wishViolation?: ConstraintViolation;
  /**
   * まだ決まっていないセルに入れられる値（候補集合）の説明文。ホバーで内容が見えるよう
   * title に添える。確定済みセル・候補集合が無いときは undefined。
   */
  candidateHint?: string;
  /** 休みのセルの役目の説明（「休み：外すと6連勤になります（分散型）」）。title に出す */
  dayOffReason?: string;
  /** 休みの理由（勤怠区分の id）→ セルに出す短い文字。渡さなければ理由をそのまま出す */
  dayOffLabelOf?: (reason: string | undefined) => string | undefined;
  /**
   * 候補が1つに絞られた＝制約から一意に決まる値（確定提案）。渡すと、確定済みセルと
   * 同じ形を薄く描いて「承認すればこうなる」を示す。承認前なので勤務表には入っていない。
   */
  forcedCandidate?: ShiftCell;
  /** forcedCandidate が出勤のとき解決済みの勤務帯（色と開始時刻を確定済みセルと揃える） */
  forcedShift?: AttendanceKind;
  /**
   * 詰み（候補が1つも無い＝何を入れても制約に反する）セルか。
   * 違反マーカー（赤帯・⊿）は「今ある割当が違反している」印だが、これは「この先どうやっても
   * 埋められない」印なので、セルの地の描き方そのものを変えて言い分ける。
   */
  dead?: boolean;
  /** キーボード操作でフォーカス中のセルか */
  selected?: boolean;
  /** 入力中バッファ（このセルで打ち込み中の文字列）。null なら非表示 */
  inputBuffer?: string | null;
  /** 範囲選択に入っているか（2セル以上選んでいるとき。薄い青を重ねる） */
  inRange?: boolean;
  /** カット中の元のセルか（点線で囲む。#166） */
  cutSource?: boolean;
  /**
   * 違反バブルの URL を作る。違反の印（ViolationMarks）と、希望が叶わなかった円の
   * ダブルクリックで違反バブルを開く。
   */
  violationUrl?: (violation: ConstraintViolation) => string;
  /** 追加クラス（選択モード時の is-focused / is-dimmed、ドロップダウンの縮小表示など）。 */
  cellClassName?: string;
  /** セルの中に足す飾り（勤務表のセルのコメントの印など。選択肢には出さない） */
  accessory?: ReactNode;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "style" | "title" | "slot">;


/**
 * セルの見た目（値・提案・希望・違反の印・詰み）。勤務表のセルと、勤務割当のドロップダウンの
 * 選択肢が共有する（ルール：セルの見た目は1つの部品で描く。スタイルは cellFaceStyles）。
 * 押す・ドラッグ・ダブルクリックなどの操作は持たない。使う側が div の属性として渡す。
 *
 * 出勤＝開始時刻の「時」だけ（勤務帯は背景色で区別）、休み＝「休」、未定＝希望 or「·」。
 * 勤務と休みを併せ持つなら、上の段に勤務・下の段に休みを、それぞれ同じ記号のまま並べる。
 *
 * シフト希望は、実際の割当と同じ1文字（休 / 7 …）を「文字色と同じ色の円」で囲んで出す。
 *   - まだ何も入っていないセル … 希望の候補すべてを円で横に並べる（中央・通常サイズ）
 *   - 中央に主役が居るセル       … 円は1つだけに絞り、小さくなって左上の角へ退避
 *     （実際の値・唯一の提案の破線・詰みの ×）。角から少しはみ出す。残すのは「その値に
 *     対応する希望」＝叶った（提案なら承認すれば叶う）シフトの円
 *   - 希望と違う勤務帯になった   … 円をオレンジにする（＝旧・右上の ⊿ の代わり。
 *                                   ダブルクリックで違反バブルを開けるのも円が引き継ぐ）
 * 範囲違反（連勤など）・1セルで完結する違反（可能勤務帯の外など）・勤務間インターバル違反は、
 * 違反1件に印1つ。違反が覆う範囲の末尾のセルに置き、そこから左へ伸ばす（ViolationMarks）。
 */
export const CellFace: FC<CellFaceProps> = ({
  slot,
  shift,
  wishEntries,
  violationMarks = [],
  runMarks = [],
  dayOffStyleMarks = [],
  wishViolation,
  candidateHint,
  dayOffReason,
  dayOffLabelOf,
  forcedCandidate,
  forcedShift,
  dead = false,
  selected = false,
  inputBuffer = null,
  inRange = false,
  cutSource = false,
  violationUrl,
  cellClassName,
  accessory,
  ...divProps
}) => {
  // 希望の円から違反バブルを開くため（ObjectView で包むと円が remount してアニメが消えるので、
  // 円自身にダブルクリックを持たせる。data-url は urlProps で付けて link bubble の起点にする）
  const { openBubble } = useContext(BubblesContext);
  const currentBubbleId = useContext(CurrentBubbleContext);

  let className = "e-cell";
  if (cellClassName) className += ` ${cellClassName}`;
  if (inRange) className += " is-in-range";
  if (cutSource) className += " is-cut-source";
  let style: React.CSSProperties | undefined;
  let content: React.ReactNode;
  let title: string | undefined;

  const workId = slot.workDayRole?.kindId;
  const leaves = slot.dayOffsOrLeaves.map((v) => ({
    kindId: v.kindId,
    label: v.isGeneric ? "休" : (dayOffLabelOf?.(v.kindId) ?? v.kindId),
  }));

  if (!slot.isUndecided) {
    className += workId !== undefined ? " e-work" : " e-off";
    const work = workId !== undefined && (
      <span className="e-shift-hour">{shift ? (shift.shortName ?? shift.startHour) : workId}</span>
    );
    const workBg = workId !== undefined ? (SHIFT_BG[workId] ?? "#eee") : DAY_OFF_BG;
    if (workId !== undefined) style = { background: workBg, color: SHIFT_FG[workId] ?? "#333" };

    const lineCount = (work ? 1 : 0) + leaves.length;
    if (lineCount === 1) {
      content = work || leaves[0].label;
    } else {
      // 2つ以上入っている: 段に分ける。地の色は段の境目で切り替える
      className += " is-stacked";
      const edge = `${100 / lineCount}%`;
      style = { ...style, background: `linear-gradient(${workBg} ${edge}, ${DAY_OFF_BG} ${edge})` };
      content = (
        <>
          {work && <span className="e-line">{work}</span>}
          {leaves.map((leave) => (
            <span key={leave.kindId} className="e-line is-leave">
              {leave.label}
            </span>
          ))}
        </>
      );
    }

    if (shift) {
      title = [`${shift.name}（${shift.startTimeLabel}）`, ...leaves.map((l) => l.label)].join("＋");
    } else if (dayOffReason) title = dayOffReason;
  } else if (dead) {
    // 詰み: 何を入れてもどれかの制約に反する。承認できる手が無いので値は描かず、
    // 「ここは埋まらない」ことだけを示す（理由は candidateHint が title に添える）。
    className += " e-undecided e-dead";
    content = <span className="e-dead-mark">×</span>;
  } else if (forcedCandidate) {
    // 未割当だが制約から一意に決まる: 確定済みと同じ形（勤務帯色＋開始時刻の「時」/「休」）を
    // 薄く破線で描く。承認すればこうなる、が一目で分かり、確定済みとは見間違えない。
    // 希望ヒントより強い情報なのでこちらを優先し、希望は title に残す。
    className += " e-undecided e-forced";
    const forcedLabel =
      forcedCandidate.kind === "work"
        ? (forcedShift?.shortName ?? forcedShift?.startHour ?? forcedCandidate.shiftId)
        : forcedCandidate.kind === "day-off"
          ? (dayOffLabelOf?.(forcedCandidate.reason) ?? forcedCandidate.reason ?? "休")
          : "休";
    const forcedStyle =
      forcedCandidate.kind === "work"
        ? {
            background: SHIFT_BG[forcedCandidate.shiftId] ?? "#eee",
            color: SHIFT_FG[forcedCandidate.shiftId] ?? "#333",
          }
        : undefined;
    content = (
      <span className="e-forced-value" style={forcedStyle}>
        {forcedLabel}
      </span>
    );
  } else {
    // 未割当: 希望があれば円で表示（下で描く）。無ければ "·"
    className += " e-undecided";
    content = wishEntries.length > 0 ? null : "·";
    if (wishEntries.length > 0) className += " has-wish-hint";
  }

  // 確定提案を出したセルでは希望の円が角に1つへ絞られるので、希望の全体は title 側に残す。
  if (forcedCandidate && wishEntries.length > 0) {
    title = `希望: ${wishEntries.map(wishText).join(" ")}`;
  }
  if (candidateHint) title = title ? `${title}\n${candidateHint}` : candidateHint;

  if (selected) className += " is-selected";

  // ルール: セルの中央は主役（実際の値・唯一の提案の破線・詰みの ×）が使う。主役が居れば
  // 希望の円は小さくして左上へ退避する（#153。以前は値だけを見ていたので、提案の破線と
  // 希望の円が中央で重なっていた）。
  const hasValue = !slot.isUndecided;
  const centerTaken = hasValue || !!forcedCandidate || dead;
  // 希望と違う勤務帯になったか。判定は宣言的な制約（希望違反）から導く（表示側で再実装しない）。
  const wishMismatch = !!wishViolation;

  // 左上に残す円は1つだけ。「中央の値に対応する希望」＝叶った（提案なら、承認すれば叶う）
  // シフトの円を残す。決まった後に希望の候補を全部並べても読めないし、どれが叶ったのか分からないため。
  // 叶っていないとき（希望違反）は、破った × 希望 → 叶わなかった ○ 希望 の順に代表を1つ選び、
  // 警告色（is-mismatch）の円として残す＝違反バブルへの導線も1つに集まる。
  // 勤務と休みを併せ持つときは、どちらかに対応する希望（種別なしの「休み」は丸1日の休みだけ）。
  const centerSlot = hasValue
    ? slot
    : dead || !forcedCandidate
      ? undefined
      : slotOfCell(forcedCandidate);
  const assignedWishKeys = centerSlot
    ? [
        ...centerSlot.dayOffOrLeaveKindIds().map(dayOffWishKey),
        ...(centerSlot.workDayRole ? [workWishKey(centerSlot.workDayRole.kindId)] : []),
        ...(centerSlot.isOffAllDay ? [DAY_OFF_WISH] : []),
      ]
    : [];
  const cornerWishEntry =
    assignedWishKeys
      .map((key) => wishEntries.find((e) => e.key === key))
      .find((e) => e !== undefined) ??
    wishEntries.find((e) => e.pref === "want") ??
    wishEntries[0];
  const shownWishEntries: WishEntry[] =
    centerTaken && cornerWishEntry ? [cornerWishEntry] : wishEntries;

  // 希望が叶わなかったとき、円から違反バブルを開くための URL（旧・右上の ⊿ の役割）。
  const wishViolationUrl =
    wishMismatch && wishViolation && violationUrl
      ? violationUrl(wishViolation)
      : undefined;

  // 希望の円（1文字＋文字色と同じ線色）。
  //
  // 重要: 円は「常に同じ素の <span>」として描く。叶わないときだけ ObjectView で包むと、
  // .is-corner が付くのと同時に DOM ノードが作り直され（remount）、最初から角の位置で
  // マウントされてしまい左上へ移動する transition が走らない。そのため違反バブルへの導線は
  // ラッパではなく、この span 自身の data-url + ダブルクリック（openBubble）で持たせる。
  const wishMarks = wishEntries.length > 0 && (
    <span className={`e-wish-marks${centerTaken ? " is-corner" : ""}`}>
      {shownWishEntries.map((e, i) => {
        // 見た目（背景・線幅・不透明度）は状態ごとに CSS 側で決める。ここは色と位置だけ渡す。
        const style = {
          // 希望の色（勤務帯色 / 休みはグレー）。文字色・線色に使う
          ["--wish-color" as string]: e.color,
          // 複数希望を横に並べるための位置（CSS 側で calc に使う）
          ["--i" as string]: i,
          ["--n" as string]: shownWishEntries.length,
        } as React.CSSProperties;
        return (
          <span
            key={e.key}
            className={`e-wish-badge${e.pref === "avoid" ? " is-avoid" : ""}${
              wishMismatch ? " is-mismatch" : ""
            }`}
            style={style}
            title={
              wishMismatch && wishViolation
                ? `${wishViolation.message}（ダブルクリックで詳細）`
                : `希望: ${wishText(e)}`
            }
            {...(wishViolationUrl ? urlProps(wishViolationUrl) : {})}
            // セルの単クリック=選択 / ダブルクリック=候補 とぶつからないよう伝播を止める
            onClick={wishViolationUrl ? (ev) => ev.stopPropagation() : undefined}
            onDoubleClick={
              wishViolationUrl
                ? (ev) => {
                    ev.stopPropagation();
                    openBubble(wishViolationUrl, currentBubbleId, "origin-side");
                  }
                : undefined
            }
          >
            {/* 円と文字は別要素。値が入ると円は角へ、文字は見える側へと独立に動く */}
            <span className="e-wish-char">{e.char}</span>
          </span>
        );
      })}
    </span>
  );

  return (
    <div
      className={className}
      style={style}
      title={title}
      {...divProps}
    >
      {content}
      {wishMarks}
      {inputBuffer !== null && <span className="e-input">{inputBuffer}</span>}
      <RunMarks marks={runMarks} />
      <DayOffStyleMarks marks={dayOffStyleMarks} />
      <ViolationMarks marks={violationMarks} violationUrl={violationUrl} />
      {accessory}
    </div>
  );
};
