"use client";
/**
 * 曼荼羅の海。既存のバブリの画面（旧 `bubbles-ui` の BubbleRoute）を、1 文字も変えずに載せる。
 *
 * 橋渡しするのは 4 つ（`bubble-space-shell` の legacyRouteBridge と同じ）:
 *   - `BubblesContext.openBubble` → 曼荼羅の「開く」。位置の指定（bubble-side-right など）は方向として読む
 *   - `CurrentBubbleContext` → いま描いている泡の id
 *   - `KeyboardFocusContext` → 膜が開いている泡の id（キーボードは膜が開いた泡のもの）
 *   - `BubbleBoxContext` → 中身を描ける箱の大きさ
 */
import { type CSSProperties, type FC, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type Cell, type FirstChild, type OpenOptions, ROW_PREFIX, type ResolveUrl } from '@bublys-org/bubble-mandara';
import { type BubbleSlots, DEFAULT_MANDARA_SETTINGS, MandaraField, type MandaraSettings, type MandaraSkin } from '@bublys-org/bubble-mandara-ui';
import {
  BubbleChromeContext, Bubble, BubbleBoxContext, type BubbleRoute, BubblesContext, CurrentBubbleContext, KeyboardFocusContext,
  CommentMark, OPENING_URL_SELECTOR, anyObjectDragType, createBubble, matchBubbleRoute, parseDragPayload,
} from '@bublys-org/bubbles-ui';
import { type BubbleSpaceApi, BubbleSpaceContext, LayoutRoutesProvider, useBubbleSpace } from '@bublys-org/bubble-layout-feature';
import { bridgeRoutes } from '@bublys-org/bubble-space-shell';
import { type MandaraApi, seedMandara, useMandara } from './useMandara.js';
import { MandaraWorldLine, type MandaraWorldLineOptions } from './MandaraWorldLine.js';
import { MANDARA_SETTINGS_ROUTE, MANDARA_SETTINGS_URL, MandaraSettingsContext } from './MandaraSettingsBubble.js';

/**
 * はじめから開いておく泡。マスを指せば、そこが前例になる。
 * その泡の子をはじめから開いておきたいなら、種ではなく道筋の最初の子（`firstChildrenOf`）で言う
 */
export type MandaraSeed = string | { url: string; cell: Cell };

export type MandaraSeaProps = {
  routes: readonly BubbleRoute[];
  /** 中心に置く泡の url。無ければ、中心の空いた海から始まる */
  rootUrl?: string;
  /** はじめから開いておく泡。マスを指せば、そこが前例になる */
  seeds?: readonly MandaraSeed[];
  /** 泡の札に出す名前。無ければ道筋の type */
  titleOf?: (url: string) => string | undefined;
  /**
   * 最初の子：その url の泡を新しく開いたとき、一緒に開く子と、そのマス。
   * 最初の前例にすぎず、開いたあとはふつうの子（並べ替えればそちらを覚え、親を閉じても引き上げられて残る）
   */
  firstChildrenOf?: (url: string) => readonly FirstChild[] | undefined;
  skin?: MandaraSkin;
  style?: CSSProperties;
  /**
   * 世界線に記録し、URL（`universe@<節>`）と「戻る・進む」につなぐ。
   * 渡すなら、外側に Redux のストアと `MANDARA_ARRANGEMENT_DOMAIN` を足した DomainRegistryProvider が要る。
   */
  worldLine?: MandaraWorldLineOptions;
  /** はじめに居る泡（url）。その泡の中に入り、膜が開いた状態で始まる。記録があれば記録が勝つ */
  startIn?: string;
  /** 外（脇の帯など）から開くための口を受け取る */
  onReady?: (sea: MandaraSeaHandle) => void;
};

export type MandaraSeaHandle = {
  /** 根のマスへ開く（すでに開いていれば、そこへ視点が行く） */
  open: (url: string) => void;
};

/** 大きさを言わない中身が、測れるまでのあいだ使う大きさ */
const DEFAULT_SIZE = { w: 420, h: 320 };
/** 中身から測った大きさの下限（札より小さな泡にしない）。上限は海の大きさ（それより大きい中身は、箱の中で送って見る） */
const MEASURED_MIN = { w: 200, h: 90 };

/** url を札の名前に（道筋の頭＝バブリの名前は落とし、長い id は詰める） */
const shortTitle = (url: string): string => {
  const segs = url.split('?')[0].split('/').filter(Boolean);
  const body = segs.length > 1 ? segs.slice(1) : segs;
  return body.slice(-2).map((s) => (s.length > 12 ? `${s.slice(0, 8)}…` : s)).join(' / ');
};
const SIDE_TO_CELL: Record<string, Cell> = {
  'bubble-side-right': 6, 'bubble-side-left': 4, 'bubble-side-top': 8, 'bubble-side-bottom': 2,
};

const LegacyBody: FC<{
  id: string; url: string; route: BubbleRoute; api: MandaraApi;
  /** 道筋が言った大きさ。言わない中身は null ── 中身なりの大きさを測って知らせる */
  fixed: { w: number; h: number } | null;
  onMeasured: (id: string, size: { w: number; h: number }) => void;
  shift: RefObject<boolean>;
  /** 直前に押した要素。「押した物のそばに開く」の中心を探す手がかり */
  pressed: RefObject<Element | null>;
  /** v2 の海の口の既定値（曼荼羅が答えない問いは、これがそのまま答える） */
  space0: BubbleSpaceApi;
  /** ヘッダー・フッターの差し込み先（中身の `BubbleHeader` / `BubbleFooter` がここへ描かれる） */
  slots: BubbleSlots;
}> = ({ id, url, route, api, fixed, onMeasured, shift, pressed, space0, slots }) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  /**
   * v2（bubble-layout）の口。一覧（`ListSpace`）と v2 の `ObjectView` はこれを見る。
   * ★ v2 の「いまの泡」は渡さない ── 一覧は「岸に貼られた」と受け取り、**自分の中に小さな海を持って**
   *   顔ぶれを並べる。札から開くものは、ここを通って曼荼羅のマスへ出る。
   */
  const space = useMemo<BubbleSpaceApi>(() => ({
    ...space0,
    openBubble: (target, openerId) => api.open(target, openerId ?? id, { replace: shift.current ?? false }) ?? '',
    hasUrl: (target) => api.hasUrl(target),
    canOpen: () => true,
  }), [space0, api, id, shift]);
  const legacyBubble = useMemo(() => Bubble.fromJSON({ ...createBubble(url).toJSON(), id }), [id, url]);
  const context = useMemo(() => ({
    openBubble: (target: string, openerId?: string, openingPosition?: string, options?: { keep?: boolean }) => {
      // 同じ関係の泡は、同じ席に並ぶ。Shift を押しながら開くと、並べずに差し替える
      const keep = options?.keep ?? false;
      const replace = shift.current ?? false;
      let where: OpenOptions = { near: openingPosition ? SIDE_TO_CELL[openingPosition] : undefined };
      /**
       * 「押した所のそばに開く」（origin-side）は、**押した物を中心にした 9 マス**に出す。
       * 押した物＝直前に押した要素から近い ObjectView の印（`data-url`）。この泡の中身の中にあるものだけ。
       * 前例が無いときのマスは、物のまわりでいちばん空いている向き（下・右・上・左）。
       */
      const outer = outerRef.current;
      const mark = pressed.current?.closest?.(OPENING_URL_SELECTOR);
      const url = mark && outer?.contains(mark) ? mark.getAttribute('data-url') : null;
      if (openingPosition === 'origin-side' && outer && mark && url) {
        const box = outer.getBoundingClientRect(), r = mark.getBoundingClientRect();
        const room: [Cell, number][] = [
          [2, box.bottom - r.bottom], [6, box.right - r.right], [8, r.top - box.top], [4, r.left - box.left],
        ];
        // 下と右を先に見る（同じくらい空いていれば下）。高さに対する比で比べる
        room.sort((a, b) => b[1] / (a[0] % 4 === 2 ? box.height : box.width) - a[1] / (b[0] % 4 === 2 ? box.height : box.width));
        where = { center: url, near: room[0][0] };
      }
      return api.open(target, openerId ?? id, { ...where, keep, replace }) ?? 'void_id';
    },
    isOpen: (target: string) => api.hasUrl(target),
    surfaceLeftTop: { x: 0, y: 0 },
  }), [api, id, shift, pressed]);
  /**
   * 箱の大きさは、ここで測る（レイアウトの px ＝ 縮尺の掛かる前）。
   * - 道筋が大きさを言う中身：外の箱を測って `BubbleBoxContext` で配る（今いる泡は箱ごと広がることがある）
   * - 言わない中身：**中身なりの大きさ**（内側の包み）を測って、海に知らせる。旧い海で「中身に合わせて伸びる」
   *   だった泡が、決め打ちの箱で切れないように。
   *   ★ 中身は大きさを **1 つだけ** 言う：幅は**折り返さない幅**（海の幅まで。届いたらそこで折り返す）、高さはその幅での高さ（海の高さまで）。
   *   いまの箱の幅で測ると、仮の箱で折り返した縦長の形を中身の大きさと取り違える
   */
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const outer = outerRef.current, inner = innerRef.current;
    if (!outer || !inner) return;
    const sea = outer.closest<HTMLElement>('.bl-mn');
    const measure = () => {
      const width = outer.offsetWidth, height = outer.offsetHeight;
      if (width > 0 && height > 0) setBox((p) => (p && p.width === width && p.height === height ? p : { width, height }));
      if (fixed) return;
      // 泡の大きさ ＝ 中身 ＋ 器の余白と枠線 ＋ フッター（余白は器が持つ。枠線＋余白の合計は、膜の開け閉めで変わらない）
      const frame = outer.closest<HTMLElement>('.bl-mn-body');
      const cs = frame ? getComputedStyle(frame) : null;
      const px = (...v: string[]) => v.reduce((a, s) => a + (parseFloat(s) || 0), 0);
      const padX = cs ? px(cs.paddingLeft, cs.paddingRight, cs.borderLeftWidth, cs.borderRightWidth) : 0;
      const padY = (cs ? px(cs.paddingTop, cs.paddingBottom, cs.borderTopWidth, cs.borderBottomWidth) : 0) + (slots.footer?.offsetHeight ?? 0);
      const maxW = Math.max(MEASURED_MIN.w, sea?.clientWidth ?? Infinity), maxH = Math.max(MEASURED_MIN.h, sea?.clientHeight ?? Infinity);
      // 折り返すのは、海の幅に届いたときだけ（書くのは値が変わったときだけ ── 測るたびに組み直さない）
      const cap = Number.isFinite(maxW) ? `${Math.max(0, maxW - padX)}px` : '';
      if (inner.style.maxWidth !== cap) inner.style.maxWidth = cap;
      if (inner.offsetWidth > 0 && inner.offsetHeight > 0) {
        onMeasured(id, {
          w: Math.max(MEASURED_MIN.w, Math.min(maxW, Math.ceil(inner.offsetWidth + padX))),
          h: Math.max(MEASURED_MIN.h, Math.min(maxH, Math.ceil(inner.offsetHeight + padY))),
        });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer); ro.observe(inner);
    if (sea) ro.observe(sea);
    if (slots.footer) ro.observe(slots.footer);
    return () => ro.disconnect();
  }, [id, fixed, onMeasured, slots.footer]);
  const Legacy = route.Component as FC<{ bubble: never }>;
  return (
    <div ref={outerRef} style={{ width: '100%', height: '100%', overflow: 'auto' }}>
     <div ref={innerRef} style={fixed ? { width: '100%', height: '100%' } : { display: 'inline-block', width: 'max-content', minWidth: MEASURED_MIN.w, verticalAlign: 'top' }}>
      <BubbleSpaceContext.Provider value={space}>
       <BubbleChromeContext.Provider value={slots}>
        <BubblesContext.Provider value={context as never}>
          <CurrentBubbleContext.Provider value={id}>
            <BubbleBoxContext.Provider value={fixed ? box : null}>
              <Legacy bubble={legacyBubble as never} />
            </BubbleBoxContext.Provider>
          </CurrentBubbleContext.Provider>
        </BubblesContext.Provider>
       </BubbleChromeContext.Provider>
      </BubbleSpaceContext.Provider>
     </div>
    </div>
  );
};

export const MandaraSea: FC<MandaraSeaProps> = ({
  routes: appRoutes, rootUrl, seeds = [], titleOf, firstChildrenOf, skin: skin0 = 'bubble', style, worldLine, startIn, onReady,
}) => {
  /** 海に組み込みで載る泡（設定）を、アプリの道筋に足す */
  const routes = useMemo(() => [...appRoutes, MANDARA_SETTINGS_ROUTE], [appRoutes]);
  const match = useCallback((url: string) => matchBubbleRoute(routes as BubbleRoute[], url), [routes]);
  const resolve = useCallback<ResolveUrl>((url) => {
    const route = match(url);
    if (!route) return null;
    const firstChildren = firstChildrenOf?.(url);
    return firstChildren ? { pattern: String(route.pattern), firstChildren } : { pattern: String(route.pattern) };
  }, [match, firstChildrenOf]);

  const { mandara, viewpoint, world, mode, api } = useMandara(() => {
    const seeded = seedMandara(resolve, rootUrl, seeds);
    const start = startIn ? seeded.mandara.findByUrl(startIn) : undefined;
    return start ? { mandara: seeded.mandara, viewpoint: seeded.viewpoint.into(start.id, true) } : seeded;
  }, resolve);

  useEffect(() => {
    onReady?.({ open: (url) => { api.open(url, api.rootId(), { keep: true }); } });
    // 口は 1 度渡せば足りる（api は変わらない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  /** 中身から測った大きさ（道筋が大きさを言わない泡のぶん） */
  const [measured, setMeasured] = useState<ReadonlyMap<string, { w: number; h: number }>>(() => new Map());
  const onMeasured = useCallback((id: string, size: { w: number; h: number }) => {
    setMeasured((prev) => {
      const was = prev.get(id);
      if (was && Math.abs(was.w - size.w) < 2 && Math.abs(was.h - size.h) < 2) return prev;
      return new Map(prev).set(id, size);
    });
  }, []);
  const [skin, setSkin] = useState<MandaraSkin>(skin0);
  /** 海全体のふるまいの設定（設定の泡が変える） */
  const [settings, setSettings] = useState<MandaraSettings>(DEFAULT_MANDARA_SETTINGS);
  const settingsCtx = useMemo(() => ({ settings, setSettings }), [settings]);
  const openSettings = useCallback(() => { api.open(MANDARA_SETTINGS_URL, api.rootId(), { keep: true }); }, [api]);
  const space0 = useBubbleSpace();
  /** 一覧の中の小さな海が、札を描くのに使う道筋（v2 の形に架けたもの） */
  const layoutRoutes = useMemo(() => bridgeRoutes(routes), [routes]);

  // 「開く」の直前の手つきで Shift が押されていたか（旧 ObjectView は Shift を渡してくれないので、ここで見ておく）
  const shift = useRef(false);
  const pressed = useRef<Element | null>(null);
  useEffect(() => {
    const see = (e: PointerEvent | KeyboardEvent) => {
      shift.current = e.shiftKey;
      if ('clientX' in e && e.target instanceof Element) pressed.current = e.target;
    };
    window.addEventListener('pointerdown', see, true);
    window.addEventListener('keydown', see, true);
    return () => { window.removeEventListener('pointerdown', see, true); window.removeEventListener('keydown', see, true); };
  }, []);

  const sizeOf = useCallback((id: string) => {
    const b = mandara.find(id);
    if (!b || b.isGroup) return null;
    // 人が決めた大きさがあれば、それ（広い所でも勝手に広げない）
    if (b.size) return b.size;
    const opt = match(b.url)?.bubbleOptions;
    const size = opt?.defaultSize;
    // 窓型（fillsContainer）と、画面より大きい中身（表など）は、今いる泡になったら箱ごと広がる
    if (size) return { w: size.width, h: size.height, grow: !!opt?.fillsContainer || size.width >= 1000 };
    return measured.get(id) ?? DEFAULT_SIZE;
  }, [mandara, match, measured]);

  const title = useCallback((id: string) => {
    const b = mandara.find(id);
    if (!b) return '';
    if (b.isGroup) return b.id === mandara.rootId ? '海' : b.pattern.startsWith(ROW_PREFIX) ? '' : 'その他';
    if (b.url === MANDARA_SETTINGS_URL) return '設定';
    return titleOf?.(b.url) ?? shortTitle(b.url);
  }, [mandara, match, titleOf]);

  const renderBubble = useCallback((id: string, slots: BubbleSlots) => {
    const b = mandara.find(id);
    const route = b && match(b.url);
    if (!b || !route) return null;
    const size = route.bubbleOptions?.defaultSize;
    return <LegacyBody id={id} url={b.url} route={route} api={api} shift={shift} pressed={pressed} space0={space0} onMeasured={onMeasured} slots={slots} fixed={size ? { w: size.width, h: size.height } : null} />;
    // 中身は id と url が同じ間は描き直さない（MandaraField の Body）。木が変わっても作り直さなくてよい
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match, api, mandara, space0, onMeasured]);

  /** 泡の角の印 ── その泡の url にコメントがあれば出る（OS の機能） */
  const renderMark = useCallback((url: string) => <CommentMark url={url} />, []);

  /**
   * 海は url を開くだけなので、型は知らなくてよい ── 物の型（`type/…`）を名乗っていれば受ける。
   * 登録済みの型だけに絞ると、登録し忘れた型・まだ読み込んでいないバブリの物が、掴めるのに黙って弾かれる
   */
  const onDropData = useCallback((data: DataTransfer, cell: Cell, hostId: string) => {
    const e = { dataTransfer: data } as never;
    const type = anyObjectDragType(e);
    const url = type && parseDragPayload(e, { acceptTypes: [type] })?.url;
    if (url) api.open(url, hostId, { cell, keep: true });
  }, [api]);

  const canDrop = useCallback((types: readonly string[]) => !!anyObjectDragType({ dataTransfer: { types } } as never), []);

  // キーボードは、膜が開いている泡のもの
  const keyboardFocus = useMemo(
    () => ({ focusedId: viewpoint.isOpen ? viewpoint.currentId : null }),
    [viewpoint.isOpen, viewpoint.currentId],
  );

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', ...style }}>
      {worldLine && <MandaraWorldLine options={worldLine} world={world} restore={api.restore} />}
      <LayoutRoutesProvider routes={layoutRoutes}>
      <MandaraSettingsContext.Provider value={settingsCtx}>
      <KeyboardFocusContext.Provider value={keyboardFocus}>
        <MandaraField
          mandara={mandara}
          viewpoint={viewpoint}
          mode={mode}
          skin={skin}
          renderBubble={renderBubble}
          titleOf={title}
          renderMark={renderMark}
          sizeOf={sizeOf}
          onViewpoint={api.setViewpoint}
          onMandara={api.setMandara}
          onMode={api.setMode}
          onSkin={setSkin}
          slip={settings.slip}
          onSettings={openSettings}
          onClose={api.close}
          onResize={api.resize}
          onDropData={onDropData}
          canDrop={canDrop}
        />
      </KeyboardFocusContext.Provider>
      </MandaraSettingsContext.Provider>
      </LayoutRoutesProvider>
    </div>
  );
};
