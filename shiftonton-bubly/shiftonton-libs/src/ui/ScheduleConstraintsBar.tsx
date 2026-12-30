'use client';

/**
 * ScheduleConstraintsBar — 勤務表に効く制約を「動的アイコン」で並べるバー。
 *
 * 制約を向きで3グループに分けて表示する:
 *   - 稼働日ごと（縦↕）: 責任者ルール（早責/予責/夜責）＋ 休み上限（1日 N 人まで）
 *   - 人ごと（横↔）    : 休日（月 N 日以上）＋ 連勤（N 連勤まで）＋ 勤務間インターバル（遅番明け）
 *   - 全体             : 希望（できるだけ希望に沿う）
 *
 * 責任者アイコンは、スタッフ名右の責任者の記号（ProfileMarks）と同じく、単クリックで
 * その関係者を選択してフォーカス/解決モードに入る（onSelectRule）。ダブルクリックでは
 * ObjectView 経由で schedule-leader-rule バブルを開く（既存動作を維持）。
 */
import { FC, Fragment, ReactNode } from "react";
import styled from "styled-components";
import { ObjectView } from "@bublys-org/bubbles-ui";
import {
  SCHEDULE_LEADER_RULE_VIEW_TYPE,
  CONSTRAINT_LIMIT_VIEW_TYPE,
  PERSONAL_CONSTRAINT_VIEW_TYPE,
  SHIFT_INTERVAL_RULE_VIEW_TYPE,
  AFFINITY_RULES_VIEW_TYPE,
  COMPOSITION_RULE_VIEW_TYPE,
  SHIFT_PAIRING_RULE_VIEW_TYPE,
} from "./viewObjectTypes.js";
import {
  ShiftIntervalRule,
  ShiftLeaderRule,
  ConstraintSet,
  AffinityRulesConfig,
  ShiftCompositionConfig,
  ShiftCompositionRule,
  ShiftPairingConfig,
  ShiftPairingRule,
} from "../domain/index.js";
import { leaderRoleColor } from "./leaderRoleColors.js";
import { SHIFT_BG, SHIFT_FG } from "./schedule-grid/constants.js";
import { IconColor, IconFrame, IconCaption } from "./constraint-icons/common.js";
import { LeaderConstraintIcon } from "./constraint-icons/LeaderConstraintIcon.js";
import {
  limitSpecsIn,
  type LimitGroup,
  type LimitSpec,
} from "./constraint-icons/limitSpecs.js";
import {
  personalConstraintSpecsIn,
  type PersonalConstraintSpec,
} from "./constraint-icons/personalConstraintSpecs.js";
import { ShiftIntervalIcon } from "./constraint-icons/ShiftIntervalIcon.js";
import { AffinityIcon } from "./constraint-icons/AffinityIcon.js";
import { ShiftPairingIcon } from "./constraint-icons/ShiftPairingIcon.js";
import {
  shiftSymbolOf as symbolFaceOf,
  type ShiftSymbolSource,
} from "./schedule-grid/shiftSymbol.js";

type ScheduleConstraintsBarProps = {
  /**
   * 描く対象の制約セット。**バーが出すものは全部ここから出る**
   * （責任者ルール・勤務間インターバル・連勤・休日・休み上限・希望）。
   * 値をばらして渡していた頃は、呼び出し側が `?? 5` のような既定を書き直していて、
   * モデルの既定と二重になっていた。
   */
  constraintSet: ConstraintSet;
  /**
   * スタッフID → 表示名（tooltip 用）。
   * 担当者は勤務表ごとに決まる（名簿は勤務表が生まれるときに焼き付く）ので、
   * グローバルの制約セットを描くときは渡さない。渡さなければ ID をそのまま出す。
   */
  nameOf?: (staffId: string) => string;
  /** 勤務帯を指す言葉（id・名前）→ 色（アイコンの流れを勤務帯色で塗る）。未解決は既定グレー。 */
  shiftColorOf?: (shiftRef: string) => IconColor;
  /** 勤務帯の id → 呼び名（責任者ルールは勤務帯を id で指すので、説明に出す名前はここで引く） */
  shiftLabelOf?: (shiftId: string) => string;
  /**
   * 勤務帯の名前または id → 記号の出どころ（shiftSymbolLookup で作る）。
   * 渡すと、アイコンの中のセルが勤務表のセルと同じ記号（文字）になり、構成ルールのアイコンに
   * 対象の勤務帯が記号で並ぶ。渡さなければ名前の頭文字で描く。
   */
  shiftSymbolOf?: (nameOrId: string) => ShiftSymbolSource | undefined;
  /** 責任者アイコンの単クリック: その関係者を選択（フォーカス/解決モード）。 */
  onSelectRule?: (staffIds: string[]) => void;
  /** 現在フォーカス中（選択中）のスタッフID。ルールの関係者が全員含まれればそのアイコンを強調する。 */
  selectedStaffIds?: ReadonlySet<string>;
  /**
   * 制約1つぶんのバブル URL を作る。渡すとどのアイコンもダブルクリックで開く。
   *
   * URL の形は app 層の関心事なので、libs は「どの種類の何番か」だけを言う
   * （"leader-rules" のような URL の断片もここには書かない）。
   * 制約が増えても prop は増えない。
   */
  bubbleUrlOf?: (
    kind: "leaderRule" | "shiftInterval" | "compositionRule" | "shiftPairing" | "limit" | "affinity" | "personal",
    key: string
  ) => string;
  /** 責任者ルールを新規追加する。渡すと「＋」が出る。 */
  onAddRule?: () => void;
  /** 相性アイコンの単クリック: 相性ペアの関係者を選択。 */
  onSelectAffinity?: (staffId: string) => void;
};

const DEFAULT_SHIFT_COLOR: IconColor = { bg: "#eceff1", fg: "#455a64" };

/** 勤務帯ID から色を引く（早番＝青 …）。ScheduleGrid から shiftColorOf 経由で使う。 */
export const shiftColorById = (shiftId: string | undefined): IconColor => ({
  bg: (shiftId && SHIFT_BG[shiftId]) || DEFAULT_SHIFT_COLOR.bg,
  fg: (shiftId && SHIFT_FG[shiftId]) || DEFAULT_SHIFT_COLOR.fg,
});

/**
 * 勤務帯の並びから `shiftColorOf`（担当勤務帯名 → 色）を作る。
 *
 * 責任者ルールが持つのは勤務帯の**名前**だけなので、色を引くには名前→ID の解決が要る。
 * 同じ名前の勤務帯が時刻違いで複数あるときは**先頭（開始時刻昇順の最初）を代表**にする。
 * 色の真実（SHIFT_BG / SHIFT_FG）がこのファイルにあるので、解決もここに置く
 * （呼び出し側で書き写すと、勤務表とグローバルで色が食い違いうる）。
 */
export const shiftColorOfNames = (
  shifts: readonly { id: string; name: string }[]
): ((shiftRef: string) => IconColor) => {
  const ids = new Set(shifts.map((w) => w.id));
  const idByName = new Map<string, string>();
  for (const w of shifts) if (!idByName.has(w.name)) idByName.set(w.name, w.id);
  // 責任者ルールは id で、勤務間隔ルールは名前で勤務帯を指す。どちらでも引ける
  return (shiftRef: string) => shiftColorById(ids.has(shiftRef) ? shiftRef : idByName.get(shiftRef));
};

export const ScheduleConstraintsBar: FC<ScheduleConstraintsBarProps> = ({
  constraintSet,
  nameOf,
  shiftColorOf,
  shiftLabelOf,
  shiftSymbolOf,
  onSelectRule,
  selectedStaffIds,
  bubbleUrlOf,
  onAddRule,
  onSelectAffinity,
}) => {
  const symbolTextOf = (shiftName: string): string => {
    const source = shiftSymbolOf?.(shiftName);
    return source ? symbolFaceOf(source).text : shiftName.slice(0, 1);
  };
  /**
   * アイコンを「開けるもの」にする。URL を作れないときは素の図のまま返す。
   * 包み方を3種で分けないのが要点（開くものと開かないものの非対称を作らない）。
   */
  const openable = (
    frame: ReactNode,
    kind: "leaderRule" | "shiftInterval" | "compositionRule" | "shiftPairing" | "limit" | "personal",
    key: string,
    type: string,
    label: string
  ): ReactNode => {
    const url = bubbleUrlOf?.(kind, key);
    return url ? (
      <ObjectView
        key={key}
        type={type}
        url={url}
        label={label}
        openingPosition="origin-side"
      >
        {frame}
      </ObjectView>
    ) : (
      <Fragment key={key}>{frame}</Fragment>
    );
  };

  // 責任者アイコン1つ（単クリック=選択 / ダブルクリック=図バブル）
  const renderLeader = (rule: ShiftLeaderRule): ReactNode => {
    const color = shiftColorOf?.(rule.shiftId) ?? DEFAULT_SHIFT_COLOR;
    const chip = leaderRoleColor(rule.key);
    const who =
      rule.leaderStaffIds.length > 0
        ? rule.leaderStaffIds.map((id) => nameOf?.(id) ?? id).join("・")
        : "（該当者なし）";
    const quota =
      rule.minCount <= 1 ? "のうちいずれか1人" : `のうち最低${rule.minCount}人`;
    const title = `${rule.label}: ${shiftLabelOf?.(rule.shiftId) ?? rule.shiftId}に ${who} ${quota}`;

    // この制約にフォーカス中か＝関係者が全員いま選択されている（selectRuleStaff の判定と同じ）。
    const focused =
      rule.leaderStaffIds.length > 0 &&
      !!selectedStaffIds &&
      rule.leaderStaffIds.every((id) => selectedStaffIds.has(id));

    const frame = (
      <IconFrame
        className={`${onSelectRule ? "is-clickable" : ""}${focused ? " is-focused" : ""}`}
        style={{ ["--focus" as string]: chip.fg }}
        title={title}
        role={onSelectRule ? "button" : undefined}
        onClick={
          onSelectRule
            ? (e) => {
                e.stopPropagation();
                onSelectRule(rule.leaderStaffIds);
              }
            : undefined
        }
      >
        <LeaderConstraintIcon
          count={rule.leaderStaffIds.length}
          minCount={rule.minCount}
          color={color}
        />
        <IconCaption
          style={
            focused
              ? {
                  color: chip.fg,
                  fontWeight: 700,
                  background: chip.bg,
                  border: `1px solid ${chip.border}`,
                  borderRadius: 4,
                  padding: "0 5px",
                }
              : { color: chip.fg, fontWeight: 700 }
          }
        >
          {rule.label}
        </IconCaption>
      </IconFrame>
    );

    // ダブルクリックで図バブルを開く（ObjectView）。単クリックの選択は内側で stopPropagation 済み。
    return openable(frame, "leaderRule", rule.key, SCHEDULE_LEADER_RULE_VIEW_TYPE, rule.label);
  };

  // 勤務間インターバルのアイコン1つ（ダブルクリック=図バブル）。
  // ルール自身が describe() で自己記述するので、ツールチップも表示もそこから導く
  // （同じ文をここで書き直さない）。
  const renderInterval = (rule: ShiftIntervalRule): ReactNode => {
    const frame = (
      <IconFrame
        className={bubbleUrlOf ? "is-clickable" : ""}
        title={`${rule.describe()}${bubbleUrlOf ? "（ダブルクリックで詳細）" : ""}`}
      >
        <ShiftIntervalIcon
          fromShiftName={rule.fromShiftName}
          forbiddenShiftNames={rule.forbiddenNextShiftNames}
          restHours={rule.minRestHours}
          colorOf={(name) => shiftColorOf?.(name) ?? DEFAULT_SHIFT_COLOR}
        />
        <IconCaption>{rule.label}</IconCaption>
      </IconFrame>
    );

    return openable(
      frame,
      "shiftInterval",
      rule.key,
      SHIFT_INTERVAL_RULE_VIEW_TYPE,
      rule.label
    );
  };

  // 数と真偽で言い切れる制約（連勤・休日・休み上限・希望）。
  // 描き方も文言も limitSpecs の1行から出るので、ここには制約ごとの分岐が無い。
  const renderLimit = (spec: LimitSpec): ReactNode => {
    const value = spec.read(constraintSet);
    const frame = (
      <IconFrame
        className={bubbleUrlOf ? "is-clickable" : ""}
        title={`${spec.describe(value)}${bubbleUrlOf ? "（ダブルクリックで詳細）" : ""}`}
      >
        {spec.render(value)}
        <IconCaption>{spec.caption}</IconCaption>
      </IconFrame>
    );
    return openable(frame, "limit", spec.key, CONSTRAINT_LIMIT_VIEW_TYPE, spec.caption);
  };

  const renderPersonalConstraint = (spec: PersonalConstraintSpec): ReactNode => {
    const enabled = spec.readEnabled(constraintSet);
    const defaultKey = spec.readDefault(constraintSet);
    const frame = (
      <IconFrame
        className={bubbleUrlOf ? "is-clickable" : ""}
        title={`${spec.describe(enabled, defaultKey)}${bubbleUrlOf ? "（ダブルクリックで詳細）" : ""}`}
      >
        {spec.renderBarIcon(enabled, defaultKey)}
        <IconCaption>{spec.caption}</IconCaption>
      </IconFrame>
    );
    return openable(frame, "personal", spec.key, PERSONAL_CONSTRAINT_VIEW_TYPE, spec.caption);
  };

  const renderCompositionRule = (rule: ShiftCompositionRule): ReactNode => {
    const parts: string[] = [`実人数${rule.totalMin}人以上`];
    for (const r of rule.roles) {
      const min = r.minCount ?? 1;
      if (r.exact) parts.push(`${r.role}がちょうど${min}人`);
      else parts.push(min <= 1 ? `${r.role}が1人以上` : `${r.role}が最低${min}人`);
    }
    const title = `${rule.label}に${parts.join("・")}${bubbleUrlOf ? "（ダブルクリックで詳細）" : ""}`;

    const circleColors = [
      { stroke: "#64b5f6", text: "#0d47a1" },
      { stroke: "#81c784", text: "#1b5e20" },
      { stroke: "#ffb74d", text: "#e65100" },
      { stroke: "#f06292", text: "#880e4f" },
    ];
    const roleNames = rule.roles.map((ro) => ro.role);
    const coOccurs = (a: string, b: string) =>
      rule.placements.some((p) => p.roles.includes(a) && p.roles.includes(b));
    let ordered: string[];
    if (roleNames.length <= 2) {
      ordered = [...roleNames];
    } else {
      const scored = roleNames.map((rn) => ({
        role: rn,
        count: roleNames.filter((o) => o !== rn && coOccurs(rn, o)).length,
      }));
      scored.sort((a, b) => b.count - a.count);
      if (scored[0].count === 0) {
        ordered = [...roleNames];
      } else {
        const bridge = scored[0].role;
        const sides = roleNames.filter((rn) => rn !== bridge);
        ordered = [sides[0], bridge, ...sides.slice(1)];
      }
    }

    const n = ordered.length;
    const svgW = 80, svgH = 80;

    const allSymbolFaces = shiftSymbolOf
      ? rule.placements
          .map((p) => shiftSymbolOf(p.attendanceKindId))
          .filter((src): src is ShiftSymbolSource => src !== undefined)
          .map((src) => symbolFaceOf(src))
      : [];
    const SYMBOL_W = 14, SYMBOL_H = 14, SYMBOL_GAP = 2, MAX_SYMBOLS = 3;
    const ROW_CY = svgH - 12;
    const SYMBOL_Y = ROW_CY - SYMBOL_H / 2;
    const BADGE_W = 22;
    const symbolOverflow = allSymbolFaces.length > MAX_SYMBOLS;
    const symbolFaces = allSymbolFaces.slice(0, MAX_SYMBOLS);
    const symbolsW =
      symbolFaces.length * SYMBOL_W +
      Math.max(0, symbolFaces.length - 1) * SYMBOL_GAP +
      (symbolOverflow ? 8 : 0);
    const rowW = symbolsW + (symbolsW > 0 ? 4 : 0) + BADGE_W;
    const symbolsX0 = (svgW - rowW) / 2;
    const badgeCx = symbolsX0 + rowW - BADGE_W / 2;

    const cy = 30;
    const circleR = n <= 1 ? 20 : n === 2 ? 18 : 16;
    const overlap = circleR * 0.55;
    const totalW = n <= 1 ? circleR * 2 : circleR * 2 + (n - 1) * (circleR * 2 - overlap);
    const startX = (svgW - totalW) / 2 + circleR;

    const frame = (
      <IconFrame
        className={bubbleUrlOf ? "is-clickable" : ""}
        title={title}
      >
        <svg className="e-icon-svg" width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} aria-hidden>
          {ordered.map((roleName, i) => {
            const cx = startX + i * (circleR * 2 - overlap);
            const c = circleColors[i % circleColors.length];
            return (
              <Fragment key={i}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={circleR}
                  fill={c.stroke}
                  fillOpacity={0.25}
                  stroke={c.stroke}
                  strokeWidth={2}
                />
                <text
                  x={cx}
                  y={cy}
                  fontSize="11"
                  fontWeight="700"
                  fill={c.text}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {roleName[0]}
                </text>
              </Fragment>
            );
          })}
          {symbolFaces.map((face, i) => {
            const x = symbolsX0 + i * (SYMBOL_W + SYMBOL_GAP);
            return (
              <Fragment key={`symbol:${i}`}>
                <rect
                  x={x}
                  y={SYMBOL_Y}
                  width={SYMBOL_W}
                  height={SYMBOL_H}
                  rx={2.5}
                  fill={face.bg}
                  stroke={face.fg}
                  strokeWidth={1}
                />
                <text
                  x={x + SYMBOL_W / 2}
                  y={ROW_CY}
                  fontSize={face.text.length <= 1 ? 10 : face.text.length === 2 ? 7.5 : 6}
                  fontWeight="700"
                  fill={face.fg}
                  textAnchor="middle"
                  dominantBaseline="central"
                >
                  {face.text}
                </text>
              </Fragment>
            );
          })}
          {symbolOverflow && (
            <text
              x={symbolsX0 + symbolFaces.length * (SYMBOL_W + SYMBOL_GAP)}
              y={ROW_CY}
              fontSize="10"
              fill="#90a4ae"
              dominantBaseline="central"
            >
              …
            </text>
          )}
          <text
            x={badgeCx}
            y={ROW_CY}
            fontSize="13"
            fontWeight="700"
            fill="#37474f"
            textAnchor="middle"
            dominantBaseline="central"
          >
            ≧{rule.totalMin}
          </text>
        </svg>
        <IconCaption>{rule.label}</IconCaption>
      </IconFrame>
    );

    return openable(frame, "compositionRule", rule.key, COMPOSITION_RULE_VIEW_TYPE, rule.label);
  };

  const renderPairingRule = (rule: ShiftPairingRule): ReactNode => {
    const frame = (
      <IconFrame
        className={bubbleUrlOf ? "is-clickable" : ""}
        title={`${rule.describe()}${bubbleUrlOf ? "（ダブルクリックで詳細）" : ""}`}
      >
        <ShiftPairingIcon
          pairs={rule.pairs}
          colorOf={(name) => shiftColorOf?.(name) ?? DEFAULT_SHIFT_COLOR}
          textOf={symbolTextOf}
        />
        <IconCaption>{rule.label}</IconCaption>
      </IconFrame>
    );
    return openable(frame, "shiftPairing", rule.key, SHIFT_PAIRING_RULE_VIEW_TYPE, rule.label);
  };

  const leaderRules = constraintSet.leaderRules;
  const intervalRules = constraintSet.shiftIntervalRules;
  const compositionConfig = constraintSet.getConfig<ShiftCompositionConfig>(ShiftCompositionConfig.KEY);
  const pairingConfig = constraintSet.getConfig<ShiftPairingConfig>(ShiftPairingConfig.KEY);
  const hasAffinityConfig = !!constraintSet.getConfig(AffinityRulesConfig.KEY);
  const affinityRules = constraintSet.affinityRules;

  const renderLimits = (group: LimitGroup): ReactNode[] =>
    limitSpecsIn(group)
      .filter((spec) => !spec.configKey || constraintSet.getConfig(spec.configKey) !== undefined)
      .map(renderLimit);

  const renderPersonalConstraints = (group: LimitGroup): ReactNode[] =>
    personalConstraintSpecsIn(group)
      .filter((spec) => !spec.configKey || constraintSet.getConfig(spec.configKey) !== undefined)
      .map(renderPersonalConstraint);

  return (
    <StyledBar>
      {/* 稼働日ごと（縦） */}
      <div className="e-group">
        <span className="e-group-label">稼働日ごと<span className="e-axis">↕</span></span>
        <div className="e-icons">
          {leaderRules.map(renderLeader)}
          {compositionConfig?.rules.map(renderCompositionRule)}
          {renderLimits("per-day")}
          {onAddRule && (
            <button
              type="button"
              className="e-add-rule"
              onClick={onAddRule}
              title="責任者ルールを追加"
            >
              ＋
            </button>
          )}
        </div>
      </div>

      {/* 人ごと（横） */}
      <div className="e-group">
        <span className="e-group-label">人ごと<span className="e-axis">↔</span></span>
        <div className="e-icons">
          {renderLimits("per-person")}
          {renderPersonalConstraints("per-person")}
          {intervalRules.map(renderInterval)}
          {pairingConfig?.rules.map(renderPairingRule)}
          {hasAffinityConfig && (() => {
            const frame = (
              <IconFrame
                className={onSelectAffinity && affinityRules.length > 0 ? "is-clickable" : ""}
                title={affinityRules.length > 0 ? `相性制約: ${affinityRules.length}組の斥力ペア` : "相性制約"}
                role={onSelectAffinity && affinityRules.length > 0 ? "button" : undefined}
                onClick={onSelectAffinity && affinityRules.length > 0 ? (e) => {
                  e.stopPropagation();
                  const firstRule = affinityRules[0];
                  if (firstRule) onSelectAffinity(firstRule.state.staffIdA);
                } : undefined}
              >
                <AffinityIcon pairCount={affinityRules.length} />
                <IconCaption>相性</IconCaption>
              </IconFrame>
            );
            const affinityUrl = bubbleUrlOf?.("affinity", "");
            return affinityUrl ? (
              <ObjectView
                type={AFFINITY_RULES_VIEW_TYPE}
                url={affinityUrl}
                label={affinityRules.length > 0 ? `相性制約: ${affinityRules.length}組の斥力ペア` : "相性制約"}
                openingPosition="origin-side"
              >
                {frame}
              </ObjectView>
            ) : frame;
          })()}
        </div>
      </div>

      {/* 全体 */}
      <div className="e-group">
        <span className="e-group-label">全体</span>
        <div className="e-icons">
          {renderLimits("whole")}
        </div>
      </div>
    </StyledBar>
  );
};

const StyledBar = styled.div`
  display: flex;
  align-items: stretch;
  gap: 10px;
  padding: 8px 10px;
  background: #fafafa;
  border: 1px solid #eceff1;
  border-radius: 8px;

  .e-group {
    display: flex;
    flex-direction: column;
    gap: 4px;

    /* グループ間の仕切り */
    &:not(:last-child) {
      padding-right: 10px;
      border-right: 1px dashed #dfe4e7;
    }
  }

  .e-group-label {
    font-size: 0.72em;
    font-weight: 700;
    color: #607d8b;
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .e-axis {
    color: #90a4ae;
    font-size: 1.1em;
  }

  .e-icons {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    flex-wrap: wrap;
  }

  /* 責任者ルール追加ボタン */
  .e-add-rule {
    align-self: center;
    width: 32px;
    height: 32px;
    border: 1px dashed #b0bec5;
    border-radius: 8px;
    background: #fff;
    color: #546e7a;
    font-size: 1.1em;
    cursor: pointer;
    &:hover {
      background: #eceff1;
      border-color: #78909c;
      color: #37474f;
    }
  }
`;
