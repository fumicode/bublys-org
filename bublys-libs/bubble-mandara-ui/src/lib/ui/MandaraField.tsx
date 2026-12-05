"use client";
/**
 * 曼荼羅の画面。渡された木（Mandara）と視点（Viewpoint）を描き、手つきを言葉にして返す。
 *
 * ★ DOM は平ら。泡は木の深さに関係なく、同じ親（.bl-mn）の直下に並ぶ。
 * ★ 毎フレーム書くのは泡 1 つにつき transform 1 行。React は木が変わったときだけ描き直す。
 * ★ 動きは列幅・行幅の比（Tracks）を補間する。落ち着いたら rAF は止まる。
 */
import { type FC, type ReactNode, memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  type Cell, type Mandara, type NaturalSize, type Placement, type Rect, type Tracks, type Viewpoint, type WindTarget,
  type ObjectAt, applyWind, aroundCellRect, bandPath, cellAtPoint, cellOf, cellRect, colOf, directionOfDigit, easeTracks, layOut, rowOf,
  targetTracks, windTarget,
} from '@bublys-org/bubble-mandara';
import { type MandaraSkin, mandaraCss } from './mandara-css.js';

export type MandaraMode = 'use' | 'wind' | 'needle';

export type MandaraFieldProps = {
  mandara: Mandara;
  viewpoint: Viewpoint;
  mode: MandaraMode;
  skin?: MandaraSkin;
  /** 泡の中身。id と url が同じ間は描き直さない */
  renderBubble: (id: string) => ReactNode;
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
const PAD_ORDER: Cell[] = [7, 8, 9, 4, 5, 6, 1, 2, 3];

/** 要素の画面の矩形。箱を持たない要素（`display: contents` の印）は、子の矩形を合わせる */
const rectOfEl = (el: Element): DOMRect | null => {
  if (getComputedStyle(el).display !== 'contents') return el.getBoundingClientRect();
  const rs = Array.from(el.children).map((c) => c.getBoundingClientRect()).filter((r) => r.width || r.height);
  if (!rs.length) return null;
  const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
  return new DOMRect(l, t, Math.max(...rs.map((r) => r.right)) - l, Math.max(...rs.map((r) => r.bottom)) - t);
};

const Body = memo(function Body({ id, render }: { id: string; url: string; render: (id: string) => ReactNode }) {
  return <>{render(id)}</>;
}, (a, b) => a.id === b.id && a.url === b.url);

type Press =
  | { kind: 'film'; id: string; sx: number; sy: number; gx: number; gy: number; moved: boolean }
  | { kind: 'x'; id: string; sx: number; sy: number }
  | { kind: 'needle'; fromX: boolean; popped: Set<string> }
  | { kind: 'size'; id: string; sx: number; sy: number; w: number; h: number; scale: number }
  | { kind: 'bg' };

export const MandaraField: FC<MandaraFieldProps> = (props) => {
  const { mandara, viewpoint, mode, skin = 'bubble', renderBubble, titleOf, hud = true } = props;
  const P = useRef(props);
  P.current = props;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const els = useRef(new Map<string, HTMLDivElement>());
  const groupEls = useRef(new Map<string, HTMLDivElement>());
  const slotEls = useRef(new Map<Cell, HTMLDivElement>());
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dropRef = useRef<HTMLDivElement | null>(null);
  const bandRef = useRef<SVGPathElement | null>(null);
  const bandOnRef = useRef<SVGPathElement | null>(null);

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
    laid: new Map<string, { w: number; h: number }>(),
    /** 比が落ち着いているか（落ち着いたコマでだけ、箱の大きさを書く） */
    still: true,
    settle: new Map<string, { ox: number; oy: number }>(),
    pan: null as { x: number; y: number } | null,
    drag: null as { id: string; x: number; y: number; target: WindTarget | null } | null,
    /** 角を引いている最中の大きさ（離すまでは木に書かない） */
    sizing: null as { id: string; w: number; h: number } | null,
    hover: null as string | null,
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
    /** 描く。席替えの滑りを新しく始めたら true（もう 1 コマ要る） */
    const draw = (): boolean => {
      let started = false, resizing = false;
      const { mandara: m, viewpoint: v, sizeOf } = P.current;
      const sizing = s.sizing;
      const placements = layOut(
        m, s.tracks, s.rect, sizing ? (id) => (id === sizing.id ? { w: sizing.w, h: sizing.h } : sizeOf(id)) : sizeOf,
        v.currentId, objectRectOf,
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
          if (p?.visible && Math.min(p.region.w, p.region.h) > 30) { g.style.display = ''; put(g, p.region, 3); }
          else g.style.display = 'none';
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
        if (!laid || ((s.still || sizing?.id === b.id) && (Math.abs(laid.w - p.box.cw) > 0.5 || Math.abs(laid.h - p.box.ch) > 0.5))) {
          el.style.width = `${p.box.cw}px`; el.style.height = `${p.box.ch}px`;
          el.style.setProperty('--bl-mn-w', `${p.box.cw}px`);
          s.laid.set(b.id, { w: p.box.cw, h: p.box.ch });
        } else if (Math.abs(laid.w - p.box.cw) > 0.5) {
          shown = p.box.w / laid.w;
          resizing = true;
        }
        el.style.transform = `translate(${x}px,${y}px) scale(${shown})`;
        el.style.setProperty('--bl-mn-inv', Math.min(1 / shown, 7).toFixed(2));
        el.classList.toggle('lite', p.lite);
        el.classList.toggle('small', p.box.scale < 0.6);
        el.classList.toggle('is-open', openIds.has(b.id));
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
      const cur = placements.get(v.currentId);
      const ring = ringRef.current;
      if (ring) {
        const obj = v.center && cur?.box ? cur.objects?.get(v.center) : undefined;
        const innerRect = obj && cur?.box ? aroundCellRect(cur.box, obj, v.cursor) : null;
        ring.classList.toggle('inner', !!innerRect);
        if (innerRect) { ring.style.display = ''; put(ring, innerRect, 3); ring.classList.remove('open'); }
        else if (cur?.visible && m.stageOf(v.currentId) === v.currentId) {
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
      return started || (resizing && !s.still);
    };
    const tick = (t: number) => {
      const k = still ? 1 : 1 - Math.exp(-Math.min(50, t - s.last) / 95);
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

  // 木か視点が変わったら、目標の比を出し直して動かす
  useLayoutEffect(() => {
    S.current.targets = targetTracks(mandara, viewpoint, S.current.pan);
    kick.current();
  }, [mandara, viewpoint]);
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
    const prick = (press: Extract<Press, { kind: 'needle' }>, clientX: number, clientY: number) => {
      const { mandara: m } = P.current;
      const id = idOf(document.elementFromPoint(clientX, clientY));
      if (!id || id === m.rootId || !m.has(id) || press.popped.has(id)) return;
      press.popped.add(id);
      close(id);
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
      } else if ((target.closest('.bl-mn-x') || target.closest('.bl-mn-close')) && id) press = { kind: 'x', id, sx: at.x, sy: at.y };
      else if (md === 'needle') { press = { kind: 'needle', fromX: false, popped: new Set() }; prick(press, e.clientX, e.clientY); }
      else if (target.closest('.bl-mn-film') && id) {
        const sc = s.screen.get(id) ?? { x: at.x, y: at.y };
        press = { kind: 'film', id, sx: at.x, sy: at.y, gx: at.x - sc.x, gy: at.y - sc.y, moved: false };
      } else if (!id) press = { kind: 'bg' };
    };
    const onMove = (e: PointerEvent) => {
      if (!press) return;
      const { mandara: m, mode: md } = P.current;
      const at = local(e);
      if (press.kind === 'x' && Math.hypot(at.x - press.sx, at.y - press.sy) > 3) {
        press = { kind: 'needle', fromX: true, popped: new Set() };
        P.current.onMode('needle');
      }
      if (press.kind === 'needle') { prick(press, e.clientX, e.clientY); return; }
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
        if (md !== 'use') P.current.onMode('use');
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
    const onCancel = () => { press = null; s.drag = null; s.sizing = null; showDrop(null); kick.current(); };
    const onOver = (e: PointerEvent) => {
      const id = idOf(e.target);
      if (id !== s.hover) { s.hover = id; kick.current(); }
    };
    // ホイール：膜が閉じていれば海が受ける。開いた中身の上なら中身が受ける
    const onWheel = (e: WheelEvent) => {
      const { mandara: m, viewpoint: v } = P.current;
      const target = e.target as Element;
      if (v.isOpen && target.closest('.bl-mn-b.is-open')) return;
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
      if (e.key === 'Escape') {
        if (md !== 'use') P.current.onMode('use'); else P.current.onViewpoint(v.exit(m));
        if (typing) t?.blur();
        e.preventDefault();
        return;
      }
      if (typing) return;
      // テンキーの無いキーボード用：7 8 9 / u i o / j k l がテンキーの 9 マス、m が 0
      const ALT: Record<string, string> = { u: '4', i: '5', o: '6', j: '1', k: '2', l: '3', m: '0' };
      const digit = /^[0-9]$/.test(e.key) ? e.key : ALT[e.key.toLowerCase()] ?? null;
      /**
       * 膜が開いている間、キーは中身のもの。こちらが受けるのは、
       * - テンキーの 0（閉じる）
       * - 中身が使わなかった（preventDefault しなかった）5：内の泡があれば、内の輪へ入る
       * - 内の輪を指している間の、送る・入る・出る
       */
      if (v.isOpen && !v.isAroundObject) {
        if (e.code === 'Numpad0') { P.current.onViewpoint(v.exit(m)); e.preventDefault(); }
        else if (!e.defaultPrevented && (digit === '5' || e.key === 'Enter')) {
          const next = v.enter(m);
          if (next !== v) { P.current.onViewpoint(next); e.preventDefault(); }
        }
        return;
      }
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (arrows[e.key]) { P.current.onViewpoint(v.move(...arrows[e.key])); e.preventDefault(); return; }
      if (e.key === 'Enter') { P.current.onViewpoint(v.enter(m)); e.preventDefault(); return; }
      if (digit) {
        const d = Number(digit);
        e.preventDefault();
        if (d === 0) P.current.onViewpoint(v.exit(m));
        else if (d === 5) P.current.onViewpoint(v.enter(m));
        else { const { dx, dy } = directionOfDigit(d as Cell); P.current.onViewpoint(v.move(dx, dy)); }
        return;
      }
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
      window.removeEventListener('blur', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const bubbles = useMemo(() => mandara.all(), [mandara]);
  const current = mandara.get(viewpoint.currentId);
  // 名前の無い泡（並び）は道筋に出さない
  const crumbs = useMemo(
    () => mandara.ancestorsOf(viewpoint.currentId).reverse().filter((b) => b.id === viewpoint.currentId || titleOf(b.id) !== ''),
    [mandara, viewpoint.currentId, titleOf],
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
      {bubbles.map((b) => b.isGroup ? b.id === mandara.rootId ? null : (
        <div key={b.id} className="bl-mn-g" ref={setEl(groupEls.current, b.id)}>
          <span data-group={b.id}>{titleOf(b.id)}</span>
        </div>
      ) : (
        <div
          key={b.id}
          className="bl-mn-b"
          data-id={b.id}
          ref={setEl(els.current, b.id)}
          style={{ display: 'none' }}
        >
          <div className="bl-mn-body"><Body id={b.id} url={b.url} render={renderBubble} /></div>
          <div className="bl-mn-film">
            {b.id !== mandara.rootId && <button className="bl-mn-x" title="閉じる（子は残る。Shift で中身ごと。押したまま引くと針）">×</button>}
          </div>
          <div className="bl-mn-tag">{titleOf(b.id)}</div>
          {mandara.isFloating(b.id) && <button className="bl-mn-close" title="閉じる（子は残る。Shift で中身ごと）">×</button>}
          {props.onResize && <div className="bl-mn-size" title="引いて大きさを変える" />}
        </div>
      ))}
      {OUTER.map((c) => (
        <div key={c} className="bl-mn-slot" style={{ display: 'none' }}
          ref={(el) => { if (el) slotEls.current.set(c, el); else slotEls.current.delete(c); }}>{c}</div>
      ))}
      <div className="bl-mn-ring" ref={ringRef} />
      <div className="bl-mn-drop" ref={dropRef} />
      {hud && (
        <>
          <div className="bl-mn-hud bl-mn-crumb">
            {crumbs.map((b, i) => b.id === viewpoint.currentId
              ? <b key={b.id}>{titleOf(b.id)}</b>
              : <span key={b.id}><button onClick={() => props.onViewpoint(viewpoint.into(b.id))}>{titleOf(b.id)}</button>{i < crumbs.length - 1 ? '›' : ''}</span>)}
          </div>
          <div className="bl-mn-hud bl-mn-tools">
            <span className="bl-mn-mode">{modeLabel}</span>
            <button onClick={() => props.onMode(mode === 'wind' ? 'use' : 'wind')}>風</button>
            <button onClick={() => props.onMode(mode === 'needle' ? 'use' : 'needle')}>針</button>
            {props.onSkin && <button onClick={() => props.onSkin?.(skin === 'bubble' ? 'mono' : 'bubble')}>皮</button>}
          </div>
          {/* 膜が開いている間はテンキーが効かないので、小窓も畳む（使っている中身に重ねない） */}
          <div className={`bl-mn-hud bl-mn-pad${viewpoint.isOpen && !viewpoint.isAroundObject ? ' shut' : ''}`}>
            {(!viewpoint.isOpen || viewpoint.isAroundObject) && PAD_ORDER.map((c) => {
              const b = viewpoint.isAroundObject
                ? mandara.at(current.id, c, viewpoint.center)
                : c === 5 && current.hasSelf ? current : mandara.at(current.id, c);
              return (
                <button key={c} className={`${c === viewpoint.cursor ? 'cur' : ''} ${b ? '' : 'empty'}`}
                  onClick={() => props.onViewpoint(c === viewpoint.cursor ? viewpoint.enter(mandara) : viewpoint.pointAt(c))}>
                  <i>{c}</i><span>{b ? titleOf(b.id) : ''}</span>
                </button>
              );
            })}
            <button className="zero" onClick={() => props.onViewpoint(viewpoint.exit(mandara))}>
              <span>{viewpoint.isAroundObject ? '0 物のまわりを出る' : viewpoint.isOpen ? (mandara.isFloating(current.id) ? 'Esc 親へ戻る' : 'Esc 膜を閉じる') : `0 ${current.parentId ? '外へ' : ''}`}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
