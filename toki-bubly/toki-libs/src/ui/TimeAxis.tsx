import { ComponentPropsWithoutRef, FC, useState } from "react";
import styled from "styled-components";
import { ObjectView } from "@bublys-org/bubbles-ui";
import { GRANULARITY_LABEL, type Granularity, type TemporalObject } from "@bublys-org/toki-model";
import { TOKI_TYPE_NAME, tokiUrl } from "../domain/tokiUrl.js";
import { type Axis, type AxisMark, buildAxis, neighborTick } from "./axisModel.js";

type Props = { value: TemporalObject };

const AXIS_NAME: Record<Axis["kind"], string> = {
  calendar: "暦の線",
  "time-of-day": "基準の日の 0 時からの線",
  duration: "0 からの長さの線",
};

/**
 * **数直線** ── 時間の値を、線の上の点か帯として見る。
 *
 * 目盛りの粗さは値の粒度と別に選べる（粗く／細かく）。値は変わらず、見る粗さだけが変わる。
 * 目盛りのますは、それ自体が掴める時間の値（ダブルクリックで開く）。
 * 置き方の決まりは `axisModel.ts`。
 */
export const TimeAxis: FC<Props> = ({ value }) => {
  const [tick, setTick] = useState<Granularity | undefined>(undefined);
  // 送りは「その値を見ているあいだ」だけ持つ。値が変わったら、線は値に付いていく
  const [panFor, setPanFor] = useState<{ notation: string; pan: number }>({ notation: value.notation, pan: 0 });
  const pan = panFor.notation === value.notation ? panFor.pan : 0;
  const setPan = (next: number) => setPanFor({ notation: value.notation, pan: next });

  const axis = buildAxis(value, tick, pan);
  if (!axis) {
    return (
      <StyledAxis>
        <p className="e-none">
          この値は 1 本の線に置けない（年・月と日以下が混ざった長さは、暦の上に置くまで長さが決まらない）。
        </p>
      </StyledAxis>
    );
  }

  const span = axis.hi - axis.lo;
  const pct = (x: number) => ((x - axis.lo) / span) * 100;
  const coarser = neighborTick(axis, "coarser");
  const finer = neighborTick(axis, "finer");

  return (
    <StyledAxis aria-label="数直線">
      <div className="e-controls">
        <button type="button" disabled={!coarser} onClick={() => setTick(coarser)}>粗く</button>
        <span className="e-tick">
          目盛り：<b>{axis.kind === "duration" ? axis.groups[0]?.label : GRANULARITY_LABEL[axis.tick]}</b>
        </span>
        <button type="button" disabled={!finer} onClick={() => setTick(finer)}>細かく</button>
        <span className="e-spacer" />
        <button type="button" onClick={() => setPan(pan - 3)} aria-label="線を前へ送る">◀</button>
        <button type="button" onClick={() => setPan(pan + 3)} aria-label="線を後へ送る">▶</button>
        <button type="button" disabled={pan === 0 && tick === undefined} onClick={() => { setPan(0); setTick(undefined); }}>
          値に合わせる
        </button>
      </div>

      <div className="e-line" title={AXIS_NAME[axis.kind]}>
        <div className="e-groups">
          {axis.groups.map((g) => (
            <span key={g.key} style={{ left: `${pct(g.from)}%`, width: `${pct(g.to) - pct(g.from)}%` }}>{g.label}</span>
          ))}
        </div>
        <div className="e-cells">
          {axis.cells.map((cell) => (
            <div key={cell.key} className="e-cell" style={{ left: `${pct(cell.from)}%`, width: `${pct(cell.to) - pct(cell.from)}%` }}>
              {cell.object ? (
                <ObjectView
                  type={TOKI_TYPE_NAME[cell.object.kind]}
                  url={tokiUrl(cell.object)}
                  label={cell.object.label}
                  openingPosition="bubble-side-right"
                  fullWidth
                >
                  <span className="e-cell-label" title={cell.object.label}>{cell.label}</span>
                </ObjectView>
              ) : (
                <span className="e-cell-label">{cell.label}</span>
              )}
            </div>
          ))}
          {axis.marks.map((mark, i) => <Mark key={i} mark={mark} pct={pct} layer="wash" />)}
        </div>
        <div className="e-marks">
          {axis.marks.map((mark, i) => <Mark key={i} mark={mark} pct={pct} layer="strip" />)}
        </div>
      </div>
    </StyledAxis>
  );
};

/** 値の印。線の外にはみ出すぶんは切り、はみ出した側に矢印を出す */
const Mark: FC<{ mark: AxisMark; pct: (x: number) => number; layer: "wash" | "strip" }> = ({ mark, pct, layer }) => {
  const a = pct(mark.from);
  const b = pct(mark.to);
  if (b < 0 || a > 100) {
    // まるごと線の外：どちらに居るかだけ示す（値そのものの印だけ）
    if (layer === "wash" || mark.tone === "envelope") return null;
    return <span className="e-off" data-side={b < 0 ? "left" : "right"}>{b < 0 ? "◀ 値はこの先" : "値はこの先 ▶"}</span>;
  }
  if (mark.shape === "point") {
    return <span className="e-point" data-layer={layer} data-tone={mark.tone} style={{ left: `${a}%` }} />;
  }
  const left = Math.max(0, a);
  const right = Math.min(100, b);
  return (
    <span
      className="e-band"
      data-layer={layer}
      data-tone={mark.tone}
      data-cut-left={a < 0 ? "" : undefined}
      data-cut-right={b > 100 ? "" : undefined}
      style={{ left: `${left}%`, width: `${right - left}%` }}
    />
  );
};

const StyledAxis = styled.div<ComponentPropsWithoutRef<"div">>`
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #1f2d3d;
  font-size: 12px;

  .e-none { margin: 0; color: #5a6b7d; line-height: 1.6; }

  .e-controls { display: flex; align-items: center; gap: 4px; }
  .e-controls button {
    border: 1px solid rgba(40, 70, 120, 0.3);
    border-radius: 6px;
    background: #fff;
    padding: 1px 7px;
    font-size: 11px;
    color: #1f2d3d;
    cursor: pointer;
  }
  .e-controls button:disabled { opacity: 0.3; cursor: default; }
  .e-controls button:not(:disabled):hover { background: #e8f1fb; }
  .e-tick { min-width: 6.5em; text-align: center; color: #44566a; }
  .e-spacer { flex: 1; }

  .e-line { position: relative; overflow: hidden; border-radius: 6px; }

  .e-groups { position: relative; height: 15px; }
  .e-groups span {
    position: absolute;
    top: 0;
    height: 15px;
    padding-left: 3px;
    border-left: 1px solid rgba(40, 70, 120, 0.45);
    font-size: 10px;
    line-height: 15px;
    color: #44566a;
    white-space: nowrap;
    overflow: hidden;
    box-sizing: border-box;
  }

  .e-cells {
    position: relative;
    height: 24px;
    background: rgba(255, 255, 255, 0.7);
    border-top: 2px solid #2a4a75;
  }
  .e-cell {
    position: absolute;
    top: 0;
    height: 100%;
    box-sizing: border-box;
    border-left: 1px solid rgba(40, 70, 120, 0.3);
    display: flex;
    --object-view-film-radius: 4px;
  }
  .e-cell-label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: center;
    white-space: nowrap;
    font-size: 10px;
    line-height: 22px;
    font-variant-numeric: tabular-nums;
  }

  .e-marks { position: relative; height: 14px; }

  .e-band { position: absolute; box-sizing: border-box; pointer-events: none; }
  /* ますの上に薄く敷く色（どのますが値に入るかが分かる） */
  .e-band[data-layer="wash"] { top: 0; bottom: 0; background: rgba(25, 118, 210, 0.16); }
  .e-band[data-layer="wash"][data-tone="envelope"] { background: rgba(120, 70, 170, 0.1); }
  /* 下の帯（値の形） */
  .e-band[data-layer="strip"] { top: 3px; height: 8px; min-width: 3px; border-radius: 4px; background: #1976d2; }
  .e-band[data-layer="strip"][data-cut-left] { border-top-left-radius: 0; border-bottom-left-radius: 0; }
  .e-band[data-layer="strip"][data-cut-right] { border-top-right-radius: 0; border-bottom-right-radius: 0; }
  /* 概算：縁をぼかす。ぼけの大きさに時間の意味は無い（幅は言われていない） */
  .e-band[data-layer="strip"][data-tone="fuzzy"] {
    background: #1976d2;
    box-shadow: 0 0 6px 5px rgba(25, 118, 210, 0.45);
    opacity: 0.7;
    border-radius: 6px;
  }
  /* 誤差のありうる範囲：両端に止めの付いた細い線 */
  .e-band[data-layer="strip"][data-tone="envelope"] {
    top: 1px;
    height: 12px;
    border-radius: 0;
    background: linear-gradient(#7846aa, #7846aa) center / 100% 2px no-repeat;
    border-left: 2px solid #7846aa;
    border-right: 2px solid #7846aa;
  }
  .e-band[data-tone="envelope"][data-cut-left] { border-left: none; }
  .e-band[data-tone="envelope"][data-cut-right] { border-right: none; }

  .e-point { position: absolute; pointer-events: none; transform: translateX(-50%); }
  .e-point[data-layer="wash"] { top: 0; bottom: 0; width: 2px; background: #c62828; }
  .e-point[data-layer="strip"] {
    top: 2px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #c62828;
  }
  .e-point[data-tone="fuzzy"][data-layer="strip"] { box-shadow: 0 0 6px 5px rgba(198, 40, 40, 0.4); opacity: 0.75; }

  .e-off { position: absolute; top: 0; font-size: 10px; line-height: 14px; color: #1565c0; }
  .e-off[data-side="left"] { left: 2px; }
  .e-off[data-side="right"] { right: 2px; }
`;
