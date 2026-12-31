"use client";
/**
 * 曼荼羅の画面。渡された木（Mandara）と視点（Viewpoint）を描き、手つきを言葉にして返す。
 *
 * ★ DOM は平ら。泡は木の深さに関係なく、同じ親（.bl-mn）の直下に並ぶ。
 * ★ 毎フレーム書くのは泡 1 つにつき transform 1 行。React は木が変わったときだけ描き直す。
 * ★ 動きは、行き先の割り付けを先に解き、見えていた割り付けからそこへ形を寄せる（mixPlacements）。落ち着いたら rAF は止まる。
 */
import { type FC, Fragment, type ReactNode, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  type Cell, type Mandara, type NaturalSize, type Placement, type Rect, type Tracks, type Viewpoint, type WindTarget,
  type ObjectAt, LAYOUT, applyWind, aroundCellRect, bandPath, cellAtPoint, cellOf, cellRect, colOf, directionOfDigit, layOut, mixPlacements, rowOf, easeSlip, shiftPlacements,
  type Point, type SpotBox, NEEDLE, placeSpots, targetTracks, touches, windTarget,
} from '@bublys-org/bubble-mandara';
import { type MandaraSkin, mandaraCss } from './mandara-css.js';
import { type KeyPop, MandaraStarMap } from './MandaraStarMap.js';
import { SlipRipples } from './slipRipples.js';
import { TieThreads } from './tieThreads.js';

export type MandaraMode = 'use' | 'wind' | 'needle';

export type MandaraFieldProps = {
  mandara: Mandara;
  viewpoint: Viewpoint;
  mode: MandaraMode;
  skin?: MandaraSkin;
  /** 泡の中身。id と url が同じ間は描き直さない */
  renderBubble: (id: string, slots: BubbleSlots) => ReactNode;
  titleOf: (id: string) => string;
  /** 泡の角に付く印（OS が URL に付けたもの ── いまはコメント）。何を付けるかは外から渡す */
  renderMark?: (url: string) => ReactNode;
  /** 中身の自前の大きさ（グループは null）。`grow` は広い所で箱ごと広がる中身 */
  sizeOf: (id: string) => NaturalSize | null;
  onViewpoint: (v: Viewpoint) => void;
  onMandara: (m: Mandara) => void;
  onMode: (m: MandaraMode) => void;
  onSkin?: (s: MandaraSkin) => void;
  /** 泡を閉じる（×・針・Delete）。配下の泡も一緒に閉じる。keepChildren は Shift を押していたとき（子は残す） */
  onClose: (id: string, keepChildren: boolean) => void;
  /** 右下の角を引いて、泡の大きさを決めた（中身の px） */
  onResize?: (id: string, size: { w: number; h: number }) => void;
  /** 外から掴んできたもの（HTML5 のドラッグ）を、泡 `hostId` のマスへ落とした */
  onDropData?: (data: DataTransfer, cell: Cell, hostId: string) => void;
  /** 受け取れる種類か（dragover では中身を読めないので、種類の名前だけで決める）。無ければ何でも受ける */
  canDrop?: (types: readonly string[]) => boolean;
  /** テンキーの小窓・パンくず・道具を出すか */
  hud?: boolean;
  /** 押した点を指の下に留める（スリップ）か。既定は留める */
  slip?: boolean;
  /** 道具の ⚙ を押した：設定の泡を開く。無ければ ⚙ を出さない */
  onSettings?: () => void;
};

const CSS = mandaraCss();
/**
 * 押すと泡を開きうる物の印。名乗るだけで何も開かない場所（勤務表のセルなど）は、
 * 泡を浮かせる中心にも、泡がふくらむ元にもしない（bubbles-ui の `OPENING_URL_SELECTOR` と同じ）
 */
const OPENING_URL = '[data-url]:not([data-url-address-only])';
const OUTER: Cell[] = [1, 2, 3, 4, 6, 7, 8, 9];
/** 物から泡がふくらんで開くのにかける時間（ms） */
/** 指で影を縮めるとき、泡が指の行き先へ追いつく時定数 */
const FOLLOW_MS = 110;
/** 指が泡から外れて、本来の位置へぽーんと戻る長さ */
const HOME_MS = 450;
/** 割り付けを寄せる長さ */
const MORPH_MS = 380;
/** 押してから割り付けが動くまでが、この間・この近さなら「押したから動いた」とみなす（ダブルクリックで開くぶんの間を見込む） */
const PRESS_FRESH_MS = 600;
const PRESS_NEAR = 8;
/** 針の印が親から子へ伝わるのに掛ける時間（1 段ぶん）。鎖が伸びきるのと、子が「はじける直前」になるのを合わせる */
const CHAIN_MS = 150;
const ZOOM_MS = 420;
/** 広がりきった殻が薄れて、泡に替わるまで（ms） */
const ZOOM_FADE_MS = 260;
/**
 * 2 つの輪のあいだに張ったシャボン膜（カテノイド r = a·cosh(z/a)）の、くびれの細さ u = a/R。
 * k は輪の間隔の半分 ÷ 輪の半径 R。近いほど 1（まっすぐ）、離れるほど細る。限界（k ≈ 0.663、u ≈ 0.552）を越えると
 * 本物の膜は弾けるので、限界のくびれのまま止める
 */
const CATENOID_X = 1.19968;                          // x·tanh x = 1 の解（u·cosh(k/u) がいちばん小さくなる所は u = k/X）
/** 限界の k（≈ 0.663）。これより離れると、本物の膜は弾ける */
export const CATENOID_LIMIT = CATENOID_X / Math.cosh(CATENOID_X);
export function catenoidWaist(k: number): number {
  const X = CATENOID_X;
  const kk = Math.min(Math.max(k, 0), CATENOID_LIMIT);
  if (kk < 1e-6) return 1;
  let lo = kk / X, hi = 1;                 // 安定な（太いほうの）解は、この間
  for (let n = 0; n < 40; n++) {
    const m = (lo + hi) / 2;
    if (m * Math.cosh(kk / m) < 1) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/**
 * スリップの膜：四角い枠でシャボン玉を作ったときのように、本来の位置 home の枠（九枡の真ん中の穴）から、
 * 今の箱 now の枠まで張った膜。膜は、2 つの枠の**対応する角どうし**を結ぶ線（稜線）でつながる。
 * - film：膜の外形。ずれの向きに対していちばん外側の 2 本の稜線を縁にし、今の箱の前の側と、本来の枠の後ろの側で閉じる
 * - ridges：残りの 2 本の稜線（真ん中の線）
 * 稜線の形は、自然の法則どおり**カテノイド**：首の軸（2 つの枠の中心を結ぶ線）からの離れを、cosh の形で縮める。
 * 枠が近いうちはほぼまっすぐで、離れるほど真ん中がくびれる。角は丸めない
 */
export function soapFilm(home: Rect, now: Rect): { film: string; ridges: string } {
  const f = (n: number) => n.toFixed(1);
  const corners = (r: Rect): Point[] => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
  const H = corners(home), N = corners(now);
  const ax = home.x + home.w / 2, ay = home.y + home.h / 2, bx = now.x + now.w / 2, by = now.y + now.h / 2;
  const vx = bx - ax, vy = by - ay, len = Math.hypot(vx, vy);
  if (len < 1) return { film: '', ridges: '' };
  const dx = vx / len, dy = vy / len, nx = -dy, ny = dx;
  /** 角 i の、首の軸からの横のずれ（左右どちら側か） */
  const side = (i: number) => (H[i].x - ax) * nx + (H[i].y - ay) * ny;
  const order = [0, 1, 2, 3].sort((i, j) => side(i) - side(j));
  const A = order[3], B = order[0];
  // 膜の半径 R（いちばん外側の 2 本の稜線のあいだの半分）と、輪の間隔の半分 len/2 から、くびれの細さ u を出す
  const R = Math.max(1, (side(A) - side(B)) / 2);
  // 限界より離れたら、限界の形のまま引き伸ばす（膜は弾けずに、いちばんくびれた形で残る）
  // 膜が張るのは、2 つの枠の**向かい合う面のあいだ**（本来の枠のいちばん前 z0 から、今の箱のいちばん後ろ z1 まで）
  const along = (p: Point) => (p.x - ax) * dx + (p.y - ay) * dy;
  const z0 = Math.max(...H.map(along)), z1 = Math.min(...N.map(along)), gap = z1 - z0;
  const k = gap <= 0 ? 0 : Math.min(gap / 2 / R, CATENOID_LIMIT);
  const u = catenoidWaist(k);
  /** 稜線 i を、t = 0（home）→ 1（now）、または逆向きにたどる点列。軸からの離れを u·cosh(…) 倍に縮める */
  const SAMPLES = 20;
  const ridge = (i: number, reverse: boolean) => {
    let d = '';
    for (let s = 1; s <= SAMPLES; s++) {
      const t = reverse ? 1 - s / SAMPLES : s / SAMPLES;
      const x0 = H[i].x + (N[i].x - H[i].x) * t, y0 = H[i].y + (N[i].y - H[i].y) * t;
      const o = (x0 - ax) * nx + (y0 - ay) * ny;                       // 軸からの離れ
      // くびれは**首の軸に沿った位置**で決める（稜線ごとの進み具合 t で決めると、まっすぐ横・縦にずれたとき、
      // 同じ線に重なるはずの 2 本の稜線がずれて、真ん中の線が膜の外へはみ出す）。枠に掛かっている所は、くびれない
      const z = gap <= 0 ? 0 : Math.min(1, Math.max(0, (along({ x: x0, y: y0 }) - z0) / gap));
      const r = u >= 1 ? 1 : Math.min(1, u * Math.cosh(((z - 0.5) * 2 * k) / u)); // 枠の中心で 1、真ん中で u
      d += `L${f(x0 - nx * o * (1 - r))} ${f(y0 - ny * o * (1 - r))}`;
    }
    return d;
  };
  /** 枠の角 A から B へ、前（先）の側か後ろの側を回る道（A・B は含まない途中の角） */
  const around = (P: Point[], from: number, to: number, front: boolean) => {
    const walk = (step: 1 | 3) => { const out: number[] = []; for (let i = (from + step) % 4; i !== to; i = (i + step) % 4) out.push(i); return out; };
    const ahead = (ids: number[]) => {
      const pts = ids.length ? ids.map((i) => P[i]) : [{ x: (P[from].x + P[to].x) / 2, y: (P[from].y + P[to].y) / 2 }];
      return pts.reduce((a, p) => a + p.x * dx + p.y * dy, 0) / pts.length;
    };
    const w1 = walk(1), w3 = walk(3);
    return (ahead(w1) > ahead(w3)) === front ? w1 : w3;
  };
  let film = `M${f(H[A].x)} ${f(H[A].y)}` + ridge(A, false);
  for (const i of around(N, A, B, true)) film += `L${f(N[i].x)} ${f(N[i].y)}`;
  film += `L${f(N[B].x)} ${f(N[B].y)}` + ridge(B, true);
  for (const i of around(H, B, A, false)) film += `L${f(H[i].x)} ${f(H[i].y)}`;
  const ridges = [0, 1, 2, 3].filter((i) => i !== A && i !== B)
    .map((i) => `M${f(H[i].x)} ${f(H[i].y)}` + ridge(i, false)).join('');
  return { film: film + 'Z', ridges };
}

/**
 * 曼荼羅九枡の形：4 本の縦線 xs と 4 本の横線 ys（外・泡の左/上・泡の右/下・外）から、まわりの 8 枡と外の輪郭を出す。
 * 外の角だけを丸め（角の枡の大きさまで）、外の辺のうち上下左右の枡の所だけ、ほんのわずかにふくらませる。
 */
export function masuShape(xs: readonly number[], ys: readonly number[]): {
  cells: Map<Cell, { d: string; x: number; y: number }>; outline: string; grooves: { dark: string; light: string };
} {
  const f = (n: number) => n.toFixed(1);
  const R = Math.max(0, Math.min(MASU.round, xs[1] - xs[0], xs[3] - xs[2], ys[1] - ys[0], ys[3] - ys[2]));
  /** 外の辺：ほんのわずかにふくらむ弧（ふくらみが無ければ直線）。時計回りに進むと外へふくらむ */
  const side = (len: number, tx: number, ty: number) => {
    const b = Math.min(MASU.bulgeMax, len * MASU.bulge);
    if (b < 0.5) return `L${f(tx)} ${f(ty)}`;
    const r = f((len * len / 4 + b * b) / (2 * b));
    return `A${r} ${r} 0 0 1 ${f(tx)} ${f(ty)}`;
  };
  const arc = (tx: number, ty: number) => (R > 0 ? `A${R} ${R} 0 0 1 ${f(tx)} ${f(ty)}` : `L${f(tx)} ${f(ty)}`);
  const W = xs[2] - xs[1], H = ys[2] - ys[1];
  const cells = new Map<Cell, { d: string; x: number; y: number }>();
  for (const c of OUTER) {
    const col = colOf(c), row = rowOf(c);
    const l = xs[col], r = xs[col + 1], t = ys[row], b = ys[row + 1];
    const label = { x: (l + r) / 2, y: (t + b) / 2 };
    let d: string;
    if (col === 1) {                                          // 上・下の枡：外の辺だけふくらむ
      d = row === 0 ? `M${f(l)} ${f(b)}V${f(t)}${side(W, r, t)}V${f(b)}Z` : `M${f(r)} ${f(t)}V${f(b)}${side(W, l, b)}V${f(t)}Z`;
    } else if (row === 1) {                                   // 左・右の枡
      d = col === 2 ? `M${f(l)} ${f(t)}H${f(r)}${side(H, r, b)}H${f(l)}Z` : `M${f(r)} ${f(b)}H${f(l)}${side(H, l, t)}H${f(r)}Z`;
    } else if (col === 0 && row === 0) d = `M${f(r)} ${f(b)}H${f(l)}V${f(t + R)}${arc(l + R, t)}H${f(r)}Z`;
    else if (col === 2 && row === 0) d = `M${f(l)} ${f(b)}V${f(t)}H${f(r - R)}${arc(r, t + R)}V${f(b)}Z`;
    else if (col === 2 && row === 2) d = `M${f(l)} ${f(t)}H${f(r)}V${f(b - R)}${arc(r - R, b)}H${f(l)}Z`;
    else d = `M${f(r)} ${f(t)}V${f(b)}H${f(l + R)}${arc(l, b - R)}V${f(t)}Z`;
    cells.set(c, { d, ...label });
  }
  const [a, p, q, z] = xs, [u, g, h, w] = ys;
  const outline = `M${f(p)} ${f(u)}${side(W, q, u)}H${f(z - R)}${arc(z, u + R)}V${f(g)}`
    + `${side(H, z, h)}V${f(w - R)}${arc(z - R, w)}H${f(q)}`
    + `${side(W, p, w)}H${f(a + R)}${arc(a, w - R)}V${f(h)}`
    + `${side(H, a, g)}V${f(u + R)}${arc(a + R, u)}Z`;
  /**
   * 溝：区切りの棒は、ガラスに刻んだ溝。左上から光が当たる ── 溝の左・上の壁は暗く、右・下の壁は明るい（1px ずつ）。
   * 真ん中の泡の縁に沿う半分は泡の枠線が受け持つ（泡の左・上の枠は明るく、右・下の枠は暗い）。ここで描くのは九枡の側だけ
   */
  const V = (x: number, a: number, b: number) => `M${f(x)} ${f(a)}V${f(b)}`;
  const Hz = (y: number, a: number, b: number) => `M${f(a)} ${f(y)}H${f(b)}`;
  const dark = V(p - 0.5, u, w) + Hz(g - 0.5, a, z)                                   // 泡の左・上：外側の暗い壁はずっと
    + V(q - 0.5, u, g) + V(q - 0.5, h, w) + Hz(h - 0.5, a, p) + Hz(h - 0.5, q, z);     // 泡の右・下：泡の外の所だけ（泡の中は泡の枠）
  const light = V(q + 0.5, u, w) + Hz(h + 0.5, a, z)
    + V(p + 0.5, u, g) + V(p + 0.5, h, w) + Hz(g + 0.5, a, p) + Hz(g + 0.5, q, z);
  return { cells, outline, grooves: { dark, light } };
}

/**
 * 曼荼羅九枡のまわりの枡（画面の px）：縁の厚み（角の枡はこの正方形 ── 数字が余裕をもって入る）・外の角の丸み・
 * 上下左右の枡のふくらみ（辺の長さに対する割合と上限。ほんのわずか）
 */
/** 九枡の縁：今いる泡は thick、カーソルが指している泡は sel、ふだんは rest（泡のあいだの隙間に収まる細さ） */
const MASU = { thick: 24, sel: 9, rest: 4, round: 14, bulge: 0.004, bulgeMax: 3 } as const;
/** 包み（泡）を、9 マスの縁からどれだけ内へ入れるか */
const WRAP_INSET = 2;

/** 要素の画面の矩形。箱を持たない要素（`display: contents` の印）は、子の矩形を合わせる */
const rectOfEl = (el: Element): DOMRect | null => {
  if (getComputedStyle(el).display !== 'contents') return el.getBoundingClientRect();
  const rs = Array.from(el.children).map((c) => c.getBoundingClientRect()).filter((r) => r.width || r.height);
  if (!rs.length) return null;
  const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
  return new DOMRect(l, t, Math.max(...rs.map((r) => r.right)) - l, Math.max(...rs.map((r) => r.bottom)) - t);
};

/** 中身がヘッダー・フッターへ部品を差し込む先。器が用意しない所は null（中身はその場に描く） */
export type BubbleSlots = { header: HTMLElement | null; footer: HTMLElement | null };

type RenderBubble = (id: string, slots: BubbleSlots) => ReactNode;

const Body = memo(function Body({ id, render, slots }: { id: string; url: string; render: RenderBubble; slots: BubbleSlots }) {
  return <>{render(id, slots)}</>;
}, (a, b) => a.id === b.id && a.url === b.url && a.slots === b.slots);

/**
 * 泡 1 つの器。
 * - ヘッダー：箱のすぐ上の外。`[掴む印][題名][×]`。題名は中身が差し替えられる。掴めば動かせる
 * - フッター：箱の下端。中身が差し込んだときだけ出る（中身と一緒に送られない）
 */
const BubbleChrome: FC<{
  id: string; url: string; title: string; hasHeader: boolean; resizable: boolean; render: RenderBubble;
  /** 中身がヘッダーに差し込んだ題名を知らせる（道筋・テンキーの名前に使う） */
  onTitle?: (id: string, title: string) => void;
  mark?: ReactNode;
}> = ({ id, url, title, hasHeader, resizable, render, onTitle, mark }) => {
  const [header, setHeader] = useState<HTMLElement | null>(null);
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const slots = useMemo(() => ({ header, footer }), [header, footer]);
  /**
   * 中身がヘッダーに差し込んだ題名（の文字）。読めないほど小さい泡（lite）でも中身は描かれていて
   * 差し込みも生きているので、名札にはこれを出す。差し込みが無ければ既定の題名（titleOf）
   */
  const [slotTitle, setSlotTitle] = useState('');
  useEffect(() => {
    if (!header) return;
    const read = () => {
      const text = header.textContent?.trim() ?? '';
      setSlotTitle(text);
      onTitle?.(id, text);
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(header, { childList: true, subtree: true, characterData: true });
    return () => watch.disconnect();
  }, [header, id, onTitle]);
  return (
    <>
      <div className="bl-mn-body">
        <div className="bl-mn-content"><Body id={id} url={url} render={render} slots={slots} /></div>
        <div className="bl-mn-footer" ref={setFooter} />
      </div>
      <div className="bl-mn-film" />
      <div className="bl-mn-tag">{slotTitle || title}</div>
      {hasHeader && (
        <div className="bl-mn-header" title="掴んで動かす">
          <span className="bl-mn-header-name">{title}</span>
          <div className="bl-mn-header-slot" ref={setHeader} />
          <button className="bl-mn-hold" title="寄せ留め・外す（寄せ留めた泡は膜が開いたまま、いまの大きさより縮まない。泡を引いて、同じ席の中で離しても留まる。もう一度やれば外れる）">
            <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true">
              <path d="M6 1.5h4l-.6 4.2 2.6 2.3H4l2.6-2.3zM8 8v6.5" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </button>
          <button className="bl-mn-x" title="閉じる（中の泡も一緒に。Shift で子は残す。押したまま引くと針）">×</button>
        </div>
      )}
      {resizable && <div className="bl-mn-size" title="引いて大きさを変える" />}
      {mark && <div className="bl-mn-marks">{mark}</div>}
    </>
  );
};

type Press =
  /** `fromUse`：使っている時間に引き始めた（並べる時間は、この引きで始まった） */
  /** `strayed`：引いている間に、一度でも自分の席の外へ出た（出ていなければ、離したときに寄せ留めになる） */
  | { kind: 'film'; id: string; sx: number; sy: number; gx: number; gy: number; moved: boolean; strayed: boolean; fromUse: boolean }
  | { kind: 'x'; id: string; sx: number; sy: number }
  | { kind: 'needle'; fromX: boolean; inside: Set<string>; last: Point | null; trail: Point[] }
  | { kind: 'size'; id: string; sx: number; sy: number; w: number; h: number; scale: number }
  | { kind: 'bg' };

export const MandaraField: FC<MandaraFieldProps> = (props) => {
  const { mandara, viewpoint, mode, skin = 'bubble', renderBubble, titleOf, hud = true } = props;
  const P = useRef(props);
  P.current = props;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const els = useRef(new Map<string, HTMLDivElement>());
  const groupEls = useRef(new Map<string, HTMLDivElement>());
  /** 子を持つ泡の「包み」（自分と子の 9 マスを、うっすら 1 つに囲む） */
  const wrapEls = useRef(new Map<string, HTMLDivElement>());
  const ringRef = useRef<HTMLDivElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  /** 針の急所を描く入れ物 */
  const spotsRef = useRef<HTMLDivElement | null>(null);
  const dropRef = useRef<HTMLDivElement | null>(null);
  /** 曼荼羅九枡（今いる泡のまわりに、8 つの枡を描く） */
  const masuEls = useRef(new Map<string, SVGSVGElement>());
  /** 泡の表面（玉の膜）：閉じた泡の九枡まるごとに 1 枚かぶせる */
  const sheetEls = useRef(new Map<string, HTMLDivElement>());
  /** 数字を押したのと同じこと（キーと九枡で同じ道を通す） */
  const pressCell = useRef<(cell: number) => void>(() => { /* 入力の useEffect が差し替える */ });
  /**
   * 運ばれてきた物の受け口（入力の useEffect が差し替える）。React の props で受ける ── 中身（React）が先に受け、
   * 使わなかったものだけが海へ上がってくる。DOM に直に付けると、React の中身より先に海が受けてしまう
   */
  const dnd = useRef<{ over: (e: DragEvent) => void; drop: (e: DragEvent) => void } | null>(null);
  const bandEls = useRef(new Map<string, SVGSVGElement>());
  /** デバッグ用：親子の関係を重ねて見せる */
  const debugRef = useRef<SVGSVGElement | null>(null);
  const slipRef = useRef<SVGSVGElement | null>(null);
  const rippleRef = useRef<HTMLCanvasElement | null>(null);
  /** 空間スリップの波紋。海の描画とは別に、自分でコマを回す */
  const ripplesRef = useRef<SlipRipples | null>(null);
  const ripples = useRef({
    setSlip: (v: { x: number; y: number }) => ripplesRef.current?.setSlip(v),
    pointerMoved: (at: { x: number; y: number }, by: { x: number; y: number }) => ripplesRef.current?.pointerMoved(at, by),
  }).current;
  useEffect(() => {
    if (!rippleRef.current) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = new SlipRipples(rippleRef.current, still);
    ripplesRef.current = r;
    return () => { r.dispose(); ripplesRef.current = null; };
  }, []);
  /** 泡をまたぐ糸（決まり 85）。海の描画が毎コマ知らせる */
  const tiesRef = useRef<TieThreads | null>(null);
  useEffect(() => {
    if (!stageRef.current) return;
    const t = new TieThreads(stageRef.current);
    tiesRef.current = t;
    return () => { t.dispose(); tiesRef.current = null; };
  }, []);
  const [debug, setDebug] = useState(false);
  // 地図の見え方（平ら／立体）。見え方の好みなので、この端末に覚えておく
  const [solidMap, setSolidMap] = useState(() => { try { return localStorage.getItem('bl-mn-map-solid') === '1'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem('bl-mn-map-solid', solidMap ? '1' : '0'); } catch { /* 覚えられなくても動く */ } }, [solidMap]);
  /** 最後に押したキーで起きたこと（地図にぽわんと出す） */
  const [keyPop, setKeyPop] = useState<KeyPop | null>(null);
  const debugOn = useRef(false);
  debugOn.current = debug;

  /** 描画ループが持つ、React の外の状態 */
  const S = useRef({
    tracks: new Map<string, Tracks>(),
    targets: new Map<string, Tracks>(),
    placements: new Map<string, Placement>(),
    screen: new Map<string, { x: number; y: number }>(),
    /** 前のコマで、どの親のどのマスにいたか。席が替わった泡は、見えていた所から滑ってくる */
    seat: new Map<string, string>(),
    /** 掴んでいた泡を離した直後（席が同じでも、掴んでいた所から滑らせる） */
    released: null as string | null,
    /** 最後に DOM へ書いた箱の大きさ */
    /** 最後に書いた箱の大きさと、そのときの中身の自前の大きさ（nw×nh） */
    laid: new Map<string, { w: number; h: number; nw: number; nh: number }>(),
    /** 比が落ち着いているか（落ち着いたコマでだけ、箱の大きさを書く） */
    still: true,
    settle: new Map<string, { ox: number; oy: number }>(),
    pan: null as { x: number; y: number } | null,
    drag: null as { id: string; x: number; y: number; target: WindTarget | null } | null,
    /** 角を引いている最中の大きさ（離すまでは木に書かない） */
    sizing: null as { id: string; w: number; h: number } | null,
    hover: null as string | null,
    /** 針の先（海の座標）。急所は、針に近い所に出る */
    pointer: { x: 0, y: 0 } as Point,
    /** 外から物を掴んできている最中（今いる泡の空きマスを、落とし先として開ける） */
    carrying: false,
    /** 針の急所：泡の箱の中の比（一度出たら泡に貼り付く）と、いま画面のどこにあるか */
    spots: new Map<string, { fx: number; fy: number }>(),
    spotAt: new Map<string, Point>(),
    /** 針が通って、消す印の付いた泡（針を離すまでは消さない。もう 1 度通れば外れる） */
    doom: new Set<string>(),
    rect: { x: 0, y: 0, w: 0, h: 0 } as Rect,
    /** 物からふくらんで開いている最中の泡：殻・物の写し・物の矩形・始めた時刻 */
    zooms: new Map<string, { el: HTMLElement; face: HTMLElement; from: Rect; t0: number }>(),
    rims: new Map<string, number[]>(), rimT: 0,
    /**
     * 寄せている最中の動き：行き先の割り振り（targets）が変わった時刻と、そのとき見えていた割り付け。
     * 行き先の割り付けは毎コマ行き先の割り振りで解き（中身の大きさが変わっても追える）、見えていた所から寄せる
     */
    morph: { targets: null as Map<string, Tracks> | null, from: new Map<string, Placement>(), t0: 0, e: 1 },
    /** 泡を最後に押した所：泡・中身の中の点（中身の px）・画面の点・時刻 */
    pressed: null as { id: string; lx: number; ly: number; sx: number; sy: number; t: number } | null,
    /**
     * 押した点を指の下に留める：泡を押して、それでその泡に入る・膜が開く・大きくなるなどして割り付けが動いても、
     * 押した点（その泡の中身の中の点）がずっと押した画面の点にあるよう、**空間をまるごと**ずらす（空間スリップ）。
     * 泡どうしの位置の関係は変えない。本来の位置へは、指が動いたぶんだけ戻る（向きは問わない。止まっていれば進まない）。キーで視点を送っても戻る。
     * 押して**別の泡が開いた**（一覧から詳細を開いた）ときは留めない ── 関心は新しい泡へ移るので、押した泡が指についてくるのはかえって邪魔
     */
    slip: null as { id: string; lx: number; ly: number; sx: number; sy: number; tx?: number; ty?: number; t?: number; back?: boolean;
      /** 指が泡から外れて、本来の位置へぽーんと戻っている最中：始めた時刻と、そのときのずれ */
      home?: { t0: number; dx: number; dy: number } } | null,
    /** 押した点を指の下に留めるために、いまずらしている量 */
    slipBy: { dx: 0, dy: 0 },
    /** ずらす前の割り付け（寄せの出発点に使う。見えているのは、これを slipBy だけずらした s.placements） */
    unslipped: new Map<string, Placement>(),
    /** いま描いている九枡の線（縦 4 本・横 4 本）。運んできた物を受けるのも、この線で決める */
    grids: new Map<string, Pick<Placement, 'xs' | 'ys'>>(),
    raf: 0, last: 0,
  });

  const kick = useRef(() => { /* 下で差し替える */ });
  /** 新しく開いた泡を、開いた元の物からふくらませる（描画の useEffect が差し替える） */
  const bloom = useRef((_ids: readonly string[]) => { /* 下で差し替える */ });
  /** 前の木にいた泡（新しく開いた泡を見分ける） */
  const knownIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    const s = S.current;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const put = (el: HTMLElement, r: Rect, inset = 0) => {
      el.style.transform = `translate(${r.x + inset}px,${r.y + inset}px)`;
      el.style.width = `${Math.max(0, r.w - 2 * inset)}px`;
      el.style.height = `${Math.max(0, r.h - 2 * inset)}px`;
    };
    /**
     * 泡の中身の中の物（ObjectView の印 `data-url`）の矩形を測る。中身の箱の左上からの、中身の px（縮尺を割り戻す）。
     * 見つからない（送って見えなくなった・描き直し中）ときは、最後に測った所を使う。
     */
    const objectSeen = new Map<string, Rect>();
    const objectRectOf = (bubbleId: string, url: string): Rect | null => {
      const key = `${bubbleId}\u0000${url}`;
      const body = els.current.get(bubbleId)?.querySelector<HTMLElement>(':scope > .bl-mn-body');
      const el = body?.querySelector(`[data-url="${window.CSS.escape(url)}"]`);
      const r = el ? rectOfEl(el) : null;
      if (body && r && body.offsetWidth > 0) {
        const br = body.getBoundingClientRect(), k = br.width / body.offsetWidth || 1;
        const rect = { x: (r.left - br.left) / k, y: (r.top - br.top) / k, w: r.width / k, h: r.height / k };
        objectSeen.set(key, rect);
        return rect;
      }
      return objectSeen.get(key) ?? null;
    };
    /**
     * デバッグ：木の形を絵で見せる（字は最小限）。
     * - 包含：子を持つ泡は、その 9 マスの範囲を枠で囲み、中に 3×3 の線を薄く引く（枠が入れ子になる。色は深さ）
     * - 親→子：親の箱の、子のいる側の辺から、子の箱へ曲線の矢印
     * - マス：子の箱の左上に、座っているマスの番号を丸で。物のまわりに浮く泡は ◎、中心の物を点線で囲み、物から点線の矢印
     */
    const drawDebug = (m: Mandara, placements: ReadonlyMap<string, Placement>) => {
      const svg = debugRef.current;
      if (!svg) return;
      if (!debugOn.current) { if (svg.innerHTML) svg.innerHTML = ''; return; }
      const depth = (id: string) => m.ancestorsOf(id).length - 1;
      const col = (id: string, a = 1) => `hsl(${(depth(id) * 72 + 200) % 360} 80% 45% / ${a})`;
      /** 泡の箱（中身を持たない泡は、中の泡のまとまり） */
      const boxOf = (id: string): Rect | null => {
        const p = placements.get(id);
        if (!p?.visible) return null;
        const at = s.screen.get(id);
        if (p.box) return { x: at?.x ?? p.box.x, y: at?.y ?? p.box.y, w: p.box.w, h: p.box.h };
        return { x: p.xs[0], y: p.ys[0], w: p.xs[3] - p.xs[0], h: p.ys[3] - p.ys[0] };
      };
      /** 箱の辺の真ん中（向き：-1 左・上／0 真ん中／1 右・下） */
      const side = (r: Rect, dx: number, dy: number) => ({
        x: r.x + r.w / 2 + (dx * r.w) / 2, y: r.y + r.h / 2 + (dy * r.h) / 2,
      });
      let frames = '', arrows = '', marks = '';
      // 包含：深い順に重ねると浅い枠が下になる。浅い順に描く
      const parents = m.all().filter((b) => m.childrenOf(b.id).length > 0).sort((a, b) => depth(a.id) - depth(b.id));
      for (const b of parents) {
        const p = placements.get(b.id);
        if (!p?.visible) continue;
        const x0 = p.xs[0], x3 = p.xs[3], y0 = p.ys[0], y3 = p.ys[3];
        if (x3 - x0 < 8 || y3 - y0 < 8) continue;
        frames += `<rect x="${x0}" y="${y0}" width="${x3 - x0}" height="${y3 - y0}" rx="14" fill="${col(b.id, 0.05)}" stroke="${col(b.id, 0.9)}" stroke-width="2.5"/>`
          + `<path d="M${p.xs[1]} ${y0}V${y3}M${p.xs[2]} ${y0}V${y3}M${x0} ${p.ys[1]}H${x3}M${x0} ${p.ys[2]}H${x3}" stroke="${col(b.id, 0.35)}" stroke-width="1" stroke-dasharray="3 5"/>`;
      }
      for (const b of m.all()) {
        if (!b.parentId) continue;
        const me = boxOf(b.id), parent = boxOf(b.parentId);
        if (!me || !parent) continue;
        const c = col(b.id);
        const obj = b.center ? placements.get(b.parentId)?.objects?.get(b.center) : undefined;
        if (obj) {
          // 物のまわり：物を点線で囲み、物から泡へ点線の矢印
          marks += `<rect x="${obj.x - 3}" y="${obj.y - 3}" width="${obj.w + 6}" height="${obj.h + 6}" rx="6" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="5 4"/>`;
          // 物の真ん中から、泡の内側（物に向いた辺から少し入った所）へ。隣り合っていても短くならない
          const a = { x: obj.x + obj.w / 2, y: obj.y + obj.h / 2 };
          const z = { x: me.x + me.w * 0.3, y: me.y + Math.min(me.h * 0.3, 60) };
          const d = `M${a.x} ${a.y}Q${a.x} ${z.y} ${z.x} ${z.y}`;
          arrows += `<path d="${d}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>`
            + `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="8 5" marker-end="url(#bl-mn-dbg-arrow)"/>`;
        } else if (m.get(b.parentId).hasSelf) {
          /**
           * 泡のまわり：親の箱の内側（子のいる側へ寄った所）から、子の箱の内側へ（中身を持たない親は、枠だけで包含が見える）。
           * 端を辺ではなく箱の内側に置くので、泡が隣り合っていても矢印は短くならない。
           */
          const dx = colOf(b.cell) - 1, dy = rowOf(b.cell) - 1;
          const inset = 0.45;   // 箱の真ん中から辺までの、この割合の所に端を置く
          const a = side(parent, dx * inset, dy * inset), z = side(me, -dx * inset, -dy * inset);
          const len = Math.hypot(z.x - a.x, z.y - a.y) || 1;
          const off = Math.max(28, len * 0.18);   // 少し弧を描かせる（重なった直線にならないよう）
          const mx = (a.x + z.x) / 2 - ((z.y - a.y) / len) * off, my = (a.y + z.y) / 2 + ((z.x - a.x) / len) * off;
          const d = `M${a.x} ${a.y}Q${mx} ${my} ${z.x} ${z.y}`;
          arrows += `<path d="${d}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>`
            + `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" marker-end="url(#bl-mn-dbg-arrow)"/>`
            + `<circle cx="${a.x}" cy="${a.y}" r="5" fill="${c}" stroke="#fff" stroke-width="2"/>`;
        }
        // マスの番号（物のまわりは ◎）
        const label = obj ? '◎' : String(b.cell);
        marks += `<circle cx="${me.x + 2}" cy="${me.y + 2}" r="11" fill="${c}"/>`
          + `<text x="${me.x + 2}" y="${me.y + 6}" text-anchor="middle" fill="#fff">${label}</text>`;
      }
      const legend = `<g transform="translate(${s.rect.x + s.rect.w - 250},${s.rect.y + s.rect.h - 82})">`
        + `<rect width="244" height="78" rx="8" fill="#fff" fill-opacity=".92" stroke="#999"/>`
        + `<rect x="10" y="10" width="22" height="14" rx="4" fill="none" stroke="#555" stroke-width="2"/><text x="40" y="22" class="lg">枠＝含む（中に 3×3）</text>`
        + `<path d="M10 42Q21 34 32 42" fill="none" stroke="#555" stroke-width="2" marker-end="url(#bl-mn-dbg-arrow)"/><text x="40" y="46" class="lg">矢印＝親 → 子</text>`
        + `<circle cx="21" cy="64" r="8" fill="#555"/><text x="21" y="68" text-anchor="middle" fill="#fff">6</text><text x="40" y="69" class="lg">マス番号・◎＝物のそば（点線）</text></g>`;
      svg.innerHTML = `<defs><marker id="bl-mn-dbg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>${frames}${arrows}${marks}${legend}`;
    };
    /**
     * 曼荼羅九枡：泡（ヘッダー＋箱）が真ん中の枡。泡の 4 辺をそのまま延ばした平行な縦棒 2 本・横棒 2 本で、まわりを 8 つに区切る
     * ── 泡と 8 枡で、1 つの泡が 9 つに区切られた形。**どの泡もこの形**で、違うのは外側の線の位置（縁の厚み）だけ：
     * - ふだん：薄い縁。数字は無く、境はうっすら（9 つに区切れることを示唆するだけ。場所は取らない）
     * - 今いる泡（9 マスに泡を置ける・送れる状態）：縁が広がり、枡に数字が出る（場所は取らない。上に重ねて描くだけ）
     * - 運んでいる間（風・外からのドラッグ）：空きマスが落とし先として場所を取るので、外側の線はマスの外の縁まで
     * 縁の厚みは、行き先へ滑らかに寄せる（広がる・すぼむが目で追える）。寄せている途中なら true
     */
    const drawRims = (m: Mandara, v: Viewpoint, placements: Map<string, Placement>, carrying: boolean, cursorCell: Cell): boolean => {
      /**
       * カーソルが指している泡（5 なら今いる泡そのもの、まわりのマスならそこに座っている泡）は、その泡の九枡のまわり 8 枡をうっすら色づける。
       * 輪で囲まない ── 選んでいることも九枡で見せる。膜が開いている間は、中身を使っているので出さない
       */
      const selId = v.isOpen || v.isAroundObject ? null
        : cursorCell === 5 ? v.currentId : m.at(v.currentId, cursorCell)?.id ?? null;
      /** 九枡を広げる泡：今いる泡。運んでいる間は、空きマスが落とし先として開く泡（舞台）── 浮いた泡に居ても、開くのは舞台の枡 */
      const place = carrying ? m.stageOf(v.currentId) : v.currentId;
      const now = performance.now();
      const k = 1 - Math.exp(-Math.min(50, now - s.rimT) / 120);
      s.rimT = now;
      let easing = false;
      for (const b of m.all()) {
        const svg = masuEls.current.get(b.id), el = els.current.get(b.id);
        if (!svg) continue;
        /**
         * 九枡は場：割り付けが決めた本当の位置に置く。見かけだけ動かすとき（スリップ・席替えの滑り）に動くのは
         * 箱（中身とヘッダー）だけで、九枡は動かない ── まわりのマスには子の泡が乗っているので、場ごと動くと違和感がある。
         * ただし掴んで運んでいる泡は、九枡ごとついてくる（持ち主：運ぶのは泡そのもの）
         */
        const p = placements.get(b.id);
        const at = s.drag?.id === b.id ? s.screen.get(b.id) : p?.box ? { x: p.box.x, y: p.box.y } : undefined;
        const show = !!p?.visible && !!p.box && !!at && !p.lite && !s.zooms.has(b.id);
        el?.classList.toggle('is-masu', show);
        const sheet = sheetEls.current.get(b.id);
        if (!show || !p?.box || !at) {
          svg.style.display = 'none'; s.rims.delete(b.id); s.grids.delete(b.id);
          if (sheet) sheet.style.display = 'none';
          continue;
        }
        const focus = b.id === place && !m.isFloating(b.id) && s.drag?.id !== b.id && (carrying || P.current.mode === 'use');
        const head = b.parentId ? LAYOUT.header : 0;
        const x1 = at.x, y1 = at.y - head, x2 = at.x + p.box.w, y2 = at.y + p.box.h;
        const sel = b.id === selId;
        const T = focus ? MASU.thick : sel ? MASU.sel : MASU.rest;
        /**
         * 行き先：外へ出す幅（左・上・右・下）。
         * 子の泡が座っている向きは、マスの外の縁まで伸ばす ── 子の泡は、親の九枡の伸びた枡の上に乗って見える（見た目だけ。DOM では乗せない）。
         * 運んでいる間の今いる泡は、空きマスも落とし先なので、全部の向きをマスの外の縁まで
         */
        const reach = [false, false, false, false];
        for (const c of m.around(b.id, null)) {
          if (!placements.get(c.id)?.visible) continue;
          const col = colOf(c.cell), row = rowOf(c.cell);
          if (col === 0) reach[0] = true; if (col === 2) reach[2] = true;
          if (row === 0) reach[1] = true; if (row === 2) reach[3] = true;
        }
        if (focus && carrying) reach.fill(true);
        const out = [x1 - p.xs[0], y1 - p.ys[0], p.xs[3] - x2, p.ys[3] - y2];
        const goal = out.map((o, n) => (reach[n] ? Math.max(T, o) : T));
        // 九枡が子の泡まで受けるので、包み（子のまわりを囲む泡）は要らない
        const wrap = wrapEls.current.get(b.id);
        if (wrap) wrap.style.display = 'none';
        const was = s.rims.get(b.id) ?? [MASU.rest, MASU.rest, MASU.rest, MASU.rest];
        const rim = was.map((w, n) => {
          const d = goal[n] - w;
          if (Math.abs(d) < 0.3) return goal[n];
          easing = true;
          return w + d * k;
        });
        s.rims.set(b.id, rim);
        svg.style.display = '';
        // 泡のすぐ下（DOM で泡の直前にいる）
        svg.style.zIndex = el?.style.zIndex ?? '';
        svg.classList.toggle('focus', focus);
        svg.classList.toggle('sel', sel);
                svg.classList.toggle('carrying', focus && carrying);
        const xs = [x1 - rim[0], x1, x2, x2 + rim[2]] as const;
        const ys = [y1 - rim[1], y1, y2, y2 + rim[3]] as const;
        // 外の辺は、ふくらみのぶんまで枡のうち（masuShape）
        const swell = MASU.bulgeMax;
        s.grids.set(b.id, { xs: [xs[0] - swell, x1, x2, xs[3] + swell], ys: [ys[0] - swell, y1, y2, ys[3] + swell] });
        /**
         * 泡の表面：九枡まるごと（真ん中もまわりの 8 枡も）に 1 枚。膜が開いている泡では、はじけて消える。
         * 泡のすぐ上・子の泡の下（DOM で泡の直後にいる）── 子の泡は、自分の表面を自分で持つ
         */
        if (sheet) {
          sheet.style.display = '';
          sheet.style.zIndex = el?.style.zIndex ?? '';
          sheet.classList.toggle('is-open', !!el?.classList.contains('is-open'));
          put(sheet, { x: xs[0], y: ys[0], w: xs[3] - xs[0], h: ys[3] - ys[0] });
        }
        const key = [...xs, ...ys].map((n) => n.toFixed(1)).join(',');
        if (svg.dataset.key === key) continue;
        svg.dataset.key = key;
        const { cells, outline, grooves } = masuShape(xs, ys);
        for (const g of Array.from(svg.children)) {
          const cls = (g as SVGElement).classList;
          if (cls.contains('edge')) { g.setAttribute('d', outline); continue; }
          if (cls.contains('groove-d')) { g.setAttribute('d', grooves.dark); continue; }
          if (cls.contains('groove-l')) { g.setAttribute('d', grooves.light); continue; }
          const q = cells.get(Number((g as SVGElement).dataset.c) as Cell);
          if (!q) continue;
          g.firstElementChild?.setAttribute('d', q.d);
        }
      }
      return easing;
    };
    /**
     * 押した点を指の下に留めるずれ（s.slipBy）を、見えている割り付けから求める。泡を押して割り付けが動いたら、
     * 押した点が指の下に来るよう、**空間まるごと**を本来の位置からずらす（空間スリップ）。
     * 押した泡だけをずらすと、ただ全体を見たいだけのときにも泡が 1 つだけ動いて煩わしい ── 空間ごとなら泡どうしの関係は崩れない
     */
    const measureSlip = (placements: Map<string, Placement>) => {
      const a = s.slip;
      s.slipBy = { dx: 0, dy: 0 };
      if (!a) return;
      const box = placements.get(a.id)?.box;
      if (!box) { s.slip = null; return; }
      const dx = a.sx - (box.x + a.lx * box.scale), dy = a.sy - (box.y + a.ly * box.scale);
      // 本来の位置に戻りきった（指で影を縮めきった）：ずらしは終わり
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && a.back && !a.home) { s.slip = null; return; }
      s.slipBy = { dx, dy };
    };
    /**
     * ずれの影（❏）：押した点を指の下に留めるために泡を本来の位置からずらしている間、本来の位置に影の箱を置き、
     * 本来の位置と今の位置を角どうしでつないだ形（2 つの箱を囲む形）を泡の下に敷く ── 箱が押し出されたように見え、どれだけずれているかが分かる
     */
    const drawSlip = (m: Mandara, placements: Map<string, Placement>) => {
      const svg = slipRef.current;
      if (!svg) return;
      const a = s.slip, { dx, dy } = s.slipBy;
      const p = a ? placements.get(a.id) : undefined, at = a ? s.screen.get(a.id) : undefined;
      if (!a || !p?.box || !at || Math.hypot(dx, dy) < 1) { svg.style.display = 'none'; return; }
      const head = m.get(a.id).parentId && !p.lite ? LAYOUT.header : 0;
      // 本来の位置の枠は、九枡の真ん中の穴そのもの（ヘッダーまで含めた泡の形）
      const now: Rect = { x: at.x, y: at.y - head, w: p.box.w, h: p.box.h + head };
      const home: Rect = { ...now, x: now.x - dx, y: now.y - dy };
      svg.style.display = '';
      svg.style.zIndex = els.current.get(a.id)?.style.zIndex ?? '';
      const { film, ridges } = soapFilm(home, now);
      svg.querySelector('.film')?.setAttribute('d', film);
      for (const c of ['ridge-hl', 'ridge'] as const) svg.querySelector(`.${c}`)?.setAttribute('d', ridges);
    };
    /**
     * 物からふくらむ殻。まだふくらんでいる殻があれば true。
     * 泡そのものはマスが 0 から育つので、育っている途中の泡を追うと「縮んでから広がる」に見える。
     * なので殻は泡が**落ち着く先**へまっすぐ広がる。広がりきったら泡を出し、殻は薄れて消える
     * ── 泡は殻の中で育ちきるので、つなぎ目が見えない
     */
    const drawZooms = (m: Mandara, v: Viewpoint, placements: Map<string, Placement>, radius: number): boolean => {
      if (!s.zooms.size) return false;
      const now = performance.now();
      const goal = shiftPlacements(layOut(m, s.targets, s.rect, P.current.sizeOf, v.currentId, objectRectOf, v.heldFloors), s.slipBy.dx, s.slipBy.dy);
      const sr = stageRef.current;
      for (const [id, z] of s.zooms) {
        const el = els.current.get(id), g = m.has(id) ? goal.get(id) : undefined;
        const t = Math.min(1, (now - z.t0) / ZOOM_MS);
        // 広がりきったら、泡を出し、殻は薄れて消える（泡はまだ少し育っている途中なので、殻の中で育ちきるのが見える）
        const u = (now - z.t0 - ZOOM_MS) / ZOOM_FADE_MS;
        if (!el || !g?.box || !sr || u >= 1) {
          z.el.remove(); s.zooms.delete(id);
          el?.classList.remove('zooming');
          continue;
        }
        el.classList.toggle('zooming', t < 1);                  // 泡は、殻が広がりきるまで見せない
        z.el.style.opacity = String(t < 1 ? 1 : 1 - u);
        const head = m.get(id).parentId && !g.lite ? LAYOUT.header : 0;
        const to = { x: g.box.x, y: g.box.y - head, w: g.box.w, h: g.box.h + head };
        const e = 1 - Math.pow(1 - t, 3);                       // はじめ速く、着く所でゆっくり
        const lerp = (a: number, b: number) => a + (b - a) * e;
        const cw = lerp(z.from.w, to.w), ch = lerp(z.from.h, to.h);
        put(z.el, { x: lerp(z.from.x, to.x), y: lerp(z.from.y, to.y), w: cw, h: ch });
        z.el.style.borderRadius = `${lerp(6, radius * g.box.scale)}px`;
        z.el.style.zIndex = String(Math.max(Number(el.style.zIndex) || 0, 0) + 1);
        // 物の写しは真ん中に置いたまま、広がる前半で薄れる
        z.face.style.left = `${(cw - z.from.w) / 2}px`; z.face.style.top = `${(ch - z.from.h) / 2}px`;
        z.face.style.opacity = String(Math.max(0, 1 - t * 2.2));
      }
      return s.zooms.size > 0;
    };
    /** 描く。席替えの滑りを新しく始めたら true（もう 1 コマ要る） */
    const draw = (): boolean => {
      let started = false, resizing = false;
      const { mandara: m, viewpoint: v, sizeOf } = P.current;
      const sizing = s.sizing;
      const solved = layOut(
        m, s.tracks, s.rect, sizing ? (id) => (id === sizing.id ? { w: sizing.w, h: sizing.h } : sizeOf(id)) : sizeOf,
        v.currentId, objectRectOf, v.heldFloors,
      );
      // 押した点を指の下に留めるのは、寄せている途中の形にも掛ける（途中でも押した点が指から離れない）
      const unslipped = s.morph.e < 1 ? mixPlacements(s.morph.from, solved, s.morph.e) : solved;
      measureSlip(unslipped);
      // 空間スリップ：ずらすのは空間まるごと（泡どうしの位置の関係は変えない）。寄せの出発点は、ずらす前の割り付けで持つ
      s.unslipped = unslipped;
      const placements = shiftPlacements(unslipped, s.slipBy.dx, s.slipBy.dy);
      s.placements = placements;
      ripples.setSlip({ x: s.slipBy.dx, y: s.slipBy.dy });
      const cursorCell: Cell = s.pan ? cellOf(s.pan.x, s.pan.y) : v.cursor;
      // 膜が開いている泡（内の泡が開いている間は、その親も）
      const openIds = new Set(v.openIds(m));
      const depthOf = (id: string) => { let n = 0, f = m.floatRootOf(id); while (f?.parentId) { n++; f = m.floatRootOf(f.parentId); } return n; };
      const radius = parseFloat(stageRef.current ? getComputedStyle(stageRef.current).getPropertyValue('--bl-mn-radius') : '') || 0;
      const before = s.screen, seats = new Map<string, string>();
      s.screen = new Map();
      for (const b of m.all()) {
        const p = placements.get(b.id);
        const g = groupEls.current.get(b.id);
        if (g) {
          // 枠は中の泡のまとまりにぴったり（マス全体ではない）
          const hugged = p ? { x: p.xs[0], y: p.ys[0], w: p.xs[3] - p.xs[0], h: p.ys[3] - p.ys[0] } : null;
          if (p?.visible && hugged && Math.min(hugged.w, hugged.h) > 30) { g.style.display = ''; put(g, hugged, 3); }
          else g.style.display = 'none';
        }
        const wrap = wrapEls.current.get(b.id);
        if (wrap) {
          // 包みは、自分と子が座っている 9 マスにぴったり
          const hugged = p ? { x: p.xs[0], y: p.ys[0], w: p.xs[3] - p.xs[0], h: p.ys[3] - p.ys[0] } : null;
          if (p?.visible && hugged && Math.min(hugged.w, hugged.h) > 30) {
            wrap.style.display = ''; put(wrap, hugged, WRAP_INSET);
            // 角丸は中の板と同心：板の角丸（縮尺ぶん）＋ 板までの幅
            wrap.style.borderRadius = `${radius * (p.box?.scale ?? 1) + LAYOUT.gap - WRAP_INSET}px`;
          } else wrap.style.display = 'none';
        }
        const el = els.current.get(b.id);
        if (!el) continue;
        if (!p?.visible || !p.box) { el.style.display = 'none'; continue; }
        let { x, y } = p.box;
        const seat = `${b.parentId}:${b.cell}`, was = before.get(b.id);
        seats.set(b.id, seat);
        if (s.drag?.id === b.id) { x = s.drag.x; y = s.drag.y; }
        else {
          // 席が替わった（入れ替え・畳まれた・退いた・離された）：飛ばさず、前に見えていた所から滑らせる
          const prevSeat = s.seat.get(b.id);
          if (was && ((prevSeat !== undefined && prevSeat !== seat) || s.released === b.id)) {
            s.settle.set(b.id, { ox: was.x - x, oy: was.y - y });
            started = true;
            if (s.released === b.id) s.released = null;
          }
          const st = s.settle.get(b.id);
          if (st) { x += st.ox; y += st.oy; }
        }
        s.screen.set(b.id, { x, y });
        el.style.display = '';
        /**
         * 箱の大きさ（中身が使う px）は、**動いている間は書かない**。書くと中身が毎コマ組み直される
         * （勤務表のように重い中身で効く）。動いている間は、最後に書いた大きさを縮尺で合わせて見せ、
         * 落ち着いたコマで本当の大きさを書く。
         */
        const laid = s.laid.get(b.id);
        let shown = p.box.scale;
        /**
         * ★ 中身の自前の大きさが変わった（測り終えた・人が大きさを決めた）ときは、動いていてもすぐ書く。
         *   縮尺で合わせられるのは「同じ形のまま箱が伸び縮みする」間だけ ── 形が変わったのに縮尺で合わせると、
         *   仮の箱（420×320）が測った幅（988）まで引き伸ばされて、一瞬ぶっとく出る
         */
        const nat = sizeOf(b.id);
        const reshaped = !!laid && !!nat && (Math.abs(laid.nw - nat.w) > 0.5 || Math.abs(laid.nh - nat.h) > 0.5);
        if (!laid || reshaped || ((s.still || sizing?.id === b.id) && (Math.abs(laid.w - p.box.cw) > 0.5 || Math.abs(laid.h - p.box.ch) > 0.5))) {
          el.style.width = `${p.box.cw}px`; el.style.height = `${p.box.ch}px`;
          el.style.setProperty('--bl-mn-w', `${p.box.cw}px`);
          s.laid.set(b.id, { w: p.box.cw, h: p.box.ch, nw: nat?.w ?? p.box.cw, nh: nat?.h ?? p.box.ch });
        } else if (Math.abs(laid.w - p.box.cw) > 0.5) {
          // 縮尺で合わせるのは縮む向きだけ。箱の本当の縮尺より大きくは見せない（引き伸ばすと、ぶっとく出る）
          shown = Math.min(p.box.scale, p.box.w / laid.w);
          resizing = true;
        }
        el.style.transform = `translate(${x}px,${y}px) scale(${shown})`;
        el.style.setProperty('--bl-mn-inv', Math.min(1 / shown, 7).toFixed(2));
        el.classList.toggle('lite', p.lite);
        el.classList.toggle('small', p.box.scale < 0.6);
        el.classList.toggle('is-open', openIds.has(b.id));
        el.classList.toggle('is-held', v.isHeld(b.id));
        const floating = m.isFloating(b.id);
        el.classList.toggle('inner', floating);
        el.classList.toggle('sizing', sizing?.id === b.id);
        // 浮いている泡（内の泡・内の並びの中の泡）は親の中身の上（深いほど手前）
        el.style.zIndex = s.drag?.id === b.id ? '' : floating ? String(10 + depthOf(b.id)) : '';
        el.classList.toggle('dragging', s.drag?.id === b.id);
      }
      s.seat = seats;
      const zooming = drawZooms(m, v, placements, radius);
      // 帯は「開いた元」から。親が誰でも引く
      const watched = (id: string) => id === v.currentId || v.isHeld(id);
      const zOf = (id: string) => Number(els.current.get(id)?.style.zIndex) || 0;
      for (const b of m.all()) {
        const p = placements.get(b.id), at = s.screen.get(b.id);
        const band = bandEls.current.get(b.id);
        if (!band) continue;
        band.style.display = 'none';
        /**
         * 帯を出すのは、**開いた先が今いる泡・寄せ留めた泡の帯だけ**（開いた元の側からは出さない ──
         * 出すと、今いる泡が開いた泡の数だけ帯がかぶさって、曼荼羅九枡も中身も見えなくなる）。
         * 位置を出すのは、**動きが落ち着いてから 1 度だけ**（物の位置は DOM を測るので、動いている間は測らない・描かない）
         */
        if (!s.still || s.drag || !watched(b.id)) continue;
        if (!b.openerId || !p?.box || !at || Math.min(p.box.w, p.box.h) <= 14) continue;
        /**
         * 帯の根は、**開いた元の中身の中の、その泡と同じ道筋の物**（ObjectView）── 開いた元と開いた先をそのままつなぐ。
         * 並びの中の泡も、並びの中心の物ではなく、自分の物から引く（予責の物から夜責の泡が出ない）。
         * その物が見えていなければ（送られて箱の外・中身を描いていない）：物のまわりに座っている泡は 9 マスの中心の物から、
         * それも無ければ開いた元の泡から
         */
        const op = placements.get(b.openerId), oat = s.screen.get(b.openerId);
        let object: Rect | undefined;
        if (op?.box && oat && !op.lite) {
          const r = objectRectOf(b.openerId, b.url), k = op.box.scale;
          if (r) {
            const x0 = Math.max(oat.x, oat.x + r.x * k), y0 = Math.max(oat.y, oat.y + r.y * k);
            const x1 = Math.min(oat.x + op.box.w, oat.x + (r.x + r.w) * k), y1 = Math.min(oat.y + op.box.h, oat.y + (r.y + r.h) * k);
            if (x1 - x0 >= 2 && y1 - y0 >= 2) object = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
          }
        }
        const f = m.floatRootOf(b.id);
        if (!object && f?.center && f.parentId === b.openerId && f.id === b.id) object = placements.get(f.parentId)?.objects?.get(f.center);
        const from = object ?? (op?.box && oat ? { x: oat.x, y: oat.y, w: op.box.w, h: op.box.h } : null);
        if (!from) continue;
        // 泡の形はヘッダーまで（ヘッダーと箱で 1 枚）
        const head = b.parentId && !p.lite ? LAYOUT.header : 0;
        const path = bandPath(from, { x: at.x, y: at.y - head, w: p.box.w, h: p.box.h + head }, radius * p.box.scale);
        if (!path) continue;
        band.firstElementChild?.setAttribute('d', path);
        /**
         * 前後：帯は、開いた先の泡のすぐ下（同じ重なりの段で、DOM で直前）── 開いた元の中身の上に出て、物を囲う。
         * 開いた元の物が見えていないとき（泡そのものから引く）は、泡を覆わないよう、いちばん下
         */
        if (!object) band.style.zIndex = '-1';
        else {
          /**
           * 開いた元の中身より上、開いた先の泡より下。帯は DOM で開いた先の直前にいるので、ふつうは開いた先と同じ段でよい。
           * ただし開いた元が DOM であとにいる（すでに開いていた泡を、あとから出来た泡が開いた）ときは、同じ段だと
           * 開いた元の中身に隠れる ── 開いた元の 1 つ上の段へ上げる
           */
          const zo = zOf(b.openerId), ze = zOf(b.id), openerEl = els.current.get(b.openerId);
          const under = zo < ze || (zo === ze && !!openerEl && (openerEl.compareDocumentPosition(band) & 4) !== 0);
          band.style.zIndex = under ? (els.current.get(b.id)?.style.zIndex ?? '') : String(zo + 1);
        }
        band.style.display = '';
      }
      drawDebug(m, placements);
      // 手前の面（物から開いた泡）に今いる間、奥の面は薄くなる
      stageRef.current?.classList.toggle('has-front', m.isFloating(v.currentId));
      const cur = placements.get(v.currentId);
      const carrying = P.current.mode === 'wind' || s.carrying;
      const ring = ringRef.current;
      if (ring) {
        const obj = v.center && cur?.box ? cur.objects?.get(v.center) : undefined;
        const innerRect = obj && cur?.box ? aroundCellRect(cur.box, obj, v.cursor) : null;
        ring.classList.toggle('inner', !!innerRect);
        if (innerRect) { ring.style.display = ''; put(ring, innerRect, 3); ring.classList.remove('open'); }
        // 9 マスのカーソルは輪で囲まない（九枡の色づけで見せる）。輪は物のまわりの 9 マスだけ
        else ring.style.display = 'none';
      }
      const rimming = drawRims(m, v, placements, carrying, cursorCell);
      drawCursor(m, v, placements, cursorCell);
      drawAnchors(m, v, placements);
      tiesRef.current?.update(s.still && !s.drag && !s.zooms.size);
      for (const id of s.laid.keys()) if (!m.has(id)) s.laid.delete(id);
      drawSpots(m, placements, depthOf);
      drawSlip(m, placements);
      return started || zooming || rimming || (resizing && !s.still);
    };
    /**
     * テンキーのカーソル：**いま指している所を、枠 1 つで囲む**（決まり 83）。指しているのは、5 なら今いる泡、
     * まわりのマスならそこに座っている泡（空きならマスそのもの）。九枡の色づけ（縁の光）だけだと、今いる泡が
     * 画面より大きいとき、縁が画面の外に出て何も見えない ── 枠は**画面に見えている範囲に切って**描く。
     * 膜が開いている間（中身を使っている）・物のまわりの 9 マス（輪が受け持つ）・風と針の間は出さない
     */
    const drawCursor = (m: Mandara, v: Viewpoint, placements: Map<string, Placement>, cursorCell: Cell) => {
      const el = cursorRef.current, stage = stageRef.current;
      if (!el || !stage) return;
      const hide = () => { el.style.display = 'none'; el.dataset.at = ''; };
      if (v.isOpen || v.isAroundObject || P.current.mode !== 'use' || s.carrying || s.drag) return hide();
      const boxOf = (id: string): Rect | null => {
        const p = placements.get(id), at = s.screen.get(id);
        if (!p?.visible || !p.box || !at) return null;
        const head = m.get(id).parentId && !p.lite ? LAYOUT.header : 0;
        return { x: at.x, y: at.y - head, w: p.box.w, h: p.box.h + head };
      };
      const seated = cursorCell === 5 ? v.currentId : m.at(v.currentId, cursorCell)?.id;
      const grid = s.grids.get(v.currentId), here = placements.get(v.currentId);
      const r = seated ? boxOf(seated) : grid && here ? cellRect({ ...here, ...grid }, cursorCell) : null;
      if (!r) return hide();
      // 画面に見えている範囲に切る（少し内へ入れて、枠の太さが画面の端で欠けないように）
      const pad = 5, W = stage.clientWidth, H = stage.clientHeight;
      const x0 = Math.max(pad, r.x), y0 = Math.max(pad, r.y), x1 = Math.min(W - pad, r.x + r.w), y1 = Math.min(H - pad, r.y + r.h);
      if (x1 - x0 < 8 || y1 - y0 < 8) return hide();
      el.style.display = '';
      put(el, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      // どのマスでも同じ見た目：枠＋マスの数字の札。5（今いる泡）だけ別の形にしない
      el.dataset.cell = String(cursorCell);
      el.classList.toggle('tab-in', y0 < 30);                 // 上に札を出す余地が無ければ、枠の内側へ
      el.classList.toggle('empty', !seated);
      // 指す先が替わったら、1 度だけ光らせる（ずっと動かし続けない）
      const key = `${v.currentId}:${cursorCell}`;
      if (el.dataset.at !== key) {
        el.dataset.at = key;
        el.classList.remove('moved'); void el.offsetWidth; el.classList.add('moved');
      }
    };
    /**
     * 物のそばに浮いている泡（origin-side）の**基準を見せる**（決まり 84）：どの物を中心に、どの向きに付いているか。
     * - 基準の物を枠で囲む。付いている向きの辺は太い（下のマスなら下辺）
     * - その辺から泡へ、つなぎの線を 1 本（泡を動かして離しても、どこに付いているかが追える）
     * 今いる泡（とその先祖）のつなぎは濃く、ほかは薄く。物が測れていない間は出さない
     */
    let anchorSvg: SVGSVGElement | null = null, anchorKey = '';
    const drawAnchors = (m: Mandara, v: Viewpoint, placements: Map<string, Placement>) => {
      const stage = stageRef.current;
      if (!stage) return;
      const here = new Set([v.currentId, ...m.ancestorsOf(v.currentId).map((a) => a.id)]);
      let out = '';
      for (const b of m.all()) {
        if (!b.center || !b.parentId || s.drag?.id === b.id) continue;
        const p = placements.get(b.id), at = s.screen.get(b.id);
        const obj = placements.get(b.parentId)?.objects?.get(b.center);
        // 測れていない物（仮の 2px の点）・箱の外へ送られて潰れた物には出さない
        if (!p?.visible || !p.box || !at || !obj || obj.w < 4 || obj.h < 4) continue;
        const head = p.lite ? 0 : LAYOUT.header;
        const box = { x: at.x, y: at.y - head, w: p.box.w, h: p.box.h + head };
        const dx = colOf(b.cell) - 1, dy = rowOf(b.cell) - 1;
        const o = { x: obj.x - 3, y: obj.y - 3, w: obj.w + 6, h: obj.h + 6 };
        // 付いている向きの辺（角のマスは 2 辺）
        let sides = '';
        if (dy !== 0) { const y = dy > 0 ? o.y + o.h : o.y; sides += `M${o.x} ${y}H${o.x + o.w}`; }
        if (dx !== 0) { const x = dx > 0 ? o.x + o.w : o.x; sides += `M${x} ${o.y}V${o.y + o.h}`; }
        // つなぎ：物の、付いている向きの辺の真ん中 → 泡のいちばん近い所
        const a = { x: o.x + o.w / 2 + (dx * o.w) / 2, y: o.y + o.h / 2 + (dy * o.h) / 2 };
        const z = { x: Math.min(Math.max(a.x, box.x), box.x + box.w), y: Math.min(Math.max(a.y, box.y), box.y + box.h) };
        const f = (n: number) => n.toFixed(1);
        const link = Math.hypot(z.x - a.x, z.y - a.y) > 12
          ? `<path class="link" d="M${f(a.x)} ${f(a.y)}L${f(z.x)} ${f(z.y)}"/><circle class="end" cx="${f(z.x)}" cy="${f(z.y)}" r="4"/>` : '';
        out += `<g class="${here.has(b.id) ? 'here' : ''}"><rect class="obj" x="${f(o.x)}" y="${f(o.y)}" width="${f(o.w)}" height="${f(o.h)}" rx="7"/>`
          + `<path class="side" d="${sides}"/>${link}<circle class="root" cx="${f(a.x)}" cy="${f(a.y)}" r="4.5"/></g>`;
      }
      if (out === anchorKey) return;
      anchorKey = out;
      if (!out) { anchorSvg?.remove(); anchorSvg = null; return; }
      if (!anchorSvg) {
        anchorSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        anchorSvg.setAttribute('class', 'bl-mn-anchor');
        stage.appendChild(anchorSvg);
      }
      anchorSvg.innerHTML = out;
    };
    /**
     * 針の急所。針の間だけ、根でない見えている泡ごとに 1 つ。まだ急所を持たない泡にだけ置く（置いた急所は泡に貼り付く）。
     * 置き方の決まりは domain の `placeSpots`（泡の中・針に近く・× のそば・ほかの急所と重ならない・手前の泡に隠れない）
     */
    const drawSpots = (m: Mandara, placements: Map<string, Placement>, depthOf: (id: string) => number) => {
      const host = spotsRef.current;
      if (!host) return;
      if (P.current.mode !== 'needle') {
        if (s.spots.size) { s.spots.clear(); s.spotAt.clear(); host.replaceChildren(); }
        if (s.doom.size) s.doom.clear();
        markDoomed(m);
        return;
      }
      const boxes: SpotBox[] = [];
      for (const b of m.all()) {
        const p = placements.get(b.id), at = s.screen.get(b.id);
        if (b.id === m.rootId || !p?.visible || !p.box || !at || Math.min(p.box.w, p.box.h) < 6) continue;
        boxes.push({ id: b.id, rect: { x: at.x, y: at.y, w: p.box.w, h: p.box.h }, layer: m.isFloating(b.id) ? 10 + depthOf(b.id) : 0 });
      }
      const rectOf = new Map(boxes.map((b) => [b.id, b.rect]));
      for (const id of [...s.spots.keys()]) if (!rectOf.has(id)) s.spots.delete(id);
      s.spotAt.clear();
      for (const [id, f] of s.spots) {
        const r = rectOf.get(id) as Rect;
        s.spotAt.set(id, { x: r.x + f.fx * r.w, y: r.y + f.fy * r.h });
      }
      for (const [id, q] of placeSpots(boxes, s.pointer, s.spotAt)) {
        const r = rectOf.get(id) as Rect;
        s.spots.set(id, { fx: r.w > 0 ? (q.x - r.x) / r.w : 0.5, fy: r.h > 0 ? (q.y - r.y) / r.h : 0.5 });
        s.spotAt.set(id, q);
      }
      const have = new Map(Array.from(host.children).map((c) => [(c as HTMLElement).dataset.spot ?? '', c as HTMLElement]));
      for (const [id, q] of s.spotAt) {
        let el = have.get(id);
        if (!el) { el = document.createElement('div'); el.className = 'bl-mn-spot'; el.dataset.spot = id; host.appendChild(el); }
        have.delete(id);
        el.style.transform = `translate(${q.x - NEEDLE.radius}px,${q.y - NEEDLE.radius}px)`;
        el.style.zIndex = String(48 + (boxes.find((b) => b.id === id)?.layer ?? 0));
        el.classList.toggle('hit', s.doom.has(id));
      }
      for (const el of have.values()) el.remove();
      markDoomed(m);
    };
    /**
     * 消える予定の泡に印を出す（`data-doom`）：針が通った泡は「はじける直前」で止まる（hit）。
     * **親が消えるから子も消える**（80）ので、配下には親の急所から子の急所へ鎖が走り、届いた子から同じ「はじける直前」になる（under）。
     * 鎖は親 → 子 → 孫と順に伝わり、届いたら止まる（動き続けない）
     */
    let chainEl: SVGSVGElement | null = null;
    const chains = new Map<string, SVGLineElement>();
    const markDoomed = (m: Mandara) => {
      const doomed = s.doom.size ? m.doomedBy(s.doom) : null;
      const delayOf = (depth: number) => `${Math.min(depth, 6) * CHAIN_MS}ms`;
      for (const [id, el] of els.current) {
        const depth = doomed?.get(id);
        const to = depth === undefined ? '' : depth === 0 ? 'hit' : 'under';
        if ((el.dataset.doom ?? '') === to) continue;
        if (to) { el.dataset.doom = to; el.style.setProperty('--bl-mn-doom-delay', delayOf(depth ?? 0)); }
        else { delete el.dataset.doom; el.style.removeProperty('--bl-mn-doom-delay'); }
      }
      // 急所：親から伝わって消える子の急所も、鎖が届いたら割れる
      for (const c of Array.from(spotsRef.current?.children ?? [])) {
        const el = c as HTMLElement, depth = doomed?.get(el.dataset.spot ?? '');
        el.classList.toggle('chained', depth !== undefined && depth > 0);
        if (depth) el.style.setProperty('--bl-mn-doom-delay', delayOf(depth)); else el.style.removeProperty('--bl-mn-doom-delay');
      }
      // 鎖：親の急所 → 子の急所。急所の見えていない泡には引かない
      const want = new Map<string, { from: Point; to: Point; depth: number }>();
      if (doomed) for (const [id, depth] of doomed) {
        const parentId = depth > 0 ? m.get(id).parentId : null;
        const from = parentId ? s.spotAt.get(parentId) : undefined, to = s.spotAt.get(id);
        if (from && to) want.set(id, { from, to, depth });
      }
      for (const [id, line] of chains) if (!want.has(id)) { line.remove(); chains.delete(id); }
      if (!want.size) { chainEl?.remove(); chainEl = null; return; }
      const stage = stageRef.current;
      if (!stage) return;
      if (!chainEl) {
        chainEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        chainEl.setAttribute('class', 'bl-mn-chain');
        stage.appendChild(chainEl);
      }
      for (const [id, w] of want) {
        let line = chains.get(id);
        if (!line) {
          line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('pathLength', '1');
          line.style.animationDelay = delayOf(w.depth - 1);
          chainEl.appendChild(line);
          chains.set(id, line);
        }
        line.setAttribute('x1', w.from.x.toFixed(1)); line.setAttribute('y1', w.from.y.toFixed(1));
        line.setAttribute('x2', w.to.x.toFixed(1)); line.setAttribute('y2', w.to.y.toFixed(1));
      }
    };
    const tick = (t: number) => {
      // 席替えの滑りの時定数 190ms（速すぎると「ギュッと一瞬で動く」になって目が追えない）
      const k = still ? 1 : 1 - Math.exp(-Math.min(50, t - s.last) / 190);
      s.last = t;
      let moving = false;
      /**
       * 割り振りは行き先へ一気に替え、行き先の割り付けを先に解く。見た目は、見えていた割り付けからそこへ形を寄せる（MORPH_MS、はじめ速く着く所でゆっくり）。
       * 行き先が途中で変わったら、そのとき見えている所から寄せ直す
       */
      if (s.morph.targets !== s.targets) {
        /**
         * 押した直後に割り付けが動く：押した点を指の下に留める。膜を押して入った・開いたときも、
         * 開いた中身の中の物（一覧の札など）から泡を開いたときも、同じ「押したら動いた」なので同じに扱う。
         * 押してから間が空いた・指が離れた所へ動いた押し跡は使わない。ずれていない古い留めは、ここで外す
         * （残っていると、あとで関係のない泡が開いたときに、昔押した泡を基準に空間がずれる）
         */
        const pr = s.pressed, near = pr && (!s.pointer || Math.hypot(s.pointer.x - pr.sx, s.pointer.y - pr.sy) < PRESS_NEAR);
        if (pr && near && t - pr.t < PRESS_FRESH_MS) s.slip = { id: pr.id, lx: pr.lx, ly: pr.ly, sx: pr.sx, sy: pr.sy };
        else if (s.slip && !s.slip.home && Math.hypot(s.slipBy.dx, s.slipBy.dy) < 0.5) s.slip = null;
        s.pressed = null;
        s.morph = { targets: s.targets, from: s.unslipped, t0: t, e: 0 };
        s.tracks = s.targets;
      }
      const u = still ? 1 : Math.min(1, (t - s.morph.t0) / MORPH_MS);
      s.morph.e = 1 - Math.pow(1 - u, 3);
      if (u < 1) moving = true;
      // 指で影を縮めている間：泡は指の行き先へふわっと追いかける（時定数 FOLLOW_MS。止まるときもなめらかに減速）
      const an = s.slip;
      if (an?.home) {
        /**
         * ぽーんと戻る：戻り先（ずれ 0）を決めてから、少しだけ行き過ぎて戻る曲線で寄せる（HOME_MS）。
         * 本来の位置は動いていることもあるので、毎コマ「いまの本来の位置 ＋ 残りのずれ」に置く
         */
        const u = still ? 1 : Math.min(1, (t - an.home.t0) / HOME_MS);
        const c1 = 1.4, c3 = c1 + 1, e = 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);   // はじめ速く、少し行き過ぎて戻る
        const { dx, dy } = s.slipBy;
        an.sx += an.home.dx * (1 - e) - dx; an.sy += an.home.dy * (1 - e) - dy;
        if (u >= 1) s.slip = null; else moving = true;
      } else if (an && an.tx !== undefined && an.ty !== undefined) {
        const kf = still ? 1 : 1 - Math.exp(-Math.min(50, t - (an.t ?? t - 16)) / FOLLOW_MS);
        an.t = t;
        an.sx += (an.tx - an.sx) * kf; an.sy += (an.ty - an.sy) * kf;
        if (Math.abs(an.tx - an.sx) < 0.3 && Math.abs(an.ty - an.sy) < 0.3) { an.sx = an.tx; an.sy = an.ty; an.t = undefined; }
        else moving = true;
      }
      for (const [id, o] of s.settle) {
        o.ox *= 1 - k; o.oy *= 1 - k;
        if (Math.abs(o.ox) < 0.4 && Math.abs(o.oy) < 0.4) s.settle.delete(id); else moving = true;
      }
      const wasStill = s.still;
      s.still = !moving;
      const started = draw();
      s.raf = 0;
      // 落ち着いた最初のコマで箱の大きさを書くので、もう 1 コマだけ回す
      if (moving || started || s.drag || (s.still && !wasStill)) kick.current();
    };
    kick.current = () => {
      if (!s.raf) { s.last = performance.now(); s.raf = requestAnimationFrame(tick); }
    };
    /**
     * 物から泡が**ふくらんで開く**。物を押して泡を開いた直後、視点は開いた元に残るので、帯（60）は出ない ──
     * 「どこから何が開いたか」は、物がそのまま泡へ広がっていく形で見せる。
     * 物の位置に、泡と同じ皮の殻を置き、毎コマ「物の矩形 → 泡がいま見えている矩形」の間を寄せていく（泡が席へ滑っていても追う）。
     * 寄せきったところで殻が消え、泡が出る ── 殻の最後のコマと泡の最初のコマは同じ矩形なので、つなぎ目が無い
     */
    bloom.current = (ids) => {
      const stage = stageRef.current;
      const m = P.current.mandara;
      if (still || !stage || !ids.length) return;
      const sr = stage.getBoundingClientRect();
      for (const id of ids) {
        const b = m.find(id);
        if (!b?.openerId) continue;
        const body = els.current.get(b.openerId)?.querySelector<HTMLElement>(':scope > .bl-mn-body');
        const mark = body?.querySelector(`[data-url="${window.CSS.escape(b.url)}"]`);
        const face = mark && (getComputedStyle(mark).display === 'contents' ? mark.firstElementChild : mark);
        const r = mark ? rectOfEl(mark) : null;
        if (!face || !r || r.width < 2 || r.height < 2 || !(face instanceof HTMLElement) || !face.offsetWidth) continue;
        const shell = document.createElement('div');
        shell.className = 'bl-mn-zoom';
        // 殻の中に物の写し（はじめは物そのものに見え、広がるにつれて薄れる）
        const ghost = face.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('id');
        ghost.className += ' bl-mn-zoom-face';
        Object.assign(ghost.style, { width: `${face.offsetWidth}px`, height: `${face.offsetHeight}px`, transform: `scale(${r.width / face.offsetWidth})` });
        shell.appendChild(ghost);
        stage.appendChild(shell);
        s.zooms.get(id)?.el.remove();
        const from = { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
        put(shell, from);                                       // 最初のコマから物の所に（左上に一瞬出ない）
        s.zooms.set(id, { el: shell, face: ghost, from, t0: performance.now() });
      }
      kick.current();
    };
    return () => { if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0; };
  }, []);

  // 針に入った・出た：急所を出す・消す
  useLayoutEffect(() => { kick.current(); }, [mode]);
  // 木か視点が変わったら、目標の比を出し直して動かす
  // 空きマスが場所を取るのは、運んでいる間（風・外からのドラッグ）だけ
  useLayoutEffect(() => {
    S.current.targets = targetTracks(mandara, viewpoint, S.current.pan, mode === 'wind' || S.current.carrying);
    kick.current();
  }, [mandara, viewpoint, mode]);
  // 新しく開いた泡があれば、開いた元の物からふくらませる（最初の木ではしない）
  useLayoutEffect(() => {
    const ids = mandara.all().map((b) => b.id), was = knownIds.current;
    knownIds.current = new Set(ids);
    if (was) bloom.current(ids.filter((id) => !was.has(id)));
  }, [mandara]);
  // デバッグ表示を切り替えたら描き直す
  useEffect(() => { kick.current(); }, [debug]);
  // スリップを切った：ずれている泡は、指が海から出たときと同じく本来の位置へぽーんと戻る
  useEffect(() => {
    const s = S.current, a = s.slip;
    if (props.slip !== false || !a || a.home) return;
    a.home = { t0: performance.now(), dx: s.slipBy.dx, dy: s.slipBy.dy }; a.tx = a.ty = undefined;
    kick.current();
  }, [props.slip]);
  // 引いて決めた大きさが届いたら、引いている最中の覚えを外す
  useLayoutEffect(() => { S.current.sizing = null; kick.current(); }, [props.sizeOf]);

  // 画面の大きさ
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const top = P.current.hud === false ? 8 : 48;
      S.current.rect = { x: 10, y: top, w: el.clientWidth - 20, h: el.clientHeight - top - 10 };
      kick.current();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 入力
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const s = S.current;
    let press: Press | null = null;
    let panTimer = 0, zoomAcc = 0;
    const local = (e: { clientX: number; clientY: number }) => {
      const r = stage.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    /**
     * 泡の中身の中で、その点のそばにある物（ObjectView の印）。点を含む物があればそれ、無ければ 80px 以内でいちばん近い物。
     * 掴んでいる泡そのものの印は数えない。
     */
    const objectAt: ObjectAt = (bubbleId, x, y) => {
      const body = els.current.get(bubbleId)?.querySelector<HTMLElement>(':scope > .bl-mn-body');
      if (!body) return null;
      const sr = stage.getBoundingClientRect();
      const dragged = s.drag ? P.current.mandara.find(s.drag.id)?.url : undefined;
      let best: { url: string; rect: Rect } | null = null, bestD = 80;
      for (const el of Array.from(body.querySelectorAll(OPENING_URL))) {
        const url = el.getAttribute('data-url');
        const r = url && url !== dragged ? rectOfEl(el) : null;
        if (!url || !r || (!r.width && !r.height)) continue;
        const rect = { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height };
        const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.w)), dy = Math.max(rect.y - y, 0, y - (rect.y + rect.h));
        const dist = Math.hypot(dx, dy);
        if (dist < bestD) { best = { url, rect }; bestD = dist; }
        if (dist === 0) break;
      }
      return best;
    };
    const idOf = (t: EventTarget | null): string | null =>
      (t instanceof Element ? t.closest<HTMLElement>('.bl-mn-b')?.dataset.id : null) ?? null;
    const showDrop = (t: { kind?: string; rect: Rect } | null) => {
      const el = dropRef.current;
      if (!el) return;
      if (!t) { el.style.display = 'none'; return; }
      const inset = t.kind === 'nest' ? -4 : 4;
      el.style.display = 'block';
      el.classList.toggle('nest', t.kind === 'nest');
      el.classList.toggle('out', t.kind === 'out');
      el.style.transform = `translate(${t.rect.x + inset}px,${t.rect.y + inset}px)`;
      el.style.width = `${Math.max(0, t.rect.w - 2 * inset)}px`;
      el.style.height = `${Math.max(0, t.rect.h - 2 * inset)}px`;
    };
    const burst = (id: string) => {
      const p = s.placements.get(id), at = s.screen.get(id);
      if (!p?.box || !at) return;
      const b = document.createElement('div');
      b.className = 'bl-mn-pop';
      b.style.left = `${at.x + p.box.w / 2}px`; b.style.top = `${at.y + p.box.h / 2}px`;
      stage.appendChild(b);
      setTimeout(() => b.remove(), 400);
    };
    const close = (id: string, keepChildren = false) => { burst(id); P.current.onClose(id, keepChildren); };
    /**
     * 針が前の位置から今の位置まで動くあいだに触れた急所の泡に、消す印を付ける（泡そのものに触れても付かない）。
     * **その場では消さない。** 針を離したときに、印の付いた泡を 1 度に消す（strike）。
     * 急所に入るたびに印が替わる：もう 1 度通れば、消すのをやめる（急所の中を動いている間は替わらない）
     */
    const prick = (press: Extract<Press, { kind: 'needle' }>, to: Point) => {
      const { mandara: m } = P.current;
      const from = press.last ?? to;
      press.last = to;
      press.trail.push(to);
      let changed = false;
      for (const [id, q] of s.spotAt) {
        const on = m.has(id) && touches(q, from, to);
        if (on && !press.inside.has(id)) {
          if (!s.doom.delete(id)) s.doom.add(id);
          changed = true;
        }
        if (on) press.inside.add(id); else press.inside.delete(id);
      }
      drawTrail(press.trail);
      if (changed) kick.current();
    };
    /** 針の軌跡。離すまで残り、離したら薄れて消える */
    let trailEl: SVGSVGElement | null = null;
    const drawTrail = (pts: readonly Point[]) => {
      if (!trailEl) {
        trailEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        trailEl.setAttribute('class', 'bl-mn-trail');
        trailEl.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'polyline'));
        stage.appendChild(trailEl);
      }
      trailEl.firstElementChild?.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    };
    const endTrail = () => {
      const el = trailEl;
      trailEl = null;
      if (!el) return;
      el.classList.add('done');
      setTimeout(() => el.remove(), 320);
    };
    /** 針を離した：印の付いた泡を、配下ごと 1 度に消す（はじけるのも同時） */
    const strike = () => {
      endTrail();
      const { mandara: m } = P.current;
      const marks = [...s.doom].filter((id) => m.has(id));
      s.doom.clear();
      if (!marks.length) { kick.current(); return; }
      for (const id of m.doomedBy(marks).keys()) burst(id);
      P.current.onMandara(m.removeAll(marks));
    };
    /** 針をやめた（取り消し・Esc）：印を外して、何も消さない */
    const spare = () => { endTrail(); if (s.doom.size) { s.doom.clear(); kick.current(); } };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const { mandara: m, viewpoint: v, mode: md } = P.current;
      const target = e.target as Element;
      if (target.closest('.bl-mn-hud')) return;
      // 曼荼羅九枡の枡を押した：その数字のキーと同じ
      const masu = target.closest<SVGElement>('[data-masu]');
      if (masu) { pressCell.current(Number(masu.dataset.masu)); e.preventDefault(); return; }
      const gid = (target as HTMLElement).dataset?.group;
      if (gid && m.has(gid)) { P.current.onViewpoint(v.into(gid).pointAt(m.childrenOf(gid)[0]?.cell ?? 5)); return; }
      const id = idOf(target), at = local(e);
      const box = id ? s.placements.get(id)?.box : null;
      /**
       * 中身を押した：どの泡の、中身のどの点か（押して泡が開いたら、この点を指の下に留める）。
       * スリップを切っているときも記録しない（記録が無ければ留めない）。
       * 題名だけの小さな泡（lite）は記録しない ── 中身が見えていないので「ここを押したい」という狙いが無く、
       * そこまで小さな泡に入ると画面が大きく動くので、指の下に留めてもかえって分かりにくい（持ち主）
       */
      const sc0 = id ? s.screen.get(id) : null;
      s.pointer = at;
      s.pressed = id && box && sc0 && box.scale > 0 && P.current.slip !== false && !s.placements.get(id)?.lite
        ? { id, lx: (at.x - sc0.x) / box.scale, ly: (at.y - sc0.y) / box.scale, sx: at.x, sy: at.y, t: performance.now() }
        : null;
      if (target.closest('.bl-mn-size') && id && box) {
        press = { kind: 'size', id, sx: at.x, sy: at.y, w: box.cw, h: box.ch, scale: box.scale };
        e.preventDefault();
      } else if (target.closest('.bl-mn-hold') && id) {
        P.current.onViewpoint(v.toggleHold(id, scaleOf(id)));
        e.preventDefault();
      } else if (target.closest('.bl-mn-x') && id) press = { kind: 'x', id, sx: at.x, sy: at.y };
      else if (md === 'needle') {
        // 針は中身に触れない：文字選びや引きずりを始めさせない（始まると pointercancel で針が途切れる）
        e.preventDefault();
        press = { kind: 'needle', fromX: false, inside: new Set(), last: null, trail: [] };
        prick(press, at);
      }
      // 膜とヘッダーは同じもの：押せば膜を押した、引けば風
      else if ((target.closest('.bl-mn-film') || target.closest('.bl-mn-header')) && id) {
        const sc = s.screen.get(id) ?? { x: at.x, y: at.y };
        press = { kind: 'film', id, sx: at.x, sy: at.y, gx: at.x - sc.x, gy: at.y - sc.y, moved: false, strayed: false, fromUse: md === 'use' };
      } else if (!id) press = { kind: 'bg' };
    };
    const slotsOn = () => P.current.mode === 'wind' || s.carrying;
    /** 外から物を掴んできた・やめた：今いる泡の空きマスを、落とし先として開ける・畳む */
    const carry = (on: boolean) => {
      if (s.carrying === on) return;
      s.carrying = on;
      s.targets = targetTracks(P.current.mandara, P.current.viewpoint, s.pan, slotsOn());
      kick.current();
    };
    /** いま見えている縮尺（寄せ留めの下限になる） */
    const scaleOf = (id: string) => s.placements.get(id)?.box?.scale ?? 0;
    const onMove = (e: PointerEvent) => {
      s.pointer = local(e);
      if (!press) return;
      const { mandara: m, mode: md } = P.current;
      const at = local(e);
      if (press.kind === 'x' && Math.hypot(at.x - press.sx, at.y - press.sy) > 3) {
        // × から引き出した針：急所はここから現れる（現れた瞬間には刺さらない）
        press = { kind: 'needle', fromX: true, inside: new Set(), last: at, trail: [at] };
        P.current.onMode('needle');
        return;
      }
      if (press.kind === 'needle') { prick(press, at); return; }
      if (press.kind === 'size') {
        // 画面で引いたぶんを、縮尺で割って中身の px に直す
        s.sizing = {
          id: press.id,
          w: Math.max(160, Math.min(2400, press.w + (at.x - press.sx) / press.scale)),
          h: Math.max(90, Math.min(1800, press.h + (at.y - press.sy) / press.scale)),
        };
        kick.current();
        return;
      }
      if (press.kind === 'film') {
        if (press.id === m.rootId) return;
        if (!press.moved && Math.hypot(at.x - press.sx, at.y - press.sy) > 5) {
          press.moved = true;
          if (md !== 'wind') P.current.onMode('wind');     // 泡を動かしたら、並べる時間になる
        }
        if (!press.moved) return;
        const target = windTarget(m, s.placements, press.id, at.x, at.y, objectAt);
        if (target?.kind !== 'lean') press.strayed = true;
        s.drag = { id: press.id, x: at.x - press.gx, y: at.y - press.gy, target };
        showDrop(target?.kind === 'float' ? null : target);     // どこへでも置けるので、落とし先のマスは無い
        kick.current();
      }
    };
    const onUp = (e: PointerEvent) => {
      const p = press;
      press = null;
      if (!p) return;
      showDrop(null);
      const { mandara: m, viewpoint: v, mode: md } = P.current;
      if (p.kind === 'x') { if (m.has(p.id)) close(p.id, e.shiftKey); return; }
      if (p.kind === 'needle') { strike(); if (p.fromX) P.current.onMode('use'); return; }   // × から始めた針は、離したら終わる
      if (p.kind === 'size') {
        const done = s.sizing;
        if (done && m.has(done.id)) P.current.onResize?.(done.id, { w: done.w, h: done.h });
        // 木に書いた大きさが届くまで 1 コマ空くので、引いていた大きさのまま待つ（届いたら useLayoutEffect が外す）
        kick.current();
        return;
      }
      if (p.kind === 'bg') {
        if (md !== 'use') P.current.onMode('use');
        else if (v.isOpen) P.current.onViewpoint(v.closed());
        else {
          // 何もない所を押した：今いる泡のマスなら、カーソルをそこへ
          const cur = s.placements.get(v.currentId), at = local(e);
          const c = cur ? cellAtPoint(cur, at.x, at.y) : null;
          if (c && c !== v.cursor) P.current.onViewpoint(v.pointAt(c));
        }
        return;
      }
      if (!p.moved) {
        // Shift＋押す：掴む・放す（ヘッダーの印と同じ）
        if (e.shiftKey && md === 'use' && m.has(p.id)) P.current.onViewpoint(v.toggleHold(p.id, scaleOf(p.id)));
        else if (md !== 'use') P.current.onMode('use');
        else if (m.has(p.id)) {
          // 泡を押した（入る・膜を開く）：押した点を指の下に留めたまま、泡が開く・大きくなる
          const pr = s.pressed;
          if (pr && pr.id === p.id) s.slip = { id: pr.id, lx: pr.lx, ly: pr.ly, sx: pr.sx, sy: pr.sy };
          P.current.onViewpoint(v.tap(m, p.id));
        }
        return;
      }
      const drag = s.drag;
      s.drag = null;
      if (drag) {
        s.released = drag.id;                               // 掴んでいた所から、落ち着く所へ滑らせる（draw）
        const at = local(e);
        if (drag.target) P.current.onMandara(applyWind(m, drag.id, drag.target, at.x, at.y, {
          x: (drag.x - s.rect.x) / s.rect.w, y: (drag.y - s.rect.y) / s.rect.h,
        }));
        /**
         * 寄せ留め：泡を引いて、一度もほかの席へ出ず、自分の席の中で離した ── 寄せた所に留まる
         * （膜が開いたまま、いまの大きさより縮まない。フォーカスではないので広がらない）。ほかの席を通ったら、それは並べ替え。
         * **もう留めてある泡に同じことをすれば、外れる**（同じ手で留めて、同じ手で外す）
         */
        if (!p.strayed && drag.target?.kind === 'lean' && m.has(drag.id)) P.current.onViewpoint(v.toggleHold(drag.id, scaleOf(drag.id)));
        /**
         * 浮いている泡を置いた：置いた所に留まる（動かすたびに外れては困るので、外すのは印から）。
         * マスの並べ替えではないので、並べる時間は引いている間だけ ── 離したら、すぐ使える
         */
        if (drag.target?.kind === 'float' && m.has(drag.id)) {
          P.current.onViewpoint(v.hold(drag.id, scaleOf(drag.id)));
          if (p.fromUse) P.current.onMode('use');
        }
      }
      kick.current();
    };
    // 針を持っている間は、何も引きずり始めない
    const onDragStart = (e: DragEvent) => { if (press?.kind === 'needle' || press?.kind === 'x') e.preventDefault(); };
    const onCancel = () => { if (press?.kind === 'needle') spare(); press = null; s.drag = null; s.sizing = null; showDrop(null); kick.current(); };
    /**
     * 空間スリップを解く：ずれている間、指が動いたぶんだけ（SLIP_EASE_PER_PX）、空間は本来の位置へ戻る。
     * 指の動く向きは見ない ── どちらへ動いても戻り、広がることはない。指が止まっていれば進まない。
     * 指そのものの位置・速さには触らない。戻る動きを「動いていない」と感じさせるのは波紋（slipRipples）
     */
    let followAt: { x: number; y: number } | null = null;
    const onFollow = (e: PointerEvent) => {
      const at = local(e), by = followAt ? { x: at.x - followAt.x, y: at.y - followAt.y } : { x: 0, y: 0 };
      followAt = at;
      ripples.pointerMoved(at, by);
      const a = s.slip;
      if (!a || a.home || e.buttons || press || P.current.mode !== 'use') return;
      // 行き先（tx, ty）で考える：いまのずれに、まだ追いついていないぶんを足したものが、行き先でのずれ
      const tx = a.tx ?? a.sx, ty = a.ty ?? a.sy;
      const left = { x: s.slipBy.dx + (tx - a.sx), y: s.slipBy.dy + (ty - a.sy) };
      const next = easeSlip(left, Math.hypot(by.x, by.y));
      if (next === left) return;
      // 空間は行き先へ、少し遅れてふわっと追いかける（tick が寄せる）。ぴったりつくと、止まったときにガクッとする
      a.tx = tx + (next.x - left.x); a.ty = ty + (next.y - left.y); a.back = true;
      kick.current();
    };
    // 指が海から出た：もう指では解けないので、本来の位置へぽーんと戻る
    const onLeave = () => {
      followAt = null;
      const a = s.slip;
      if (!a || a.home) return;
      a.home = { t0: performance.now(), dx: s.slipBy.dx, dy: s.slipBy.dy }; a.tx = a.ty = undefined;
      kick.current();
    };
    const onOver = (e: PointerEvent) => {
      const id = idOf(e.target);
      if (id !== s.hover) { s.hover = id; kick.current(); }
    };
    // ホイール：膜が閉じていれば海が受ける。開いた中身の上なら中身が受ける
    const onWheel = (e: WheelEvent) => {
      const { mandara: m, viewpoint: v } = P.current;
      const target = e.target as Element;
      if (target.closest('.bl-mn-b.is-open')) return;   // 開いた中身（今いる泡でも、掴んでいる泡でも）
      if (target.closest('.bl-mn-hud')) return;
      e.preventDefault();
      if (e.ctrlKey) {
        zoomAcc -= e.deltaY;
        if (zoomAcc > 50) { zoomAcc = 0; P.current.onViewpoint(v.enter(m)); }
        else if (zoomAcc < -50) { zoomAcc = 0; P.current.onViewpoint(v.exit(m)); }
        return;
      }
      if (!s.pan) s.pan = { x: colOf(v.cursor), y: rowOf(v.cursor) };
      const side = e.shiftKey && !e.deltaX;
      const dx = side ? e.deltaY : e.deltaX, dy = side ? 0 : e.deltaY;
      s.pan = { x: Math.max(0, Math.min(2, s.pan.x + dx / 240)), y: Math.max(0, Math.min(2, s.pan.y + dy / 240)) };
      s.targets = targetTracks(m, v.isOpen ? v.closed() : v, s.pan, slotsOn());
      kick.current();
      window.clearTimeout(panTimer);
      panTimer = window.setTimeout(() => {
        const pan = s.pan;
        s.pan = null;
        if (!pan) return;
        const now = P.current.viewpoint, cell = cellOf(pan.x, pan.y);
        if (cell === now.cursor) { s.targets = targetTracks(P.current.mandara, now, null, slotsOn()); kick.current(); }
        else P.current.onViewpoint(now.pointAt(cell));
      }, 170);
    };
    /** 押したキーで起きたことを、地図にぽわんと出す */
    const pop = (kind: KeyPop['kind'], key: string, dx = 0, dy = 0) =>
      setKeyPop((q) => ({ seq: (q?.seq ?? 0) + 1, kind, key, dx, dy }));
    /** 数字 1 つぶんの動き：0 は外へ、5 は入る、ほかはその向きへ送る */
    const act = (v: Viewpoint, d: number) => {
      const m = P.current.mandara;
      if (d === 0) { P.current.onViewpoint(v.exit(m)); pop('out', '0'); }
      else if (d === 5) { P.current.onViewpoint(v.enter(m)); pop('in', '5'); }
      else { const { dx, dy } = directionOfDigit(d as Cell); P.current.onViewpoint(v.move(dx, dy)); pop('move', String(d), dx, dy); }
    };
    /**
     * 曼荼羅九枡を押した：その数字のキーと同じ。膜が開いている間はキーが中身のものなので、
     * まわりの枡を押したら膜を閉じてから送る（5 は、開いていればさらに中へ）
     */
    pressCell.current = (d) => {
      const v = P.current.viewpoint;
      act(v.isOpen && !v.isAroundObject && d !== 5 ? v.closed() : v, d);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const { mandara: m, viewpoint: v, mode: md } = P.current;
      const t = e.target as HTMLElement | null;
      const typing = !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      // キーで視点を送る：押した点を指の下に留めるのをやめ、本来の割り付けへ寄せる
      if (!typing) { s.slip = null; s.pressed = null; }
      if (e.key === 'Escape') {
        // 針で印を付けている途中の Esc：印を外して、何も消さない
        if (press?.kind === 'needle') { spare(); press = null; }
        if (md !== 'use') P.current.onMode('use'); else { P.current.onViewpoint(v.exit(m)); pop('out', 'Esc'); }
        if (typing) t?.blur();
        e.preventDefault();
        return;
      }
      if (typing) return;
      // テンキーの無いキーボード用：7 8 9 / u i o / j k l がテンキーの 9 マス、スペースが 0
      const ALT: Record<string, string> = { u: '4', i: '5', o: '6', j: '1', k: '2', l: '3', ' ': '0' };
      const digit = /^[0-9]$/.test(e.key) ? e.key : ALT[e.key.toLowerCase()] ?? null;
      /**
       * 膜が開いている間、キーは中身のもの。こちらが受けるのは、
       * - テンキーの 0 とスペース（閉じる）
       * - 中身が使わなかった（preventDefault しなかった）5：内の泡があれば、内の輪へ入る
       * - 内の輪を指している間の、送る・入る・出る
       */
      if (v.isOpen && !v.isAroundObject) {
        // スペースも 0 として閉じる（テンキー風を試すための仮。中身がスペースを使う場合はあとで考える）
        if (e.code === 'Numpad0' || e.key === ' ') { P.current.onViewpoint(v.exit(m)); pop('out', '0'); e.preventDefault(); }
        else if (!e.defaultPrevented && (digit === '5' || e.key === 'Enter')) {
          const next = v.enter(m);
          if (next !== v) { P.current.onViewpoint(next); pop('in', '5'); e.preventDefault(); }
        }
        return;
      }
      const arrows: Record<string, Cell> = { ArrowLeft: 4, ArrowRight: 6, ArrowUp: 8, ArrowDown: 2 };
      const d: number | null = arrows[e.key] ?? (e.key === 'Enter' ? 5 : digit === null ? null : Number(digit));
      if (d !== null) { e.preventDefault(); act(v, d); return; }
      if (e.key === 'D' || e.key === 'd') { setDebug((d) => !d); e.preventDefault(); return; }
      if (e.key === 'Delete') {
        const c = m.at(v.currentId, v.cursor, v.center);
        if (c) { close(c.id, e.shiftKey); e.preventDefault(); }
      }
    };
    // 外から掴んできたもの（HTML5 のドラッグ）：今いる泡のマスへ落とす
    /**
     * 落とす先の席。**見えている枡に、そのまま落とせる** ── 開くのも・描くのも・受けるのも、舞台の九枡 1 つ。
     * 割り付けのマス（`Placement`）で当てると、描いた枡より細いぶんだけ「見えているのに落とせない所」が出来る
     */
    const seatAt = (e: DragEvent): { hostId: string; cell: Cell; rect: Rect } | null => {
      const { mandara: m, viewpoint: v } = P.current;
      const hostId = m.stageOf(v.currentId), p = s.placements.get(hostId);
      if (!p) return null;
      const grid = { ...p, ...s.grids.get(hostId) };
      const at = local(e), cell = cellAtPoint(grid, at.x, at.y);
      // 真ん中は中身のもの（中身を持たない泡なら、真ん中も席）
      if (!cell || (cell === 5 && m.get(hostId).hasSelf)) return null;
      return { hostId, cell, rect: cellRect(grid, cell) };
    };
    /** 荷物が来た・上を動いている（dragenter も同じ ── 要素をまたいだ瞬間は、dragover ではなく dragenter の答えで受けるかが決まる） */
    const onDragOver = (e: DragEvent) => {
      // 中身が受けたものは、海は受けない
      if (e.defaultPrevented) { showDrop(null); return; }
      if (!P.current.onDropData || !e.dataTransfer) return;
      if (P.current.canDrop && !P.current.canDrop(Array.from(e.dataTransfer.types))) return;
      carry(true);
      const seat = seatAt(e);
      showDrop(seat);
      if (seat) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      if (!P.current.onDropData || e.defaultPrevented || !e.dataTransfer) return;
      if (P.current.canDrop && !P.current.canDrop(Array.from(e.dataTransfer.types))) return;
      const seat = seatAt(e);
      if (!seat) return;
      e.preventDefault();
      P.current.onDropData(e.dataTransfer, seat.cell, seat.hostId);
    };
    // 運び終わった（落とした・やめた・海から出た）：誰が受けても、途中で止められても、必ず畳む
    const onCarried = () => { showDrop(null); carry(false); };
    /**
     * 海の外へ出たか：**いちばん後に入った要素から出た**なら、海を出た。中で要素をまたいだときは、先に次の要素へ入っている
     * （dragenter → dragleave の順）。relatedTarget では見分けない ── Safari では空で、またぐたびに枡が開け閉めされて揺れる
     */
    let entered: EventTarget | null = null;
    const onDragEnter = (e: DragEvent) => { entered = e.target; showDrop(null); };   // 印は、受けると決まったら出し直す
    const onDragLeave = (e: DragEvent) => { if (e.target === entered) onCarried(); };
    dnd.current = { over: onDragOver, drop: onDrop };

    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerover', onOver);
    stage.addEventListener('pointermove', onFollow);
    stage.addEventListener('pointerleave', onLeave);
    stage.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    stage.addEventListener('dragenter', onDragEnter, true);
    stage.addEventListener('dragleave', onDragLeave, true);
    window.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('drop', onCarried, true);
    window.addEventListener('dragend', onCarried, true);
    window.addEventListener('blur', onCancel);
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(panTimer);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerover', onOver);
      stage.removeEventListener('pointermove', onFollow);
      stage.removeEventListener('pointerleave', onLeave);
      stage.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      stage.removeEventListener('dragenter', onDragEnter, true);
      stage.removeEventListener('dragleave', onDragLeave, true);
      window.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('drop', onCarried, true);
      window.removeEventListener('dragend', onCarried, true);
      window.removeEventListener('blur', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const bubbles = useMemo(() => mandara.all(), [mandara]);
  const current = mandara.get(viewpoint.currentId);
  /** 今いる泡の、泡が座っている枡（5 は自分の中身） */
  const occupied = useMemo(() => {
    const set = new Set<Cell>(mandara.around(viewpoint.currentId, null).map((b) => b.cell));
    if (mandara.get(viewpoint.currentId).hasSelf) set.add(5);
    return set;
  }, [mandara, viewpoint.currentId]);
  /** 中身がヘッダーに差し込んだ題名（泡ごと） */
  const [contentTitles, setContentTitles] = useState<ReadonlyMap<string, string>>(() => new Map());
  const onTitle = useCallback((id: string, title: string) => {
    setContentTitles((prev) => (prev.get(id) === title ? prev : new Map(prev).set(id, title)));
  }, []);
  /** 人に見せる名前：中身が差し込んだ題名 → 既定の題名（titleOf） */
  const nameOf = useCallback(
    (id: string): string => contentTitles.get(id) || titleOf(id),
    [contentTitles, titleOf],
  );
  // 名前の無い泡（並び）は道筋に出さない
  const crumbs = useMemo(
    () => mandara.ancestorsOf(viewpoint.currentId).reverse().filter((b) => b.id === viewpoint.currentId || nameOf(b.id) !== ''),
    [mandara, viewpoint.currentId, nameOf],
  );
  const setEl = (map: Map<string, HTMLDivElement>, id: string) => (el: HTMLDivElement | null) => {
    if (el) map.set(id, el); else map.delete(id);
  };
  const modeLabel = mode === 'wind' ? '風：並べる' : mode === 'needle' ? '針：消す' : viewpoint.isOpen ? '膜が開いている' : '使う';

  return (
    <div
      ref={stageRef}
      className={`bl-mn${mode === 'wind' ? ' is-wind' : ''}${mode === 'needle' ? ' is-needle' : ''}`}
      data-skin={skin}
      onDragEnter={(e) => dnd.current?.over(e.nativeEvent)}
      onDragOver={(e) => dnd.current?.over(e.nativeEvent)}
      onDrop={(e) => dnd.current?.drop(e.nativeEvent)}
    >
      <style>{CSS}</style>
      <svg className="bl-mn-debug" ref={debugRef} />
      {/* 空間スリップの波紋：指のまわりだけ、中身の上に薄く */}
      <canvas className="bl-mn-ripples" ref={rippleRef} />
      {/* ずれの影：泡より前（下）に置く */}
      <svg className="bl-mn-slip" ref={slipRef} style={{ display: 'none' }}>
        <defs>
          <linearGradient id="bl-mn-film-color" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffb6e1" /><stop offset=".5" stopColor="#cbbcff" /><stop offset="1" stopColor="#a4e2ff" />
          </linearGradient>
          {/*
            泡の膜：形は角のある膜のまま（ぼかさない）。膜は虹色を薄く透かし、縁は膜の色の細い線、そのすぐ内側に白い光。
            写真のような写実（ほぼ透明な膜と光る線）は、白い地では見えなかったのでやめた ── 見て分かる色のデフォルメにする
          */}
          <filter id="bl-mn-film-fx" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceGraphic" result="film"><feFuncA type="linear" slope=".3" /></feComponentTransfer>
            <feMorphology in="SourceGraphic" operator="erode" radius="1.2" result="in1" />
            <feComposite in="SourceGraphic" in2="in1" operator="out" result="edgeShape" />
            <feComponentTransfer in="edgeShape" result="edge"><feFuncA type="linear" slope=".9" /></feComponentTransfer>
            <feMorphology in="SourceGraphic" operator="erode" radius="3.4" result="in2" />
            <feComposite in="in1" in2="in2" operator="out" result="hlShape" />
            <feFlood floodColor="#fff" floodOpacity=".85" />
            <feComposite in2="hlShape" operator="in" result="hl" />
            <feMerge><feMergeNode in="film" /><feMergeNode in="hl" /><feMergeNode in="edge" /></feMerge>
          </filter>
        </defs>
        <path className="film" filter="url(#bl-mn-film-fx)" />
        {/* 真ん中の線：縁と同じ膜の色の細い線に、白い光を添える */}
        <path className="ridge-hl" /><path className="ridge" />
      </svg>
      {bubbles.map((b) => !b.isGroup && b.id !== mandara.rootId && mandara.around(b.id, null).length > 0 ? (
        <div key={`wrap:${b.id}`} className="bl-mn-wrap" ref={setEl(wrapEls.current, b.id)} style={{ display: 'none' }} />
      ) : null)}
      {bubbles.map((b) => b.isGroup ? b.id === mandara.rootId ? null : (
        <div key={b.id} className="bl-mn-g" ref={setEl(groupEls.current, b.id)}>
          <span data-group={b.id}>{nameOf(b.id)}</span>
        </div>
      ) : (
        /**
         * 泡ごとの組（帯・九枡・泡）は、泡の id を key にした 1 つのまとまり。組に key が無いと、並びの順番で見分けられ、
         * 前の泡が閉じられると後ろの泡の DOM が作り直される（中身の状態が消え、箱の大きさも書かれずペシャンコになる）
         */
        <Fragment key={b.id}>
        {/* 帯は、開いた先の泡のすぐ下（DOM でも直前）。開いた元の中身よりは上 */}
        <svg className="bl-mn-bands"
          ref={(el) => { if (el) bandEls.current.set(b.id, el); else bandEls.current.delete(b.id); }}><path /></svg>
        {/* 曼荼羅九枡：泡のまわりの 8 枡（泡のすぐ下）。押せる枡は、今いる泡のだけ */}
        <svg className="bl-mn-masu" style={{ display: 'none' }}
          ref={(el) => { if (el) masuEls.current.set(b.id, el); else masuEls.current.delete(b.id); }}>
          {OUTER.map((c) => (
            <g key={c} data-c={c} data-masu={b.id === viewpoint.currentId ? c : undefined}
              className={b.id !== viewpoint.currentId ? '' : `${occupied.has(c) ? 'on' : ''}${!viewpoint.isAroundObject && viewpoint.cursor === c ? ' cur' : ''}`}>
              <path />
            </g>
          ))}
          <path className="groove-d" /><path className="groove-l" />
          <path className="edge" />
        </svg>
        <div
          className={`bl-mn-b${b.id !== mandara.rootId ? ' has-header' : ''}`}
          data-id={b.id}
          // 泡は自分の url を名乗る（右クリックでコメントを付けられる。bubbles-ui の `BUBBLE_URL_ATTR` と同じ名前）
          data-bubble-url={b.url || undefined}
          ref={(el) => {
            // 泡の DOM が新しくなったら、前に書いた箱の大きさは忘れる（新しい DOM には、まだ何も書いていない）
            if (el && els.current.get(b.id) !== el) S.current.laid.delete(b.id);
            setEl(els.current, b.id)(el);
          }}
          style={{ display: 'none' }}
        >
          <BubbleChrome id={b.id} url={b.url} title={titleOf(b.id)} hasHeader={b.id !== mandara.rootId}
            render={renderBubble} resizable={!!props.onResize} onTitle={onTitle}
            mark={b.url ? props.renderMark?.(b.url) : undefined} />
        </div>
        {/* 泡の表面：閉じた泡の九枡まるごとにかぶさる 1 枚（押せない。押すのは下の膜） */}
        <div className="bl-mn-sheet" style={{ display: 'none' }}
          ref={(el) => { if (el) sheetEls.current.set(b.id, el); else sheetEls.current.delete(b.id); }} />
        </Fragment>
      ))}
      <div className="bl-mn-ring" ref={ringRef} />
      <div className="bl-mn-cursor" ref={cursorRef} style={{ display: 'none' }} />

      <div className="bl-mn-spots" ref={spotsRef} />
      <div className="bl-mn-drop" ref={dropRef} />
      {hud && (
        <>
          <div className="bl-mn-hud bl-mn-crumb">
            {crumbs.map((b, i) => b.id === viewpoint.currentId
              ? <b key={b.id}>{nameOf(b.id)}</b>
              : <span key={b.id}><button onClick={() => props.onViewpoint(viewpoint.into(b.id))}>{nameOf(b.id)}</button>{i < crumbs.length - 1 ? '›' : ''}</span>)}
          </div>
          <div className="bl-mn-hud bl-mn-tools">
            <span className="bl-mn-mode">{modeLabel}</span>
            <button onClick={() => props.onMode(mode === 'wind' ? 'use' : 'wind')}>風</button>
            <button onClick={() => props.onMode(mode === 'needle' ? 'use' : 'needle')}>針</button>
            <button className={debug ? 'on' : ''} title="親子の関係を見せる（D）" onClick={() => setDebug((d) => !d)}>構</button>
            {props.onSkin && <button onClick={() => props.onSkin?.(skin === 'bubble' ? 'mono' : 'bubble')}>皮</button>}
            {props.onSettings && <button title="設定" onClick={props.onSettings}>⚙</button>}
          </div>
          {/* 地図は枠も地も持たない。膜が開いている間はテンキーが効かないので、数字を消して薄くする（押せるのは点だけ） */}
          <div className={`bl-mn-hud bl-mn-pad${viewpoint.isOpen && !viewpoint.isAroundObject ? ' shut' : ''}`}>
            <MandaraStarMap mandara={mandara} viewpoint={viewpoint} nameOf={nameOf} onViewpoint={props.onViewpoint}
              quiet={viewpoint.isOpen && !viewpoint.isAroundObject} keyPop={keyPop} solid={solidMap} />
            <button className="dim" title="地図を平ら／立体に切り替える" onClick={() => setSolidMap((v) => !v)}>{solidMap ? '立体' : '平ら'}</button>
            <button className="zero" onClick={() => props.onViewpoint(viewpoint.exit(mandara))}>
              <span>{viewpoint.isAroundObject ? '0 物のまわりを出る' : viewpoint.isOpen ? (mandara.isFloating(current.id) ? 'Esc 親へ戻る' : 'Esc 膜を閉じる') : `0 ${current.parentId ? '外へ' : ''}`}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
