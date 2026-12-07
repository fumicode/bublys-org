'use client';

/**
 * CompositionRuleDiagram — 勤務帯構成ルールをベン図で可視化する。
 *
 * 役割を横並びの重なる円として描き、勤務帯を勤務表と同じ記号（shortName）で
 * 該当するゾーンに配置する。構造（役割と配置）は読み取り専用。
 * 最小人数だけ ±ボタンで調整できる。
 */
import { FC, useMemo } from "react";
import type { HTMLAttributes } from "react";
import styled from "styled-components";
import type {
  ShiftCompositionRule,
  DutyType,
  RoleRequirement,
  DutyTypePlacement,
} from "../domain/index.js";
import { SHIFT_BG, SHIFT_FG } from "./schedule-grid/constants.js";

type CompositionRuleDiagramProps = {
  rule: ShiftCompositionRule;
  dutyTypes: readonly DutyType[];
  onSetMinCount?: (role: string, minCount: number) => void;
};

// ── ベン図レイアウトの計算 ──

type VennZone = {
  key: string;
  roles: string[];
  placements: DutyTypePlacement[];
};

const CIRCLE_COLORS = [
  { bg: "rgba(21, 101, 192, 0.12)", border: "#64b5f6", text: "#0d47a1", badge: "#bbdefb" },
  { bg: "rgba(46, 125, 50, 0.12)", border: "#81c784", text: "#1b5e20", badge: "#c8e6c9" },
  { bg: "rgba(245, 127, 23, 0.12)", border: "#ffb74d", text: "#e65100", badge: "#ffe0b2" },
  { bg: "rgba(194, 24, 91, 0.12)", border: "#f06292", text: "#880e4f", badge: "#f8bbd0" },
];

type CircleLayout = {
  role: string;
  minCount: number;
  exact: boolean;
  colorIndex: number;
  left: number;
  width: number;
};

function computeVennLayout(
  roles: readonly RoleRequirement[],
  placements: readonly DutyTypePlacement[],
) {
  if (roles.length === 0)
    return { zones: [] as VennZone[], circles: [] as CircleLayout[] };

  const roleNames = roles.map((r) => r.role);
  const coOccurs = (a: string, b: string) =>
    placements.some((p) => p.roles.includes(a) && p.roles.includes(b));

  let ordered: string[];
  if (roleNames.length <= 2) {
    ordered = [...roleNames];
  } else {
    const scored = roleNames.map((r) => ({
      role: r,
      count: roleNames.filter((o) => o !== r && coOccurs(r, o)).length,
    }));
    scored.sort((a, b) => b.count - a.count);
    if (scored[0].count === 0) {
      // 共起がない（placements が空など）→ 元の順序のまま
      ordered = [...roleNames];
    } else {
      const bridge = scored[0].role;
      const sides = roleNames.filter((r) => r !== bridge);
      ordered = [sides[0], bridge, ...sides.slice(1)];
    }
  }

  // ゾーン
  const zones: VennZone[] = [];
  for (let i = 0; i < ordered.length; i++) {
    const role = ordered[i];
    zones.push({
      key: role,
      roles: [role],
      placements: placements.filter(
        (p) => p.roles.length === 1 && p.roles[0] === role,
      ),
    });
    if (i < ordered.length - 1) {
      const next = ordered[i + 1];
      if (coOccurs(role, next)) {
        zones.push({
          key: `${role}∩${next}`,
          roles: [role, next],
          placements: placements.filter(
            (p) => p.roles.includes(role) && p.roles.includes(next),
          ),
        });
      }
    }
  }

  // 円の位置（% で計算）
  const n = ordered.length;
  const overlap = n > 1 ? 0.28 : 0;
  const circleW = 1 / (n - (n - 1) * overlap);

  const circles: CircleLayout[] = ordered.map((role, i) => {
    const req = roles.find((r) => r.role === role);
    return {
      role,
      minCount: req?.minCount ?? 1,
      exact: req?.exact ?? false,
      colorIndex: i % CIRCLE_COLORS.length,
      left: i * circleW * (1 - overlap),
      width: circleW,
    };
  });

  return { zones, circles };
}

function zonePosition(
  zone: VennZone,
  circles: CircleLayout[],
): { left: number; width: number } {
  const involved = circles.filter((c) => zone.roles.includes(c.role));
  if (involved.length === 0) return { left: 0, width: 1 };

  if (zone.roles.length === 1) {
    const c = involved[0];
    const neighbors = circles.filter(
      (o) => o.role !== c.role && (o.left + o.width > c.left) && (o.left < c.left + c.width),
    );
    if (neighbors.length === 0) return { left: c.left, width: c.width };
    const leftN = neighbors.filter((o) => o.left < c.left);
    const rightN = neighbors.filter((o) => o.left > c.left);
    let zLeft = c.left;
    let zRight = c.left + c.width;
    if (leftN.length > 0) {
      const overlapEnd = Math.max(...leftN.map((o) => o.left + o.width));
      const mid = (c.left + overlapEnd) / 2;
      zLeft = Math.max(zLeft, mid);
    }
    if (rightN.length > 0) {
      const overlapStart = Math.min(...rightN.map((o) => o.left));
      const mid = (c.left + c.width + overlapStart) / 2;
      zRight = Math.min(zRight, mid);
    }
    return { left: zLeft, width: zRight - zLeft };
  }

  const lefts = involved.map((c) => c.left);
  const rights = involved.map((c) => c.left + c.width);
  const overlapLeft = Math.max(...lefts);
  const overlapRight = Math.min(...rights);
  return { left: overlapLeft, width: Math.max(0, overlapRight - overlapLeft) };
}

// ── Component ──

const NEUTRAL_BG = "#eceff1";
const NEUTRAL_FG = "#607d8b";

export const CompositionRuleDiagram: FC<CompositionRuleDiagramProps> = ({
  rule,
  dutyTypes,
  onSetMinCount,
}) => {
  const dtById = new Map(dutyTypes.map((dt) => [dt.id, dt]));
  const layout = useMemo(
    () => computeVennLayout(rule.roles, rule.placements),
    [rule.roles, rule.placements],
  );

  if (layout.zones.length === 0) {
    return (
      <Wrap>
        <div className="e-head">
          <span className="e-chip">{rule.label}</span>
          <span className="e-total">≥{rule.totalMin}人</span>
        </div>
        <span className="e-empty">（役割が定義されていません）</span>
      </Wrap>
    );
  }

  return (
    <Wrap>
      <div className="e-head">
        <span className="e-chip">{rule.label}</span>
        <span className="e-total">≥{rule.totalMin}人</span>
      </div>

      <div className="e-venn">
        {/* 円の背景 */}
        {layout.circles.map((c) => {
          const col = CIRCLE_COLORS[c.colorIndex];
          return (
            <div
              key={c.role}
              className="e-circle"
              style={{
                left: `${c.left * 100}%`,
                width: `${c.width * 100}%`,
                background: col.bg,
                borderColor: col.border,
              }}
            >
              <span className="e-circle-label" style={{ color: col.text }}>
                {c.role}
              </span>
              {onSetMinCount ? (
                <span className="e-mincount e-mincount--editable">
                  <button
                    className="e-mincount-btn"
                    style={{ color: col.text }}
                    onClick={() => onSetMinCount(c.role, Math.max(0, c.minCount - 1))}
                  >
                    −
                  </button>
                  <span
                    className="e-mincount-value"
                    style={{ background: col.badge, color: col.text }}
                  >
                    {c.exact ? `${c.minCount}人` : `${c.minCount}人以上`}
                  </span>
                  <button
                    className="e-mincount-btn"
                    style={{ color: col.text }}
                    onClick={() => onSetMinCount(c.role, c.minCount + 1)}
                  >
                    +
                  </button>
                </span>
              ) : (
                <span
                  className="e-mincount"
                  style={{ background: col.badge, color: col.text }}
                >
                  {c.exact ? `${c.minCount}人` : `${c.minCount}人以上`}
                </span>
              )}
            </div>
          );
        })}

        {/* ゾーンごとに記号を配置 */}
        {layout.zones.map((zone) => {
          const pos = zonePosition(zone, layout.circles);
          if (zone.placements.length === 0) return null;

          return (
            <div
              key={zone.key}
              className="e-zone"
              style={{
                left: `${pos.left * 100}%`,
                width: `${pos.width * 100}%`,
              }}
            >
              {zone.placements.map((p) => {
                const dt = dtById.get(p.dutyTypeId);
                const symbol = dt?.shortName ?? dt?.name?.slice(0, 2) ?? p.dutyTypeId.slice(0, 2);
                const bg = (dt && SHIFT_BG[dt.id]) || NEUTRAL_BG;
                const fg = (dt && SHIFT_FG[dt.id]) || NEUTRAL_FG;
                return (
                  <span
                    key={p.dutyTypeId}
                    className="e-cell"
                    style={{ background: bg, color: fg }}
                    title={`${dt?.name ?? p.dutyTypeId}（${p.roles.join("・")}）`}
                  >
                    {symbol}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>

      <p className="e-note">
        稼働日ごとに、実人数{rule.totalMin}人以上かつ上記の条件をすべて満たしているかを判定します。
        不足している条件があれば違反として表示されます。
      </p>
    </Wrap>
  );
};

// ── Styled ──

const Wrap = styled.div<HTMLAttributes<HTMLDivElement>>`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  font-size: 0.86em;
  color: #37474f;

  .e-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .e-chip {
    padding: 2px 8px;
    border-radius: 999px;
    background: #e8eaf6;
    color: #283593;
    border: 1px solid #c5cae9;
    font-weight: 700;
    white-space: nowrap;
  }
  .e-total {
    padding: 2px 10px;
    border-radius: 999px;
    background: #e3f2fd;
    color: #1565c0;
    font-weight: 700;
    font-size: 0.92em;
  }

  /* ── ベン図 ── */
  .e-venn {
    position: relative;
    height: 180px;
    margin: 0 4px;
  }

  .e-circle {
    position: absolute;
    top: 0;
    bottom: 0;
    border: 2.5px solid;
    border-radius: 50%;
  }
  .e-circle-label {
    position: absolute;
    top: 10px;
    left: 0;
    right: 0;
    text-align: center;
    font-weight: 800;
    font-size: 0.88em;
    white-space: nowrap;
    user-select: none;
  }

  /* ── 最小人数（読み取り専用） ── */
  .e-mincount {
    position: absolute;
    bottom: 12px;
    left: 50%;
    transform: translateX(-50%);
    padding: 3px 12px;
    border-radius: 999px;
    font-weight: 700;
    font-size: 0.82em;
    white-space: nowrap;
    user-select: none;
  }

  /* ── 最小人数（編集可能: −/値/+ ） ── */
  .e-mincount--editable {
    display: inline-flex;
    align-items: center;
    gap: 0;
    padding: 0;
    background: none;
  }
  .e-mincount-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border: none;
    background: rgba(0, 0, 0, 0.06);
    border-radius: 50%;
    font-weight: 800;
    font-size: 0.9em;
    cursor: pointer;
    line-height: 1;
    &:hover {
      background: rgba(0, 0, 0, 0.12);
    }
  }
  .e-mincount-value {
    padding: 2px 8px;
    border-radius: 999px;
    font-weight: 700;
    font-size: 0.82em;
    white-space: nowrap;
    margin: 0 2px;
  }

  /* ── ゾーン（記号を並べる領域） ── */
  .e-zone {
    position: absolute;
    top: 34px;
    bottom: 38px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    align-content: center;
    gap: 5px;
    padding: 2px;
  }

  /* ── 勤務表セルと同じ記号 ── */
  .e-cell {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 5px;
    font-weight: 700;
    font-size: 0.92em;
    line-height: 1;
    cursor: default;
    flex-shrink: 0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  }

  .e-empty {
    color: #b0bec5;
    font-size: 0.85em;
  }

  .e-note {
    margin: 0;
    padding-top: 8px;
    border-top: 1px dashed #e0e4e7;
    font-size: 0.78em;
    color: #b0bec5;
  }
`;
