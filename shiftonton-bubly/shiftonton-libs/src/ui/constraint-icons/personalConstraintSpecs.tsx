'use client';

/**
 * personalConstraintSpecs — 「人ごとに値を上書きできる制約」1つぶんの記述。
 *
 * limitSpecs が「数と真偽で言い切れる制約」の唯一の出所であるように、
 * こちらは「スタッフ全体の既定値＋個人別オーバーライド」を持つ制約の唯一の出所。
 *
 * バーの小さいアイコンも、バブルの中の全体／個人別UIも、ツールチップの文も、
 * 全部この1行から出る。制約を1つ増やすときに触るのはここだけ。
 *
 * `key` は住所に載る固定スラッグ（limitSpecs と同じ規約）。
 */
import type { ReactNode } from "react";
import { ConstraintSet, DayOffStyle } from "../../domain/index.js";
import { DayOffPlacementIcon } from "./DayOffPlacementIcon.js";
import type { LimitGroup } from "./limitSpecs.js";

/** 選択肢の1つ */
export type PersonalConstraintChoice = {
  value: string;
  label: string;
};

/** 人ごとに値を上書きできる制約1つぶんの記述 */
export type PersonalConstraintSpec = {
  key: string;
  caption: string;
  group: LimitGroup;
  label: string;
  /** 制約セットの config キー。指定すると、そのキーが制約セットに無い形態では非表示 */
  configKey?: string;

  /** 入/切を読む */
  readEnabled: (set: ConstraintSet) => boolean;
  /** 入/切を書く */
  applyEnabled: (set: ConstraintSet, v: boolean) => ConstraintSet;

  /** スタッフ全体の既定値を読む（選択肢キー） */
  readDefault: (set: ConstraintSet) => string;
  /** スタッフ全体の既定値を書く */
  applyDefault: (set: ConstraintSet, choiceKey: string) => ConstraintSet;

  /** 個人オーバーライドを読む（undefined＝既定のまま） */
  readOverride: (set: ConstraintSet, staffId: string) => string | undefined;
  /** 個人オーバーライドを書く（undefined＝既定に戻す） */
  applyOverride: (
    set: ConstraintSet,
    staffId: string,
    choiceKey: string | undefined
  ) => ConstraintSet;

  /** 選べる値 */
  choices: PersonalConstraintChoice[];

  /** いまの状態を1行の日本語にする（ツールチップ） */
  describe: (enabled: boolean, defaultKey: string) => string;

  /** バーに出すアイコン */
  renderBarIcon: (enabled: boolean, defaultKey: string, size?: number) => ReactNode;
};

export const PERSONAL_CONSTRAINT_SPECS: PersonalConstraintSpec[] = [
  {
    key: "day-off-placement",
    caption: "休みの形",
    group: "per-person",
    label: "休みの配置が形に合っているかを見る",
    configKey: "dayOffPlacement",

    readEnabled: (set) => set.checkDayOffPlacement,
    applyEnabled: (set, v) => set.withCheckDayOffPlacement(v),

    readDefault: (set) =>
      set.defaultDayOffStyle.isClustered ? "clustered" : "spread",
    applyDefault: (set, key) =>
      set.withDefaultDayOffStyle(
        key === "clustered" ? DayOffStyle.clustered() : DayOffStyle.spread()
      ),

    readOverride: (set, staffId) => {
      const o = set.dayOffStyleOverrideOf(staffId);
      return o ? (o.isClustered ? "clustered" : "spread") : undefined;
    },
    applyOverride: (set, staffId, key) =>
      set.withDayOffStyleOverride(
        staffId,
        key === undefined
          ? undefined
          : key === "clustered"
            ? DayOffStyle.clustered()
            : DayOffStyle.spread()
      ),

    choices: [
      { value: "spread", label: "分散型" },
      { value: "clustered", label: "連休型" },
    ],

    describe: (enabled, defaultKey) =>
      enabled
        ? `休みの配置が形（既定: ${defaultKey === "clustered" ? "連休型" : "分散型"}）に合っていなければ違反`
        : "休みの配置は見ない",

    renderBarIcon: (enabled, defaultKey, size) => (
      <DayOffPlacementIcon on={enabled} style={defaultKey === "clustered" ? "clustered" : "spread"} size={size} />
    ),
  },
];

/** 住所のスラッグから1件引く */
export const personalConstraintSpecOf = (key: string): PersonalConstraintSpec | undefined =>
  PERSONAL_CONSTRAINT_SPECS.find((spec) => spec.key === key);

/** その群に属する個人制約（バーの振り分け用） */
export const personalConstraintSpecsIn = (group: LimitGroup): PersonalConstraintSpec[] =>
  PERSONAL_CONSTRAINT_SPECS.filter((spec) => spec.group === group);
