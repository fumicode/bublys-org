"use client";
/**
 * 曼荼羅の画面。渡された木（Mandara）と視点（Viewpoint）を描き、手つきを言葉にして返す。
 *
 * ★ DOM は平ら。泡は木の深さに関係なく、同じ親（.bl-mn）の直下に並ぶ。
 * ★ 毎フレーム書くのは泡 1 つにつき transform 1 行。React は木が変わったときだけ描き直す。
 * ★ 動きは列幅・行幅の比（Tracks）を補間する。落ち着いたら rAF は止まる。
 */
import { type FC, type ReactNode, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  type Cell, type Mandara, type NaturalSize, type Placement, type Rect, type Tracks, type Viewpoint, type WindTarget,
  type ObjectAt, applyWind, aroundCellRect, bandPath, cellAtPoint, cellOf, cellRect, colOf, directionOfDigit, easeTracks, layOut, rowOf,
  type Point, type SpotBox, NEEDLE, placeSpots, targetTracks, touches, windTarget,
} from '@bublys-org/bubble-mandara';
import { type MandaraSkin, mandaraCss } from './mandara-css.js';
import { type KeyPop, MandaraStarMap } from './MandaraStarMap.js';

export type MandaraMode = 'use' | 'wind' | 'needle';

export type MandaraFieldProps = {
  mandara: Mandara;
  viewpoint: Viewpoint;
  mode: MandaraMode;
  skin?: MandaraSkin;
  /** 泡の中身。id と url が同じ間は描き直さない */
  renderBubble: (id: string, slots: BubbleSlots) => ReactNode;
  titleOf: (id: string) => string;
  /** 中身の自前の大きさ（グループは null）。`grow` は広い所で箱ごと広がる中身 */
  sizeOf: (id: string) => NaturalSize | null;
  onViewpoint: (v: Viewpoint) => void;
  onMandara: (m: Mandara) => void;
  onMode: (m: MandaraMode) => void;
  onSkin?: (s: MandaraSkin) => void;
  /** 泡を閉じる（×・針・Delete）。withChildren は Shift を押していたとき（中身ごと閉じる） */
  onClose: (id: string, withChildren: boolean) => void;
  /** 右下の角を引いて、泡の大きさを決めた（中身の px） */
  onResize?: (id: string, size: { w: number; h: number }) => void;
  /** 外から掴んできたもの（HTML5 のドラッグ）をマスへ落とした */
  onDropData?: (data: DataTransfer, cell: Cell) => void;
  /** 受け取れる種類か（dragover では中身を読めないので、種類の名前だけで決める）。無ければ何でも受ける */
  canDrop?: (types: readonly string[]) => boolean;
  /** テンキーの小窓・パンくず・道具を出すか */
  hud?: boolean;
};

const CSS = mandaraCss();
const OUTER: Cell[] = [1, 2, 3, 4, 6, 7, 8, 9];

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
}> = ({ id, url, title, hasHeader, resizable, render, onTitle }) => {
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
          <button className="bl-mn-hold" title="掴む・放す（掴んだ泡は膜が開いたまま、縮まない。Shift＋押すでも）">
            <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true">
              <path d="M6 1.5h4l-.6 4.2 2.6 2.3H4l2.6-2.3zM8 8v6.5" fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </button>
          <button className="bl-mn-x" title="閉じる（子は残る。Shift で中身ごと。押したまま引くと針）">×</button>
        </div>
      )}
      {resizable && <div className="bl-mn-size" title="引いて大きさを変える" />}
    </>
  );
};

type Press =
  | { kind: 'film'; id: string; sx: number; sy: number; gx: number; gy: number; moved: boolean }
  | { kind: 'x'; id: string; sx: number; sy: number }
  | { kind: 'needle'; fromX: boolean; popped: Set<string>; last: Point | null }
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
  const slotEls = useRef(new Map<Cell, HTMLDivElement>());
  const ringRef = useRef<HTMLDivElement | null>(null);
  /** 針の急所を描く入れ物 */
  const spotsRef = useRef<HTMLDivElement | null>(null);
  const dropRef = useRef<HTMLDivElement | null>(null);
  const bandRef = useRef<SVGPathElement | null>(null);
  const bandOnRef = useRef<SVGPathElement | null>(null);
  /** デバッグ用：親子の関係を重ねて見せる */
  const debugRef = useRef<SVGSVGElement | null>(null);
  const [debug, setDebug] = useState(false);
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
    /** 針の急所：泡の箱の中の比（一度出たら泡に貼り付く）と、いま画面のどこにあるか */
    spots: new Map<string, { fx: number; fy: number }>(),
    spotAt: new Map<string, Point>(),
    rect: { x: 0, y: 0, w: 0, h: 0 } as Rect,
    raf: 0, last: 0,
  });

  const kick = useRef(() => { /* 下で差し替える */ });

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
    /** 描く。席替えの滑りを新しく始めたら true（もう 1 コマ要る） */
    const draw = (): boolean => {
      let started = false, resizing = false;
      const { mandara: m, viewpoint: v, sizeOf } = P.current;
      const sizing = s.sizing;
      const placements = layOut(
        m, s.tracks, s.rect, sizing ? (id) => (id === sizing.id ? { w: sizing.w, h: sizing.h } : sizeOf(id)) : sizeOf,
        v.currentId, objectRectOf, v.held,
      );
      s.placements = placements;
      const cursorCell: Cell = s.pan ? cellOf(s.pan.x, s.pan.y) : v.cursor;
      const hot = s.pan ? undefined : m.at(v.currentId, v.cursor, v.center)?.id;
      // 膜が開いている泡（内の泡が開いている間は、その親も）
      const openIds = new Set(v.openIds(m));
      const depthOf = (id: string) => { let n = 0, f = m.floatRootOf(id); while (f?.parentId) { n++; f = m.floatRootOf(f.parentId); } return n; };
      let d = '', dOn = '';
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
          if (p?.visible && hugged && Math.min(hugged.w, hugged.h) > 30) { wrap.style.display = ''; put(wrap, hugged, 2); }
          else wrap.style.display = 'none';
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
      // 帯は「開いた元」から。親が誰でも引く
      for (const b of m.all()) {
        const p = placements.get(b.id), at = s.screen.get(b.id);
        if (!b.openerId || !p?.box || !at || Math.min(p.box.w, p.box.h) <= 14) continue;
        /**
         * 帯の根は「9 マスの中心」── 物のまわりに座っている泡は、その物から引く（並びの中の泡は、並びの中心から）。
         * ただし浮いている泡から開いた泡は、開いた泡から引く（物は同じでも、開いたのはその泡）
         */
        const op = placements.get(b.openerId), oat = s.screen.get(b.openerId);
        const f = m.floatRootOf(b.id);
        const fromObject = f?.center && f.parentId && !m.isFloating(b.openerId)
          ? placements.get(f.parentId)?.objects?.get(f.center) : undefined;
        const from = fromObject ?? (op?.box && oat ? { x: oat.x, y: oat.y, w: op.box.w, h: op.box.h } : null);
        if (!from) continue;
        const path = bandPath(from, { x: at.x, y: at.y, w: p.box.w, h: p.box.h }, fromObject ? 2 : 5);
        if (b.id === hot || b.id === s.hover || (b.openerId === s.hover && b.openerId !== m.rootId)) dOn += path;
        else d += path;
      }
      bandRef.current?.setAttribute('d', d);
      bandOnRef.current?.setAttribute('d', dOn);
      drawDebug(m, placements);
      // 手前の面（物から開いた泡）に今いる間、奥の面は薄くなる
      stageRef.current?.classList.toggle('has-front', m.isFloating(v.currentId));
      const cur = placements.get(v.currentId);
      const ring = ringRef.current;
      if (ring) {
        const obj = v.center && cur?.box ? cur.objects?.get(v.center) : undefined;
        const innerRect = obj && cur?.box ? aroundCellRect(cur.box, obj, v.cursor) : null;
        ring.classList.toggle('inner', !!innerRect);
        if (innerRect) { ring.style.display = ''; put(ring, innerRect, 3); ring.classList.remove('open'); }
        else if (cur?.visible && Math.min(cellRect(cur, cursorCell).w, cellRect(cur, cursorCell).h) > 12) {
          // 手前の面の泡も、自分の 9 マスを持つ（輪の出し方は同じ）
          ring.style.display = ''; put(ring, cellRect(cur, cursorCell), 3); ring.classList.toggle('open', v.isOpen);
        } else ring.style.display = 'none';
      }
      for (const c of OUTER) {
        const el = slotEls.current.get(c);
        if (!el) continue;
        const r = cur?.visible && !m.isFloating(v.currentId) && !m.at(v.currentId, c) ? cellRect(cur, c) : null;
        if (!r || Math.min(r.w, r.h) < 26) { el.style.display = 'none'; continue; }
        el.style.display = ''; put(el, r, 5);
      }
      for (const id of s.laid.keys()) if (!m.has(id)) s.laid.delete(id);
      drawSpots(m, placements, depthOf);
      return started || (resizing && !s.still);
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
      }
      for (const el of have.values()) el.remove();
    };
    const tick = (t: number) => {
      // 落ち着くまでの時定数 190ms（速すぎると「ギュッと一瞬で動く」になって目が追えない）
      const k = still ? 1 : 1 - Math.exp(-Math.min(50, t - s.last) / 190);
      s.last = t;
      let moving = false;
      const next = new Map<string, Tracks>();
      for (const [id, to] of s.targets) {
        const e = easeTracks(s.tracks.get(id), to, k);
        next.set(id, e.tracks);
        if (e.moving) moving = true;
      }
      s.tracks = next;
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
    return () => { if (s.raf) cancelAnimationFrame(s.raf); s.raf = 0; };
  }, []);

  // 針に入った・出た：急所を出す・消す
  useLayoutEffect(() => { kick.current(); }, [mode]);
  // 木か視点が変わったら、目標の比を出し直して動かす
  useLayoutEffect(() => {
    S.current.targets = targetTracks(mandara, viewpoint, S.current.pan);
    kick.current();
  }, [mandara, viewpoint]);
  // デバッグ表示を切り替えたら描き直す
  useEffect(() => { kick.current(); }, [debug]);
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
      for (const el of Array.from(body.querySelectorAll('[data-url]'))) {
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
    const close = (id: string, withChildren = false) => { burst(id); P.current.onClose(id, withChildren); };
    /** 針が前の位置から今の位置まで動くあいだに触れた急所の泡を消す（泡そのものに触れても消えない） */
    const prick = (press: Extract<Press, { kind: 'needle' }>, to: Point) => {
      const { mandara: m } = P.current;
      const from = press.last ?? to;
      press.last = to;
      for (const [id, q] of s.spotAt) {
        if (press.popped.has(id) || !m.has(id) || !touches(q, from, to)) continue;
        press.popped.add(id);
        close(id);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const { mandara: m, viewpoint: v, mode: md } = P.current;
      const target = e.target as Element;
      if (target.closest('.bl-mn-hud')) return;
      const gid = (target as HTMLElement).dataset?.group;
      if (gid && m.has(gid)) { P.current.onViewpoint(v.into(gid).pointAt(m.childrenOf(gid)[0]?.cell ?? 5)); return; }
      const id = idOf(target), at = local(e);
      const box = id ? s.placements.get(id)?.box : null;
      if (target.closest('.bl-mn-size') && id && box) {
        press = { kind: 'size', id, sx: at.x, sy: at.y, w: box.cw, h: box.ch, scale: box.scale };
        e.preventDefault();
      } else if (target.closest('.bl-mn-hold') && id) {
        P.current.onViewpoint(v.toggleHold(id));
        e.preventDefault();
      } else if (target.closest('.bl-mn-x') && id) press = { kind: 'x', id, sx: at.x, sy: at.y };
      else if (md === 'needle') {
        // 針は中身に触れない：文字選びや引きずりを始めさせない（始まると pointercancel で針が途切れる）
        e.preventDefault();
        press = { kind: 'needle', fromX: false, popped: new Set(), last: null };
        prick(press, at);
      }
      // 膜とヘッダーは同じもの：押せば膜を押した、引けば風
      else if ((target.closest('.bl-mn-film') || target.closest('.bl-mn-header')) && id) {
        const sc = s.screen.get(id) ?? { x: at.x, y: at.y };
        press = { kind: 'film', id, sx: at.x, sy: at.y, gx: at.x - sc.x, gy: at.y - sc.y, moved: false };
      } else if (!id) press = { kind: 'bg' };
    };
    const onMove = (e: PointerEvent) => {
      s.pointer = local(e);
      if (!press) return;
      const { mandara: m, mode: md } = P.current;
      const at = local(e);
      if (press.kind === 'x' && Math.hypot(at.x - press.sx, at.y - press.sy) > 3) {
        // × から引き出した針：急所はここから現れる（現れた瞬間には刺さらない）
        press = { kind: 'needle', fromX: true, popped: new Set(), last: at };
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
        s.drag = { id: press.id, x: at.x - press.gx, y: at.y - press.gy, target };
        showDrop(target);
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
      if (p.kind === 'needle') { if (p.fromX) P.current.onMode('use'); return; }   // × から始めた針は、離したら終わる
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
        if (e.shiftKey && md === 'use' && m.has(p.id)) P.current.onViewpoint(v.toggleHold(p.id));
        else if (md !== 'use') P.current.onMode('use');
        else if (m.has(p.id)) P.current.onViewpoint(v.tap(m, p.id));
        return;
      }
      const drag = s.drag;
      s.drag = null;
      if (drag) {
        s.released = drag.id;                               // 掴んでいた所から、落ち着く所へ滑らせる（draw）
        const at = local(e);
        if (drag.target) P.current.onMandara(applyWind(m, drag.id, drag.target, at.x, at.y));
      }
      kick.current();
    };
    // 針を持っている間は、何も引きずり始めない
    const onDragStart = (e: DragEvent) => { if (press?.kind === 'needle' || press?.kind === 'x') e.preventDefault(); };
    const onCancel = () => { press = null; s.drag = null; s.sizing = null; showDrop(null); kick.current(); };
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
      s.targets = targetTracks(m, v.isOpen ? v.closed() : v, s.pan);
      kick.current();
      window.clearTimeout(panTimer);
      panTimer = window.setTimeout(() => {
        const pan = s.pan;
        s.pan = null;
        if (!pan) return;
        const now = P.current.viewpoint, cell = cellOf(pan.x, pan.y);
        if (cell === now.cursor) { s.targets = targetTracks(P.current.mandara, now, null); kick.current(); }
        else P.current.onViewpoint(now.pointAt(cell));
      }, 170);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const { mandara: m, viewpoint: v, mode: md } = P.current;
      const t = e.target as HTMLElement | null;
      const typing = !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
      /** 押したキーで起きたことを、地図にぽわんと出す */
      const pop = (kind: KeyPop['kind'], key: string, dx = 0, dy = 0) =>
        setKeyPop((q) => ({ seq: (q?.seq ?? 0) + 1, kind, key, dx, dy }));
      if (e.key === 'Escape') {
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
      if (d !== null) {
        e.preventDefault();
        if (d === 0) { P.current.onViewpoint(v.exit(m)); pop('out', '0'); }
        else if (d === 5) { P.current.onViewpoint(v.enter(m)); pop('in', '5'); }
        else { const { dx, dy } = directionOfDigit(d as Cell); P.current.onViewpoint(v.move(dx, dy)); pop('move', String(d), dx, dy); }
        return;
      }
      if (e.key === 'D' || e.key === 'd') { setDebug((d) => !d); e.preventDefault(); return; }
      if (e.key === 'Delete') {
        const c = m.at(v.currentId, v.cursor, v.center);
        if (c) { close(c.id, e.shiftKey); e.preventDefault(); }
      }
    };
    // 外から掴んできたもの（HTML5 のドラッグ）：今いる泡のマスへ落とす
    const dropCell = (e: DragEvent): Cell | null => {
      const cur = s.placements.get(P.current.viewpoint.currentId);
      if (!cur) return null;
      const at = local(e), c = cellAtPoint(cur, at.x, at.y);
      return c && c !== 5 ? c : null;
    };
    const onDragOver = (e: DragEvent) => {
      if (!P.current.onDropData || e.defaultPrevented || !e.dataTransfer) return;
      if (P.current.canDrop && !P.current.canDrop(Array.from(e.dataTransfer.types))) return;
      const c = dropCell(e), cur = s.placements.get(P.current.viewpoint.currentId);
      if (!c || !cur) { showDrop(null); return; }
      e.preventDefault();
      showDrop({ rect: cellRect(cur, c) });
    };
    const onDrop = (e: DragEvent) => {
      showDrop(null);
      if (!P.current.onDropData || e.defaultPrevented || !e.dataTransfer) return;
      const c = dropCell(e);
      if (!c) return;
      e.preventDefault();
      P.current.onDropData(e.dataTransfer, c);
    };
    const onDragLeave = () => showDrop(null);

    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerover', onOver);
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('dragover', onDragOver);
    stage.addEventListener('drop', onDrop);
    stage.addEventListener('dragleave', onDragLeave);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('blur', onCancel);
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(panTimer);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerover', onOver);
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('dragover', onDragOver);
      stage.removeEventListener('drop', onDrop);
      stage.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('blur', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const bubbles = useMemo(() => mandara.all(), [mandara]);
  const current = mandara.get(viewpoint.currentId);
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
    >
      <style>{CSS}</style>
      <svg className="bl-mn-bands"><path ref={bandRef} /><path ref={bandOnRef} className="on" /></svg>
      <svg className="bl-mn-debug" ref={debugRef} />
      {bubbles.map((b) => !b.isGroup && b.id !== mandara.rootId && mandara.around(b.id, null).length > 0 ? (
        <div key={`wrap:${b.id}`} className="bl-mn-wrap" ref={setEl(wrapEls.current, b.id)} style={{ display: 'none' }} />
      ) : null)}
      {bubbles.map((b) => b.isGroup ? b.id === mandara.rootId ? null : (
        <div key={b.id} className="bl-mn-g" ref={setEl(groupEls.current, b.id)}>
          <span data-group={b.id}>{nameOf(b.id)}</span>
        </div>
      ) : (
        <div
          key={b.id}
          className={`bl-mn-b${b.id !== mandara.rootId ? ' has-header' : ''}`}
          data-id={b.id}
          ref={setEl(els.current, b.id)}
          style={{ display: 'none' }}
        >
          <BubbleChrome id={b.id} url={b.url} title={titleOf(b.id)} hasHeader={b.id !== mandara.rootId}
            render={renderBubble} resizable={!!props.onResize} onTitle={onTitle} />
        </div>
      ))}
      {OUTER.map((c) => (
        <div key={c} className="bl-mn-slot" style={{ display: 'none' }}
          ref={(el) => { if (el) slotEls.current.set(c, el); else slotEls.current.delete(c); }}>{c}</div>
      ))}
      <div className="bl-mn-ring" ref={ringRef} />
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
          </div>
          {/* 地図は枠も地も持たない。膜が開いている間はテンキーが効かないので、数字を消して薄くする（押せるのは点だけ） */}
          <div className={`bl-mn-hud bl-mn-pad${viewpoint.isOpen && !viewpoint.isAroundObject ? ' shut' : ''}`}>
            <MandaraStarMap mandara={mandara} viewpoint={viewpoint} nameOf={nameOf} onViewpoint={props.onViewpoint}
              quiet={viewpoint.isOpen && !viewpoint.isAroundObject} keyPop={keyPop} />
            <button className="zero" onClick={() => props.onViewpoint(viewpoint.exit(mandara))}>
              <span>{viewpoint.isAroundObject ? '0 物のまわりを出る' : viewpoint.isOpen ? (mandara.isFloating(current.id) ? 'Esc 親へ戻る' : 'Esc 膜を閉じる') : `0 ${current.parentId ? '外へ' : ''}`}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
