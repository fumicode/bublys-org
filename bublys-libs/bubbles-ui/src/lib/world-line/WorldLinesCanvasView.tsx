"use client";
import { FC, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MILESTONE_COLOR,
  MILESTONE_RING_RADIUS_OFFSET,
  milestoneFlagShape,
  type WorldLineGraph,
} from "@bublys-org/world-line-graph";
import {
  type FoldState,
  type FoldedGraphData,
  type FoldGroupInfo,
  buildFoldedGraphData,
  buildFoldedChildrenMap,
} from "./commandFold.js";

/**
 * world-line グラフを canvas に「左→右に流れ、分岐は下に伸びる木」として描く純粋ビュー。
 *
 * 設計ルール:
 *  - canvas は中身ではなく **コンテナ（＝バブル）が指定したサイズ** にぴったり張る。
 *    伸び縮みするのは「中の世界」であって canvas ではない。
 *  - スクロールはネイティブ overflow ではなく、canvas 上の wheel を自前で取得して
 *    フォーカス点（ビューポート中央に来る world 座標）を動かす。
 *  - 横（時間＝世代）方向にだけ魚眼レンズをかける: フォーカスに近い世代ほど大きく
 *    広く、遠い世代ほど細かく圧縮する。これで「画面に多く映しつつ近くは操作しやすい」。
 *  - 縦（分岐）方向は歪ませず等間隔。縦は素直にパンする。
 */
export type WorldLinesCanvasViewProps = {
  graph: WorldLineGraph;
  apexNodeId: string | null;
  /**
   * ノード ID → 状態要約（手数・バブル数など）。
   * この既定ビューでは描画しない（要約は操作履歴パネルで見る）。ドメイン固有の
   * renderCanvas 実装が使いたい場合のために型だけ残している。
   */
  getNodeSummary?: (nodeId: string) => string;
  /** ノード ID → ユーザーがつけた名前（ラベル）。あればノード上に吹き出しで描く。 */
  getNodeLabel?: (nodeId: string) => string;
  /** ノードクリック時のハンドラ。 */
  onSelectNode: (nodeId: string) => void;
  /**
   * apex ノードの画面座標（CSS px, canvas 左上基準）を毎フレーム通知する。
   * apex が無い/画面外のときは null。ラベル入力欄をノード近くに寄せる用途。
   */
  onApexScreenPos?: (pos: { x: number; y: number } | null) => void;
  /** 背景色（任意。デフォルト透明）。 */
  background?: string;
  /** 折りたたみ状態。未指定なら全ノード表示（従来どおり）。 */
  foldState?: FoldState;
  /** 折りたたみ済みノードをクリックしたとき呼ばれる。 */
  onToggleFold?: (commandGroupId: string) => void;
  /**
   * 節目のノード（バブリが「この世界線の中で意味のある地点」と呼ぶもの）。旗を立てて描く
   * （world-line-graph の milestoneMark）。apex の二重リングとは形で分ける。
   */
  milestoneNodeIds?: ReadonlySet<string>;
};

type NodePos = { x: number; y: number; color: string; foldInfo?: FoldGroupInfo };
type Layout = {
  /** world 座標でのノード位置（0,0 起点） */
  nodes: Map<string, NodePos>;
  edges: Array<{ from: string; to: string }>;
  maxX: number;
  maxY: number;
};

// --- world 座標の間隔（魚眼前の素の間隔） ---
const COL_DX = 70; // 1 世代ぶんの横間隔
const ROW_DY = 40; // 1 分岐ぶんの縦間隔
const NODE_RADIUS = 9; // フォーカス位置（scale=1）でのノード半径
const MARGIN = 28; // ビューポート端の余白（魚眼の左右端がここに収まる）

// --- 魚眼パラメータ ---
// apex(フォーカス)近傍での「1 世代あたりのスクリーン間隔(px)」。これを固定値にするのが肝。
// 世界線がどれだけ長くても apex 付近の間隔はこの値に保たれ（＝⭕️が重ならない）、
// 圧縮は遠方（端）へ寄る。
const GEN_PX = 56;
const MIN_SCALE = 0.32; // 最遠ノードのスケール
const FALLOFF_POW = 1.4; // スケール減衰カーブ
const LABEL_BUBBLE_SCALE_THRESHOLD = 0.4; // これ未満のスケールでは名前の吹き出しを省略

// --- スクロール感度 ---
const SENS_X = 0.55; // wheel deltaX → focusX(world)
const SENS_Y = 1.0; // wheel deltaY → focusY(world)
const EASE = 0.22; // フォーカスのイージング係数（0..1）

const COLOR_PALETTE = [
  "#5ec5ff",
  "#ffb05e",
  "#7ee787",
  "#ff6b9d",
  "#b58cff",
  "#ffe066",
  "#65d6c8",
  "#ff8a65",
];

function computeLayout(graph: WorldLineGraph, foldedData?: FoldedGraphData): Layout {
  const { nodes, rootNodeId } = graph.state;
  if (!rootNodeId || !nodes[rootNodeId]) {
    return { nodes: new Map(), edges: [], maxX: 0, maxY: 0 };
  }

  const rawChildrenMap = graph.getChildrenMap();
  const effectiveChildrenMap = foldedData
    ? buildFoldedChildrenMap(rawChildrenMap, foldedData, nodes)
    : rawChildrenMap;

  // worldLineId → 色割り当て（全ノードから。折りたたまれたノードも色の種類に数える）
  const wlColors = new Map<string, string>();
  let colorIdx = 0;
  for (const node of Object.values(nodes)) {
    if (!wlColors.has(node.worldLineId)) {
      wlColors.set(node.worldLineId, COLOR_PALETTE[colorIdx % COLOR_PALETTE.length]);
      colorIdx++;
    }
  }

  const positions = new Map<string, NodePos>();
  const edges: Array<{ from: string; to: string }> = [];
  let nextRow = 0;

  // DFS: 最初の子は親と同じ worldLine なら同じ row に、異なれば新しい row に。
  // undo 分岐（本線は同じ worldLine）では本線が横に続き、
  // 解決案（別 worldLine）では全案が縦に並ぶ。
  const visit = (nodeId: string, depth: number, row: number) => {
    const node = nodes[nodeId];
    if (!node || positions.has(nodeId)) return;
    if (foldedData && !foldedData.visibleNodeIds.has(nodeId)) return;
    positions.set(nodeId, {
      x: depth * COL_DX,
      y: row * ROW_DY,
      color: wlColors.get(node.worldLineId) ?? "#888",
      foldInfo: foldedData?.groupInfoByRepId.get(nodeId),
    });
    const children = effectiveChildrenMap[nodeId] ?? [];
    children.forEach((cid, i) => {
      edges.push({ from: nodeId, to: cid });
      const childNode = nodes[cid];
      const sameWorldLine = childNode && childNode.worldLineId === node.worldLineId;
      const childRow = i === 0 && sameWorldLine ? row : ++nextRow;
      visit(cid, depth + 1, childRow);
    });
  };
  visit(rootNodeId, 0, 0);

  let maxX = 0;
  let maxY = 0;
  for (const pos of positions.values()) {
    if (pos.x > maxX) maxX = pos.x;
    if (pos.y > maxY) maxY = pos.y;
  }

  return { nodes: positions, edges, maxX, maxY };
}

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;

/**
 * world 座標 → screen 座標 + ノードスケールを返す投影関数を作る。
 * 横はフォーカス(apex)を中心に魚眼、縦は等倍パン。draw と当たり判定で共有する。
 *
 * 魚眼は「apex 近傍は世代あたり GEN_PX の固定間隔、遠方は tanh で halfW に飽和」する形。
 * 中心の拡大率を world→screen の px 比で固定するため、フォーカス位置（apex がどれだけ
 * 右＝未来にあるか）に依存しない。これにより世界線が長くても apex 付近は疎に保たれ、
 * 圧縮は遠方の端へ寄る。旧実装は focus→root 距離で正規化していたため、apex が右へ進む
 * ほど近傍が詰まっていた。
 */
/**
 * 横軸（魚眼）の目盛り。**投影と、その逆写し（掴んで動かす）で同じ数を使う**
 * ── 別々に書くと、掴んだ点がカーソルからずれる。
 */
function xAxisOf(vw: number) {
  const cx = vw / 2;
  const halfW = Math.max(1, vw / 2 - MARGIN);
  // 中心の拡大率: 1 世代(COL_DX) が GEN_PX になるよう固定（フォーカス位置に依存しない）
  const k = halfW / (GEN_PX / COL_DX); // tanh の特性長（world unit）
  return { cx, halfW, k };
}

/**
 * 端は tanh で飽和しているので、逆写しはそのままでは無限へ飛ぶ。
 * 少し内側（98%）で止める ── 端を掴んだときだけ、送りが速くなる。
 */
const SATURATE = 0.98;

/** 画面の x に写っている世界の x（魚眼の逆写し） */
function worldXAt(px: number, focusX: number, vw: number): number {
  const { cx, halfW, k } = xAxisOf(vw);
  return focusX + k * Math.atanh(clamp((px - cx) / halfW, -SATURATE, SATURATE));
}

/** その世界の点が画面の x に来るような焦点（＝掴んだ点がカーソルについてくる） */
function focusXFor(worldX: number, px: number, vw: number): number {
  const { cx, halfW, k } = xAxisOf(vw);
  return worldX - k * Math.atanh(clamp((px - cx) / halfW, -SATURATE, SATURATE));
}

function makeProjector(
  focusX: number,
  focusY: number,
  vw: number,
  vh: number,
) {
  const { cx, halfW, k } = xAxisOf(vw);
  const cy = vh / 2;

  return (worldX: number, worldY: number) => {
    const u = worldX - focusX; // apex(フォーカス)からの符号付き距離（world unit）
    const sOff = halfW * Math.tanh(u / k); // ±halfW に飽和
    const sx = cx + sOff;
    const sy = cy + (worldY - focusY);
    // スケールは端へ近づくほど（飽和率が高いほど）小さく
    const frac = Math.min(1, Math.abs(sOff) / halfW);
    const scale = MIN_SCALE + (1 - MIN_SCALE) * Math.pow(1 - frac, FALLOFF_POW);
    return { sx, sy, scale };
  };
}

function draw(
  ctx: CanvasRenderingContext2D,
  layout: Layout,
  project: ReturnType<typeof makeProjector>,
  apexNodeId: string | null,
  getLabel: (id: string) => string,
  vw: number,
  vh: number,
  background: string | undefined,
  milestoneNodeIds: ReadonlySet<string> | undefined,
) {
  ctx.clearRect(0, 0, vw, vh);
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, vw, vh);
  }

  const screen = new Map<string, { sx: number; sy: number; scale: number; color: string; foldInfo?: FoldGroupInfo }>();
  for (const [id, pos] of layout.nodes) {
    const p = project(pos.x, pos.y);
    screen.set(id, { ...p, color: pos.color, foldInfo: pos.foldInfo });
  }

  // edges（ノードより先に描いて下に敷く）
  for (const edge of layout.edges) {
    const from = screen.get(edge.from);
    const to = screen.get(edge.to);
    if (!from || !to) continue;
    ctx.strokeStyle = to.color;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = Math.max(1, 1.6 * to.scale);
    ctx.beginPath();
    ctx.moveTo(from.sx, from.sy);
    if (Math.abs(from.sy - to.sy) < 0.5) {
      ctx.lineTo(to.sx, to.sy);
    } else {
      // L 字: 横に半分進んでから縦に降り、また横へ
      const midX = from.sx + (to.sx - from.sx) * 0.5;
      ctx.lineTo(midX, from.sy);
      ctx.lineTo(midX, to.sy);
      ctx.lineTo(to.sx, to.sy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // ノード
  ctx.textBaseline = "middle";
  for (const [id, s] of screen) {
    if (s.sx < -40 || s.sx > vw + 40 || s.sy < -40 || s.sy > vh + 40) continue;
    const isApex = id === apexNodeId;
    const isFolded = !!s.foldInfo;
    const r = (isFolded ? NODE_RADIUS * 1.4 : NODE_RADIUS) * s.scale;
    ctx.beginPath();
    ctx.arc(s.sx, s.sy, r, 0, Math.PI * 2);
    ctx.fillStyle = isApex ? s.color : isFolded ? "rgba(40,44,60,0.9)" : "rgba(20,22,30,0.85)";
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = (isApex ? 2.6 : isFolded ? 2.2 : 1.6) * Math.max(0.6, s.scale);
    ctx.stroke();

    if (isApex) {
      ctx.beginPath();
      ctx.arc(s.sx, s.sy, r + 3.5, 0, Math.PI * 2);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (isFolded && s.scale >= 0.35) {
      const count = s.foldInfo!.nodeCount;
      const badge = `×${count}`;
      const fontSize = Math.max(8, Math.round(9 * s.scale));
      ctx.font = `bold ${fontSize}px ui-sans-serif, -apple-system, sans-serif`;
      ctx.fillStyle = "rgba(235,240,255,0.9)";
      ctx.textAlign = "center";
      ctx.fillText(badge, s.sx, s.sy + 1);
    }

    if (milestoneNodeIds?.has(id)) {
      // 節目の金色リング
      ctx.beginPath();
      ctx.arc(s.sx, s.sy, r + MILESTONE_RING_RADIUS_OFFSET * Math.max(0.6, s.scale), 0, Math.PI * 2);
      ctx.strokeStyle = MILESTONE_COLOR;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // 節目の旗（成果木と同じ形。milestoneMark）
      const { pole, pennant } = milestoneFlagShape(s.sx, s.sy, r, Math.max(0.6, s.scale));
      ctx.beginPath();
      ctx.moveTo(pole.x1, pole.y1);
      ctx.lineTo(pole.x2, pole.y2);
      ctx.strokeStyle = MILESTONE_COLOR;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pennant[0][0], pennant[0][1]);
      for (const [px, py] of pennant.slice(1)) ctx.lineTo(px, py);
      ctx.closePath();
      ctx.fillStyle = MILESTONE_COLOR;
      ctx.fill();
    }
  }

  // ラベル（ユーザーがつけた名前）はノードの上に吹き出しで。要約とは別レイヤーで
  // 最後に描いて他ノードに隠れないようにする。
  ctx.textBaseline = "middle";
  for (const [id, s] of screen) {
    if (s.sx < -60 || s.sx > vw + 60 || s.sy < -60 || s.sy > vh + 60) continue;
    if (s.scale < LABEL_BUBBLE_SCALE_THRESHOLD) continue;
    const label = getLabel(id);
    if (!label) continue;

    const r = NODE_RADIUS * s.scale;
    const fontSize = Math.max(10, Math.round(11 * s.scale));
    ctx.font = `${fontSize}px ui-sans-serif, -apple-system, sans-serif`;
    const padX = 6;
    const padY = 3;
    const tw = ctx.measureText(label).width;
    const bw = tw + padX * 2;
    const bh = fontSize + padY * 2;
    const tail = 5;
    const bx = s.sx - bw / 2;
    const by = s.sy - r - 4 - tail - bh; // ノードの上

    // 吹き出し本体（角丸）
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 5);
    ctx.fillStyle = "rgba(250,250,255,0.96)";
    ctx.fill();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 下向きの尻尾（ノードを指す）
    ctx.beginPath();
    ctx.moveTo(s.sx - 4, by + bh);
    ctx.lineTo(s.sx + 4, by + bh);
    ctx.lineTo(s.sx, by + bh + tail);
    ctx.closePath();
    ctx.fillStyle = "rgba(250,250,255,0.96)";
    ctx.fill();

    // テキスト
    ctx.fillStyle = "#1a1a2e";
    ctx.textAlign = "center";
    ctx.fillText(label, s.sx, by + bh / 2);
  }
}

export const WorldLinesCanvasView: FC<WorldLinesCanvasViewProps> = ({
  graph,
  apexNodeId,
  getNodeLabel,
  onSelectNode,
  onApexScreenPos,
  background,
  foldState,
  onToggleFold,
  milestoneNodeIds,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [viewport, setViewport] = useState({ w: 1, h: 1 });

  const foldedData = useMemo(
    () =>
      foldState
        ? buildFoldedGraphData(
            graph.state.nodes,
            graph.getChildrenMap(),
            foldState
          )
        : undefined,
    [graph.state, foldState]
  );
  const layout = useMemo(
    () => computeLayout(graph, foldedData),
    [graph.state, foldedData]
  );
  const labelize = getNodeLabel ?? ((_: string) => "");

  // フォーカス（ビューポート中央に来る world 座標）。current を target へ追従させる。
  const focusRef = useRef({ x: 0, y: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const initializedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  // 最新の描画依存を ref に逃がして wheel/rAF から参照する
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const apexRef = useRef(apexNodeId);
  apexRef.current = apexNodeId;
  const labelizeRef = useRef(labelize);
  labelizeRef.current = labelize;
  const backgroundRef = useRef(background);
  backgroundRef.current = background;
  const milestonesRef = useRef(milestoneNodeIds);
  milestonesRef.current = milestoneNodeIds;
  const onApexScreenPosRef = useRef(onApexScreenPos);
  onApexScreenPosRef.current = onApexScreenPos;

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { w, h } = viewportRef.current;
    const project = makeProjector(
      focusRef.current.x,
      focusRef.current.y,
      w,
      h,
    );
    draw(
      ctx,
      layoutRef.current,
      project,
      apexRef.current,
      labelizeRef.current,
      w,
      h,
      backgroundRef.current,
      milestonesRef.current,
    );

    // apex の画面座標を通知（ラベル入力欄をノード近くに置く用途）
    const cb = onApexScreenPosRef.current;
    if (cb) {
      const apexId = apexRef.current;
      const apexNode = apexId ? layoutRef.current.nodes.get(apexId) : null;
      if (apexNode) {
        const p = project(apexNode.x, apexNode.y);
        const inView = p.sx >= -20 && p.sx <= w + 20 && p.sy >= -20 && p.sy <= h + 20;
        cb(inView ? { x: p.sx, y: p.sy } : null);
      } else {
        cb(null);
      }
    }
  }, []);

  // current を target へイージングしながら描画するループ。落ち着いたら止まる。
  const tick = useCallback(() => {
    const f = focusRef.current;
    const t = targetRef.current;
    const dx = t.x - f.x;
    const dy = t.y - f.y;
    if (Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4) {
      f.x = t.x;
      f.y = t.y;
      renderFrame();
      rafRef.current = null;
      return;
    }
    f.x += dx * EASE;
    f.y += dy * EASE;
    renderFrame();
    rafRef.current = requestAnimationFrame(tick);
  }, [renderFrame]);

  const scheduleAnimate = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(tick);
    }
  }, [tick]);

  const setTarget = useCallback((x: number, y: number) => {
    const lay = layoutRef.current;
    targetRef.current = {
      x: clamp(x, 0, lay.maxX),
      y: clamp(y, 0, lay.maxY),
    };
    scheduleAnimate();
  }, [scheduleAnimate]);

  // コンテナサイズ追従（canvas はバブルが指定したサイズにぴったり張る）
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setViewport({
        w: Math.max(1, el.clientWidth),
        h: Math.max(1, el.clientHeight),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // viewport の物理ピクセル設定 + 即時再描画
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.ceil(viewport.w * dpr));
    canvas.height = Math.max(1, Math.ceil(viewport.h * dpr));
    canvas.style.width = `${viewport.w}px`;
    canvas.style.height = `${viewport.h}px`;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderFrame();
  }, [viewport, renderFrame]);

  // 初回フォーカス確定 + apex が変化したときだけそのノードへ寄せる。
  // （layout や summary だけの変化では寄せない＝スクロール位置を奪わない）
  const prevApexRef = useRef<string | null>(null);
  useEffect(() => {
    const apexPos = apexNodeId ? layout.nodes.get(apexNodeId) : null;
    if (!initializedRef.current) {
      const home = apexPos ?? (layout.nodes.values().next().value as NodePos | undefined) ?? null;
      if (home) {
        focusRef.current = { x: home.x, y: home.y };
        targetRef.current = { x: home.x, y: home.y };
        initializedRef.current = true;
        prevApexRef.current = apexNodeId;
      }
    } else if (apexNodeId !== prevApexRef.current && apexPos) {
      prevApexRef.current = apexNodeId;
      setTarget(apexPos.x, apexPos.y);
    }
    renderFrame();
  }, [layout, apexNodeId, setTarget, renderFrame]);

  // label・節目だけの変化（フォーカスは動かさず描画だけ更新）
  useEffect(() => {
    renderFrame();
  }, [labelize, milestoneNodeIds, renderFrame]);

  // 自前スクロール: wheel でフォーカスを動かす（横＝魚眼軸 / 縦＝パン）
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // 背景（universe viewport）の wheel パンへ伝播させない。
      // これがないと canvas 上のスクロールで後ろのバブル空間も一緒に動く。
      e.stopPropagation();
      const horizontalIntent = e.shiftKey ? e.deltaY : e.deltaX;
      const verticalIntent = e.shiftKey ? 0 : e.deltaY;
      const t = targetRef.current;
      setTarget(t.x + horizontalIntent * SENS_X, t.y + verticalIntent * SENS_Y);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [setTarget]);

  /**
   * 画面の点 → この canvas のレイアウト座標。
   *
   * getBoundingClientRect は CSS transform（奥レイヤーの拡大縮小）後の実寸を返すが、
   * 描画/当たり判定はレイアウト座標（viewport.w/h = clientWidth/Height）で行う。
   * 表示スケール（rect 実寸 / レイアウト寸）で割り戻して座標系を合わせる。
   */
  const pointOf = useCallback((e: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { w, h } = viewportRef.current;
    const fx = rect.width / w || 1;
    const fy = rect.height / h || 1;
    return { px: (e.clientX - rect.left) / fx, py: (e.clientY - rect.top) / fy, w, h };
  }, []);

  /** その点にいるノード（魚眼後の screen 座標で最近傍を拾う） */
  const nodeAt = useCallback((px: number, py: number, w: number, h: number) => {
    const project = makeProjector(focusRef.current.x, focusRef.current.y, w, h);
    let bestId: string | null = null;
    let bestD2 = Infinity;
    for (const [id, pos] of layoutRef.current.nodes) {
      const { sx, sy, scale } = project(pos.x, pos.y);
      const hitR = NODE_RADIUS * scale * 1.8;
      const dx = px - sx;
      const dy = py - sy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= hitR * hitR && d2 < bestD2) {
        bestD2 = d2;
        bestId = id;
      }
    }
    return bestId;
  }, []);

  /**
   * **背景を掴んで、見る場所を動かす。**
   *
   * > 掴んだ点が、カーソルについてくる。
   *
   * ★ 横は魚眼なので、画面のずれをそのまま焦点に足してはいけない（端ほど詰まっているので、
   *   掴んだ点がカーソルから離れていく）。**投影の逆写し**（`focusXFor`）で焦点を出す。
   *   ホイールの感度（`SENS_X`）は「1 目盛りいくつ送るか」の話で、こことは別物。
   * ★ 縦は等倍なので、そのまま。
   * ★ 動かしたら、離してもノードは選ばない（掴むのと選ぶのは別）。
   */
  const drag = useRef<null | { x: number; y: number; moved: boolean }>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const p = pointOf(e);
      if (!p) return;
      const t = targetRef.current;
      drag.current = {
        x: worldXAt(p.px, t.x, p.w),
        y: t.y + (p.py - p.h / 2),
        moved: false,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // 捕捉できなくても掴めている（合成の入力など）
      }
    },
    [pointOf],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const p = pointOf(e);
      if (!p) return;
      const d = drag.current;
      if (!d) {
        // 掴んでいないときは、カーソルで「何ができるか」を言う
        const canvas = canvasRef.current;
        if (canvas) canvas.style.cursor = nodeAt(p.px, p.py, p.w, p.h) ? 'pointer' : 'grab';
        return;
      }
      // ★ ボタンが離れていたら黙って捨てる（離しの取りこぼしで、指を離しても付いてくるのを防ぐ）
      if (e.buttons === 0) { drag.current = null; return; }
      d.moved = true;
      const canvas = canvasRef.current;
      if (canvas) canvas.style.cursor = 'grabbing';
      setTarget(focusXFor(d.x, p.px, p.w), d.y - (p.py - p.h / 2));
    },
    [pointOf, nodeAt, setTarget],
  );

  const onPointerUp = useCallback(() => {
    const canvas = canvasRef.current;
    if (canvas) canvas.style.cursor = 'grab';
  }, []);

  // クリック（動かしていなければ、押した所のノードを選ぶ）
  // 折りたたみ済みノードの場合は展開する（moveTo の代わり）。
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const d = drag.current;
      drag.current = null;
      if (d?.moved) return;   // 掴んで動かした手 ── 選ぶ手ではない
      const p = pointOf(e);
      if (!p) return;
      const bestId = nodeAt(p.px, p.py, p.w, p.h);
      if (!bestId) return;
      const fi = layoutRef.current.nodes.get(bestId)?.foldInfo;
      if (fi && onToggleFold) {
        onToggleFold(fi.foldKey);
      } else {
        onSelectNode(bestId);
      }
    },
    [pointOf, nodeAt, onSelectNode, onToggleFold],
  );

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <div ref={containerRef} style={{ width: "100%", height: "100%", overflow: "hidden" }}>
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ display: "block", cursor: "grab" }}
      />
    </div>
  );
};
