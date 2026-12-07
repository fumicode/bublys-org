'use client';

/**
 * limitSpecs — 「数と真偽で言い切れる制約」1つぶんの記述を1枚にまとめたテーブル。
 *
 * 連勤上限・月の最低休日・1日の休み上限・可能勤務帯チェック・希望チェック・★の優先度は、どれも
 * 「制約セットから1つ読んで、1つ書き戻す」だけの制約。個別のコンポーネントも
 * 個別のハンドラも要らないので、**違うのはこの表の1行だけ**にしてある。
 *
 * バーの小さいアイコンも、バブルの大きい図も、ツールチップの文も、
 * 全部この1行から出る（同じものを2度書かない）。制約を1つ増やすときに触るのはここだけ。
 *
 * `key` は**バブルの住所に載る**。ドメインの属性名（maxConsecutiveWorkdays）をそのまま
 * 載せると、属性を改名した日に URL が壊れる。ケバブケースの固定スラッグとして別に持つ。
 */
import type { ReactNode } from "react";
import { ConstraintSet } from "../../domain/index.js";
import { MaxDayOffPerDayIcon } from "./MaxDayOffPerDayIcon.js";
import { MinMonthlyDayOffIcon } from "./MinMonthlyDayOffIcon.js";
import { MaxConsecutiveIcon } from "./MaxConsecutiveIcon.js";
import { AllowedShiftIcon } from "./AllowedShiftIcon.js";
import { WishIcon } from "./WishIcon.js";
import { StarPriorityIcon } from "./StarPriorityIcon.js";

/** バーの3群。稼働日ごと（縦↕）／人ごと（横↔）／全体 */
export type LimitGroup = "per-day" | "per-person" | "whole";

/** 制約1つぶんの記述 */
export type LimitSpec = {
  /** 住所に載る固定スラッグ。ドメインの属性名とは独立 */
  key: string;
  /** アイコン下の短いラベル */
  caption: string;
  /** バーのどの群に置くか */
  group: LimitGroup;
  /** 数で決まるか、入/切で決まるか */
  kind: "number" | "boolean";
  /**
   * 数の前後の言葉（数のときだけ使う）。バブルでは「label N unit」を1文として出す
   * （例: 連勤は最大 [5] 日まで）。入/切のときは label が入/切の説明
   */
  label: string;
  unit?: string;
  /** 制約セットから現在の値を読む */
  read: (set: ConstraintSet) => number | boolean;
  /** 値を適用した新しい制約セットを返す */
  apply: (set: ConstraintSet, value: number | boolean) => ConstraintSet;
  /** この制約をバーに出すかどうか。省略時は常に出す */
  visible?: (set: ConstraintSet) => boolean;
  /** いまの値を1行の日本語にする（ツールチップと図の説明） */
  describe: (value: number | boolean) => string;
  /**
   * その値の図を描く。onCommit を渡すと、図の中の数を押してその場で変えられる
   * （バブルの大きい図だけが渡す。バーの小さいアイコンは読むだけ）。
   */
  render: (
    value: number | boolean,
    size?: number,
    onCommit?: (value: number) => void
  ) => ReactNode;
};

const asNumber = (v: number | boolean): number => (typeof v === "number" ? v : 0);
const asBoolean = (v: number | boolean): boolean => v === true;

/**
 * 並び順がそのままバーの並び順になる。
 * 群の中の順序も、いまの見た目（休み上限 → 休日 → 連勤 → 可能勤務帯 → 希望）をこの順で再現する。
 */
export const LIMIT_SPECS: LimitSpec[] = [
  {
    key: "max-day-off-per-day",
    caption: "休み上限",
    group: "per-day",
    kind: "number",
    label: "1日に休めるのは",
    unit: "人まで",
    read: (set) => set.maxDayOffPerDay,
    apply: (set, v) => set.withMaxDayOffPerDay(asNumber(v)),
    visible: (set) => set.checkMaxDayOffPerDay,
    describe: (v) => `1日に休めるのは${asNumber(v)}人まで`,
    render: (v, size, onCommit) => (
      <MaxDayOffPerDayIcon max={asNumber(v)} size={size} onCommit={onCommit} />
    ),
  },
  {
    key: "min-monthly-day-off",
    caption: "休日",
    group: "per-person",
    kind: "number",
    label: "月に",
    unit: "日以上休む",
    read: (set) => set.minMonthlyDayOff,
    apply: (set, v) => set.withMinMonthlyDayOff(asNumber(v)),
    describe: (v) => `月に${asNumber(v)}日以上休む`,
    render: (v, size, onCommit) => (
      <MinMonthlyDayOffIcon min={asNumber(v)} size={size} onCommit={onCommit} />
    ),
  },
  {
    key: "max-consecutive-workdays",
    caption: "連勤",
    group: "per-person",
    kind: "number",
    label: "連勤は最大",
    unit: "日まで",
    read: (set) => set.maxConsecutiveWorkdays,
    apply: (set, v) => set.withMaxConsecutiveWorkdays(asNumber(v)),
    describe: (v) => `連勤は最大${asNumber(v)}日まで`,
    render: (v, size, onCommit) => (
      <MaxConsecutiveIcon max={asNumber(v)} size={size} onCommit={onCommit} />
    ),
  },
  {
    key: "check-allowed-shift",
    caption: "可能勤務帯",
    group: "per-person",
    kind: "boolean",
    label: "入れない勤務帯には入れない",
    read: (set) => set.checkAllowedShift,
    apply: (set, v) => set.withCheckAllowedShift(asBoolean(v)),
    describe: (v) =>
      asBoolean(v)
        ? "入れない勤務帯には入れない（入れたら違反として出す）"
        : "可能勤務帯は見ない",
    render: (v, size) => <AllowedShiftIcon on={asBoolean(v)} size={size} />,
  },
  {
    key: "check-shift-wish",
    caption: "希望",
    group: "whole",
    kind: "boolean",
    label: "できるだけシフト希望に沿う",
    read: (set) => set.checkShiftWish,
    apply: (set, v) => set.withCheckShiftWish(asBoolean(v)),
    describe: (v) =>
      asBoolean(v)
        ? "できるだけシフト希望に沿う（沿わない日は違反として出す）"
        : "シフト希望は見ない",
    render: (v, size) => <WishIcon on={asBoolean(v)} size={size} />,
  },
  {
    key: "use-report-priority",
    caption: "★優先",
    group: "whole",
    kind: "boolean",
    // 制約セットはグローバルのテンプレートとしても使い、期を持たない。だから「前月」「前の期」の
    // どちらにも寄せず、どちらにも通じる言い方にする（期の言葉は期の種類が決める）
    label: "引き継いだ★で休みを優先する",
    read: (set) => set.useStarPriority,
    apply: (set, v) => set.withUseStarPriority(asBoolean(v)),
    describe: (v) =>
      asBoolean(v)
        ? "前の確定版から引き継いだ★が高い人ほど、自動シフトで休みを優先して取れる"
        : "前の確定版から引き継いだ★は休みの優先度に使わない",
    render: (v, size) => <StarPriorityIcon on={asBoolean(v)} size={size} />,
  },
];

/** 住所のスラッグから1件引く */
export const limitSpecOf = (key: string): LimitSpec | undefined =>
  LIMIT_SPECS.find((spec) => spec.key === key);

/** その群に属する制約（バーの振り分け用）。constraintSet を渡すと visible で絞る */
export const limitSpecsIn = (group: LimitGroup, constraintSet?: ConstraintSet): LimitSpec[] =>
  LIMIT_SPECS.filter((spec) =>
    spec.group === group && (!constraintSet || !spec.visible || spec.visible(constraintSet))
  );
