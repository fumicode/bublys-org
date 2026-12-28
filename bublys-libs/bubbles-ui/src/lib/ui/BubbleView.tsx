import { FC, useMemo, useState, useContext, useLayoutEffect, memo, useCallback, useEffect, useRef } from "react";
import styled from "styled-components";
import { Bubble } from "../Bubble.domain.js";
import { Point2, Vec2, CoordinateSystem, SmartRect, Layer } from "@bublys-org/bubbles-ui-util";
import { useMyRectObserver } from "../hooks/useMyRect.js";
import { useBubbleDrag } from "../hooks/useBubbleDrag.js";
import { useBubbleResize } from "../hooks/useBubbleResize.js";
import { useWheelLayerNavigation } from "../hooks/useWheelLayerNavigation.js";
import { useAppDispatch } from "@bublys-org/state-management";
import { renderBubble, updateBubble, finishBubbleAnimation, focusBubble } from "../state/bubbles-slice.js";
import { BubblesContext } from "../bubble-routing/BubbleRouting.js";
import { useBubbleRefsOptional } from "../context/BubbleRefsContext.js";
import { measureViewport } from "../utils/measure-viewport.js";
import { useUniverseId } from "../context/UniverseContext.js";
import { CloseIcon, ToggleSizeIcon, LayerUpIcon, LayerDownIcon } from "./BubbleIcons.js";
import { BubbleSkeleton, isTooSmallToRead } from "./BubbleSkeleton.js";
import { cornerRadiusFor, type BandSide } from "@bublys-org/bubble-layout-ui";
import { useHeaderShift } from "../hooks/useHeaderShift.js";
import { useShowreEdges } from "../showre/ShowreContext.js";
import { TUBE_THICKNESS } from "../showre/tube.js";
import { isSmallScreen } from '../utils/narrow-screen.js';
import { BUBBLE_URL_ATTR, OPENING_URL_SELECTOR } from "../url-menu/urlTarget.js";
import { CommentMark } from "../comment/CommentMark.js";

/**
 * 長いslug（UUIDなど）を省略表示する
 * 20文字以上の場合: 前2文字 + ... + 後4文字
 */
const abbreviateSlug = (slug: string): { text: string; isAbbreviated: boolean } => {
  if (slug.length >= 20) {
    return {
      text: `${slug.slice(0, 2)}…${slug.slice(-4)}`,
      isAbbreviated: true,
    };
  }
  return { text: slug, isAbbreviated: false };
};

/**
 * URLをパースしてスタイル付きで表示するコンポーネント
 * memo化して不要な再レンダリングを防止
 * CSSのdirection:rtlで右端から表示（強制リフローを完全に回避）
 *
 * 文法: 各セグメントは `<name>` または `<name>@<snapshot>` で、`@<snapshot>` は
 * 「at this snapshot」を表すスナップショット指定子（universe@<node> 等）。
 * @ とその後ろを専用スタイルで描き、name と区別する。
 */
const splitAtSnapshot = (segment: string): { name: string; snapshot: string | null } => {
  const i = segment.indexOf("@");
  if (i < 0) return { name: segment, snapshot: null };
  return { name: segment.slice(0, i), snapshot: segment.slice(i + 1) };
};

const StyledUrl: FC<{ url: string }> = memo(({ url }) => {
  const segments = useMemo(() => url.split("/").filter(Boolean), [url]);

  return (
    <div className="e-styled-url">
      <div className="e-styled-url-inner">
        {segments.map((segment, index) => {
          const { name, snapshot } = splitAtSnapshot(segment);
          const { text: nameText, isAbbreviated: nameAbbr } = abbreviateSlug(name);
          const snapshotAbbr = snapshot !== null ? abbreviateSlug(snapshot) : null;
          return (
            <span key={index} className="e-url-segment">
              {index > 0 && <span className="e-url-separator">/</span>}
              <span
                className={`e-url-slug ${nameAbbr ? "e-abbreviated" : ""}`}
                title={nameAbbr ? name : undefined}
              >
                {nameText}
              </span>
              {snapshot !== null && snapshotAbbr !== null && (
                <span
                  className="e-url-snapshot"
                  title={snapshotAbbr.isAbbreviated ? snapshot : undefined}
                >
                  <span className="e-url-at">@</span>
                  <span className="e-url-snapshot-node">{snapshotAbbr.text}</span>
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
});

const HEADER_PROXIMITY_THRESHOLD = 40;

type BubbleProps = {
  bubble: Bubble;

  position?: Point2; // 位置を指定するためのオプション rectのほうが優先される
  vanishingPoint?: Point2; // バニシングポイントを指定するためのオプション

  layerIndex?: number;
  zIndex?: number;
  isFocused?: boolean;
  contentBackground?: string; // コンテンツ背景色（デフォルト: white）
  /** 帯（リンク）が着いている辺。その辺の角を角張らせる（帯の直線の縁が角丸からはみ出さないように） */
  linkedEdges?: BandSide[];
  /** ホバーの出入り（帯をホバー時だけ出すのに使う） */
  onHoverChange?: (hovered: boolean) => void;
  /**
   * 岸に着いている。見た目は同じで、置き方だけ変わる: 海では absolute で position に置くが、
   * 岸では帯の並び（flex）の中に relative で収まる。ヘッダーのドラッグは辺の移動 / 引き剥がし
   */
  docked?: boolean;
  lightweightMode?: boolean; // 軽量モード: box-shadow・transition・backdrop-filter を省略

  children?: React.ReactNode; // Bubbleか、Layoutか、Panelか。 Panelが最もベーシック
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void; // クリックイベントハンドラ
  onCloseClick?: (bubble: Bubble) => void;
  onMove?: (bubble: Bubble) => void;
  onLayerDownClick?: (bubble: Bubble) => void;
  onLayerUpClick?: (bubble: Bubble) => void;
  onResize?: (bubble: Bubble) => void;

  // デバッグ用コールバック（オプション）
  onDebugRects?: (rects: SmartRect[]) => void;
};

const BubbleViewInner: FC<BubbleProps> = ({
  bubble,
  children,
  layerIndex,
  zIndex,
  isFocused = false,
  contentBackground = "white",
  linkedEdges,
  onHoverChange,
  docked = false,
  lightweightMode = false,
  position,
  vanishingPoint,
  onClick,
  onCloseClick,
  onLayerDownClick,
  onLayerUpClick,
  onMove,
  onResize,
  onDebugRects,
}) => {
  position = position || { x: 0, y: 0 };
  vanishingPoint = vanishingPoint || new Vec2({ x: 0, y: 0 });

  const vanishingPointRelative = useMemo(
    () => new Vec2(vanishingPoint).subtract(position),
    [vanishingPoint, position]
  );

  const dispatch = useAppDispatch();
  const universeId = useUniverseId();
  const { pageSize, surfaceLeftTop } = useContext(BubblesContext);
  const bubbleRefs = useBubbleRefsOptional();

  const { ref, notifyRendered} = useMyRectObserver({
    onRectChanged: (rect: SmartRect) => {
      const updated = bubble.rendered(rect);
      dispatch(renderBubble(updated.toJSON(), universeId));

      onDebugRects?.([rect]);
    }
  });

  const { onDragStart } = useBubbleDrag({ bubble, ref, layerIndex, vanishingPoint, docked });
  const { onResizeStart } = useBubbleResize({ bubble, ref, layerIndex, vanishingPoint, docked });
  const { headerRef } = useWheelLayerNavigation({ bubble, onLayerUpClick, onLayerDownClick });

  const [isMouseNearTop, setIsMouseNearTop] = useState(false);
  /** 貼り付いている辺。その辺は動かせないので、リサイズもレイヤーも出さない */
  const gluedEdges = useShowreEdges();

  const isHeaderVisible = isFocused || isMouseNearTop;

  /**
   * ヘッダーは必ず箱の外（上）に出す。上に出しきれないとき（画面の上端・岸の上辺）は、
   * ヘッダーを内側に押し込むのではなく、**出している間だけバブルが下へずれる**。
   * 消えれば 0 に戻る ＝ そのぶん上に戻って辺にくっつく。
   */
  const { shift, headerDrop, measure: updateHeaderSafeZone, isNearTop } = useHeaderShift({
    ref,
    headerSelector: ".e-bubble-header",
    fallbackHeight: 48,
    visible: !docked && isHeaderVisible,
    // 小さい画面では手前のバブルが画面を使い切るので、ずらさずヘッダーを重ねて出す
    keepInPlace: pageSize ? isSmallScreen(pageSize) : false,
  });

  const isMaximized = bubble.isMaximized;

  const handleToggleSize = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMaximized) {
      // 最大化を解除。通常は fit-content、fillsContainer な窓は既定の窓サイズに戻る。
      const resizedBubble = bubble.restore();
      dispatch(updateBubble(resizedBubble.toJSON(), universeId));
      onResize?.(resizedBubble);
    } else {
      // 最大化: ユーザーに今見えている viewport の surface 領域いっぱいに広げる。
      if (!pageSize) return;
      const viewport = measureViewport();
      if (!viewport) return;

      const surfaceLayer = new Layer(
        0,
        surfaceLeftTop,
        vanishingPoint || { x: 0, y: 0 },
      );
      const visible = viewport.visibleRegion();

      // visible.origin = viewport 左上の universe 座標(= スクロール量)。
      // surface レイヤーでは position(layer-local) = visible.origin になる
      // （place(visible.origin) = visible.origin + surfaceOrigin = surface 枠の左上）。
      const newPosition = visible.origin;

      // サイズ = 可視ピクセルから surface インセット(= レイヤー原点)を引いた分
      const availableWidth = visible.size.width - surfaceLayer.surfaceOrigin.x;
      const availableHeight = visible.size.height - surfaceLayer.surfaceOrigin.y;

      const resizedBubble = bubble.maximizeTo({ width: availableWidth, height: availableHeight }).moveTo(newPosition);
      dispatch(updateBubble(resizedBubble.toJSON(), universeId));
      onResize?.(resizedBubble);
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // UrledPlace内のクリックはpopChildがフォーカスを担うためスキップ
    // （名乗るだけで開かない場所＝勤務表のセルなどは、ふつうに押したのと同じ）
    if ((e.target as Element).closest(OPENING_URL_SELECTOR)) return;
    // ドラッグ&ドロップ（ObjectView の draggable 要素）の mousedown はフォーカスさせない。
    // ここでフォーカスすると（フォーカス中バブルを同レイヤー最前面へ移動する処理により）
    // ドラッグ中のバブルがドロップ先の上に重なってしまい、ドロップ先が隠れてしまうため。
    if ((e.target as Element).closest('[draggable="true"]')) return;
    dispatch(focusBubble(bubble.id, universeId));
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setIsMouseNearTop(isNearTop(e.clientY, HEADER_PROXIMITY_THRESHOLD));
    updateHeaderSafeZone();
  };

  // 要素が消える（閉じる・岸に着く等）と mouseleave が来ないので、ここでホバーを解く
  const onHoverChangeRef = useRef(onHoverChange);
  onHoverChangeRef.current = onHoverChange;
  useEffect(() => () => onHoverChangeRef.current?.(false), []);

  const handleMouseLeave = () => {
    setIsMouseNearTop(false);
    onHoverChange?.(false);
  };

  const handleHeaderMouseDown = (e: React.MouseEvent<HTMLHeadingElement>) => {
    dispatch(focusBubble(bubble.id, universeId));
    if (!onMove) return;
    onDragStart(e);
  };

  const handleFocus = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      // handleMouseDown と同じ理由・同じガード。draggable な ObjectView 要素は
      // tabIndex={0} を持つため、mousedown 時にブラウザ既定動作でその要素へ DOM
      // フォーカスが移り、focusin がバブリングしてここに届いてしまう
      // （handleMouseDown 側のガードは mousedown イベントにしか効かないため素通りする）。
      // ドラッグ中はここでもフォーカスさせない。
      if ((e.target as Element).closest(OPENING_URL_SELECTOR)) return;
      if ((e.target as Element).closest('[draggable="true"]')) return;
      dispatch(focusBubble(bubble.id, universeId));
    },
    [bubble.id, universeId, dispatch]
  );

  // DOM参照をContextに登録
  useLayoutEffect(() => {
    if (ref.current && bubbleRefs) {
      bubbleRefs.registerBubbleRef(bubble.id, ref.current);
    }
    return () => {
      if (bubbleRefs) {
        bubbleRefs.unregisterBubbleRef(bubble.id);
      }
    };
  }, [bubble.id, bubbleRefs, ref]);

  return (
    <StyledBubble
      ref={ref}
      data-bubble-id={bubble.id}
      // バブル自身も URL を名乗る（右クリックでコメントを付けられる）。data-url にしないのは
      // 中の要素の「data-url の上で押したか」の判定（handleMouseDown）を巻き込まないため
      {...{ [BUBBLE_URL_ATTR]: bubble.url }}
      style={docked ? undefined : { left: position ? `${position.x}px` : 0, top: position ? `${position.y}px` : 0 }}
      $docked={docked}
      colorHue={bubble.colorHue}
      zIndex={isFocused ? 100 : zIndex}
      layerIndex={layerIndex}
      transformOrigin={vanishingPointRelative}
      headerVisible={isHeaderVisible}
      // 岸では箱の外に出られないので押し下げは要らない（ヘッダーは上端の内側）
      $shift={shift}
      $headerDrop={headerDrop}
      onClick={onClick}
      onFocus={handleFocus}
      onMouseDown={handleMouseDown}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTransitionEnd={() => {
        notifyRendered();
        dispatch(finishBubbleAnimation(bubble.id));
      }}
      /**
       * ★ **大きさが無ければ、そのルートの既定の大きさで出す。**
       *   前は `fit-content`（中身なりの大きさ）だったが、いまの中身は**与えられた箱を
       *   埋める**作りなので、箱が中身なりだと互いに縮め合って潰れる
       *   （実測：memos の泡が 58×76、中身は 32×50 まで縮んでいた）。
       *   箱は先に決まっていなければならない。
       */
      width={`${(bubble.size ?? bubble.defaultSize).width}px`}
      height={`${(bubble.size ?? bubble.defaultSize).height}px`}
      contentBackground={contentBackground}
      $linkedEdges={linkedEdges}
      fillsContainer={bubble.fillsContainer}
      lightweightMode={lightweightMode}
    >
      {/* 岸に着いたバブルは装飾を持たない（規則A）。ヘッダーも出さず、
          かわりに**固定された辺そのもの**が取っ手になる（下の e-glued-edge） */}
      {!docked && (
      <header className="e-bubble-header" ref={headerRef} onMouseDown={handleHeaderMouseDown}>
        <div
          className="e-address-bar"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <StyledUrl url={bubble.url} />
        </div>
        <div className="e-header-content">
          <div className="e-header-buttons">
            {onCloseClick && (
              <button
                className="e-bubble-button e-close-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseClick?.(bubble);
                }}
              >
                <CloseIcon size={20} />
              </button>
            )}
            <button
              className="e-bubble-button e-toggle-size-button"
              onClick={handleToggleSize}
              title={isMaximized ? "フィット" : "最大化"}
            >
              <ToggleSizeIcon size={20} isMaximized={isMaximized} />
            </button>
            {/* 岸に貼り付いたバブルはレイヤー（奥行き）から外れているので、レイヤーボタンは出さない */}
            {onLayerDownClick && gluedEdges.length === 0 && (
              <button
                className="e-bubble-button e-layer-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLayerDownClick(bubble);
                }}
                title="奥のレイヤーへ"
              >
                <LayerUpIcon size={20} />
              </button>
            )}
            {onLayerUpClick && gluedEdges.length === 0 && (
              <button
                className="e-bubble-button e-layer-button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLayerUpClick(bubble);
                }}
                title="手前のレイヤーへ"
              >
                <LayerDownIcon size={20} />
              </button>
            )}
          </div>
          <h1 className="e-bubble-name">{bubble.type}</h1>
        </div>
      </header>
      )}

      {/* バブルの URL にコメントがあれば、箱の右上の角に印が出る */}
      <CommentMark url={bubble.url} className="e-bubble-comment-mark" />

      <main className="e-bubble-content">
        {isTooSmallToRead(layerIndex ?? 0) && !isFocused ? <BubbleSkeleton bubble={bubble} /> : children}<br />
      </main>

      {/* 辺の役割は 2 つだけ ──
          **固定された辺を掴めば動く。自由な辺を掴めば伸び縮みする。**
          取っ手という装飾は無く、辺そのものが取っ手（岸に着いたバブルだけ） */}
      {gluedEdges.map((edge) => (
        <div
          key={`glued-${edge}`}
          className={`e-glued-edge e-glued-${edge}`}
          onMouseDown={handleHeaderMouseDown}
          title="岸の上で動かす"
        />
      ))}

      {/* リサイズハンドル。掴んだ辺の反対側が固定される（左辺を掴めば右辺は動かない） */}
      {/* 大きさを変える辺。**貼り付いている辺は動かせない**ので出さない */}
      {!gluedEdges.includes("top") && (
        <div className="e-resize-edge e-resize-n" onMouseDown={(e) => onResizeStart(e, "n")} title="サイズ調整" />
      )}
      {!gluedEdges.includes("left") && (
        <div className="e-resize-edge e-resize-w" onMouseDown={(e) => onResizeStart(e, "w")} title="サイズ調整" />
      )}
      {!gluedEdges.includes("right") && (
        <div className="e-resize-edge e-resize-e" onMouseDown={(e) => onResizeStart(e, "e")} title="サイズ調整" />
      )}
      {!gluedEdges.includes("bottom") && (
        <div className="e-resize-edge e-resize-s" onMouseDown={(e) => onResizeStart(e, "s")} title="サイズ調整" />
      )}
      {!gluedEdges.includes("bottom") && !gluedEdges.includes("left") && (
        <div className="e-resize-corner e-resize-sw" onMouseDown={(e) => onResizeStart(e, "sw")} title="サイズ調整" />
      )}
      {!gluedEdges.includes("bottom") && !gluedEdges.includes("right") && (
        <div className="e-resize-handle" onMouseDown={(e) => onResizeStart(e, "se")} title="サイズ調整" />
      )}
    </StyledBubble>
  );
};

// React.memoでメモ化（ドラッグ中に他のバブルが不要に再レンダリングされるのを防ぐ）
// カスタム比較関数でビジュアルに影響するpropsのみ比較（コールバックは除外）
export const BubbleView = memo(BubbleViewInner, (prevProps, nextProps) => {
  // bubble自体が変わった場合（位置以外の属性変更）は再レンダリング
  if (prevProps.bubble !== nextProps.bubble) {
    // 位置だけが変わった場合はドラッグ中なので再レンダリング不要（DOM直接操作）
    const prevBubble = prevProps.bubble;
    const nextBubble = nextProps.bubble;
    const onlyPositionChanged =
      prevBubble.id === nextBubble.id &&
      prevBubble.url === nextBubble.url &&
      prevBubble.type === nextBubble.type &&
      prevBubble.colorHue === nextBubble.colorHue &&
      prevBubble.size?.width === nextBubble.size?.width &&
      prevBubble.size?.height === nextBubble.size?.height &&
      prevBubble.isMaximized === nextBubble.isMaximized &&
      prevBubble.contentBackground === nextBubble.contentBackground;

    if (!onlyPositionChanged) {
      return false; // 再レンダリングが必要
    }
  }

  // position（surfaceLeftTop適用後）が変わった場合も再レンダリング
  if (prevProps.position?.x !== nextProps.position?.x ||
      prevProps.position?.y !== nextProps.position?.y) {
    return false;
  }

  // その他のビジュアルに影響するprops
  // 注: childrenの比較は削除。React要素は毎回新しい参照になるため浅い比較では機能しない。
  // BubbleContentがmemo化されているので、BubbleView自体が再レンダリングされても
  // BubbleContent内部は再レンダリングされない。
  if (prevProps.layerIndex !== nextProps.layerIndex ||
      prevProps.zIndex !== nextProps.zIndex ||
      prevProps.isFocused !== nextProps.isFocused ||
      prevProps.contentBackground !== nextProps.contentBackground ||
      (prevProps.linkedEdges ?? []).join() !== (nextProps.linkedEdges ?? []).join() ||
      prevProps.docked !== nextProps.docked ||
      prevProps.lightweightMode !== nextProps.lightweightMode) {
    return false;
  }

  // コールバック関数は変わっても再レンダリング不要
  return true;
});

//div のpropsに合わせて
type StyledBubbleProp = React.HTMLAttributes<HTMLDivElement> & {
  $docked?: boolean; // 岸に着いている（帯の並びに relative で収まる）
  layerIndex?: number; // レイヤーのインデックス = zIndex * -1
  zIndex?: number; // = - layerIndex

  transformOrigin?: Vec2; // バニシングポイントを基準に変形するためのオプション

  colorHue: number;
  width?: string; // 幅を指定するためのオプション
  height?: string; // 高さを指定するためのオプション
  contentBackground?: string; // コンテンツ背景色
  $linkedEdges?: BandSide[]; // 帯（リンク）が着いている辺
  fillsContainer?: boolean; // 中身が自前のviewportを持つ窓型コンテンツ（スクロール抑止）
  lightweightMode?: boolean; // 軽量モード
  headerVisible?: boolean;
  $shift?: number; // ヘッダーを箱の外に出しきるために、バブルを下へずらす量(px)
  $headerDrop?: number; // 見えている範囲の上に出るぶん、ヘッダーだけをバブルに重ねて下ろす量(px)

  ref: React.RefObject<HTMLDivElement | null>;
};

const StyledBubble = styled.div<StyledBubbleProp>`
  position: ${({ $docked }) => ($docked ? "relative" : "absolute")};
  flex: 0 0 auto;

  /* pointer-events は CSS で inherited なので、ネスト universe の none を
     継承しないようにバブル自身は常に auto を明示する。 */
  pointer-events: auto;

  width: ${({ width }) => (width ? width : "fit-content")};
  height: ${({ height }) => (height ? height : "auto")};

  z-index: ${({ zIndex }) => (zIndex !== undefined ? zIndex : 0)};

  transition-property: left top transform;
  transition: ${({ lightweightMode }) => lightweightMode ? 'none' : '0.3s ease-in-out'};

  transform-origin: ${({ transformOrigin }) =>
    transformOrigin
      ? `${transformOrigin.x}px ${transformOrigin.y}px`
      : "center center"};

  // ここで奥のレイヤーほどスケールを小さくしている（どれだけ縮めるかは DepthStyle）。
  // CoordinateSystem.fromLayerIndex()を使用してscale計算を一箇所に凝集
  /* ヘッダーを箱の外に出しきるためのずらし（$shift）と、レイヤーの縮尺 */
  transform: translateY(${({ $shift = 0 }) => $shift}px) scale(
    ${({ layerIndex }) => CoordinateSystem.fromLayerIndex(layerIndex ?? 0).scale}
  );
  transition: transform 0.15s ease;

  /* 海に浮いているバブルの頭打ち。岸に貼ったバブルは画面（海）いっぱいまで伸ばせるので外す
     ── 大きさの上限は「海より大きくならない」（useBubbleResize が海の大きさで抑える） */
  max-height: ${({ $docked }) => ($docked ? "none" : "90vh")};//FIXME:突貫対応

  // 通常モードは泡っぽいグラデーション背景、軽量モードは単色（アルファ合成コスト削減）
  background: ${({ lightweightMode, colorHue }) => lightweightMode
    ? `hsl(${colorHue}, 35%, 50%)`
    : `linear-gradient(
        145deg,
        hsla(${colorHue}, 60%, 70%, 0.6) 0%,
        hsla(${colorHue}, 50%, 60%, 0.5) 30%,
        hsla(${colorHue}, 45%, 55%, 0.45) 70%,
        hsla(${colorHue}, 55%, 65%, 0.55) 100%
      )`
  };

  box-shadow: ${({ lightweightMode, colorHue }) => lightweightMode
    ? 'none'
    : `0 8px 32px hsla(${colorHue}, 50%, 30%, 0.3),
       0 2px 8px hsla(0, 0%, 0%, 0.1),
       inset 0 2px 4px hsla(0, 0%, 100%, 0.4),
       inset 0 -1px 2px hsla(${colorHue}, 50%, 30%, 0.2)`
  };

  border: 1px solid hsla(0, 0%, 100%, 0.3);
  border-radius: ${({ $linkedEdges }) => cornerRadiusFor($linkedEdges, '24px')};

  display: flex;
  flex-direction: column;

  // ガラスのような光沢エフェクト（疑似要素）— 軽量モードでは非表示
  &::before {
    content: ${({ lightweightMode }) => lightweightMode ? 'none' : "''"} ;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 50%;
    background: linear-gradient(
      to bottom,
      hsla(0, 0%, 100%, 0.2) 0%,
      hsla(0, 0%, 100%, 0.05) 50%,
      transparent 100%
    );
    border-radius: ${({ $linkedEdges }) => cornerRadiusFor($linkedEdges, '24px', '50%')};
    pointer-events: none;
  }

  /* キーボードフォーカス時もヘッダーを表示（アクセシビリティ）。
     :focus-within ではなく :has(:focus-visible) を使うことで、
     マウスクリックによる一時的なフォーカスではトリガーされない。
     transform は JS 管理（$shift 込み）なので上書きしない。 */
  &:has(:focus-visible) >.e-bubble-header {
    opacity: 1;
    pointer-events: auto;
  }

  >.e-bubble-header {
    cursor: move;
    user-select: none;
    position: absolute;
    /* ヘッダーはいつも箱の外（上）。出しきれないときはバブルの側が下へずれる（$shift） */
    bottom: 100%;
    left: 0;
    right: 0;
    z-index: 1;
    padding: 8px 12px;
    border-radius: 16px;
    background: hsla(${({ colorHue }) => colorHue}, 45%, 20%, 0.7);
    backdrop-filter: blur(8px);
    border: 1px solid hsla(${({ colorHue }) => colorHue}, 50%, 50%, 0.35);
    color: hsla(0, 0%, 100%, 0.9);

    opacity: ${({ headerVisible }) => headerVisible ? 1 : 0};
    pointer-events: ${({ headerVisible }) => headerVisible ? 'auto' : 'none'};
    transform: ${({ headerVisible, $headerDrop = 0 }) => `translateY(${$headerDrop + (headerVisible ? 0 : 6)}px)`};
    transition: opacity 0.15s ease, transform 0.15s ease;

    .e-header-content {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .e-header-buttons {
      display: flex;
      gap: 4px;
      flex-shrink: 0;
    }

    .e-bubble-button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: linear-gradient(
        135deg,
        hsla(0, 0%, 100%, 0.7) 0%,
        hsla(0, 0%, 100%, 0.4) 100%
      );
      box-shadow:
        0 2px 6px hsla(0, 0%, 0%, 0.15),
        inset 0 1px 2px hsla(0, 0%, 100%, 0.8);
      cursor: pointer;
      color: hsla(0, 0%, 30%, 0.8);
      transition: all 0.15s ease;

      &:hover {
        background: linear-gradient(
          135deg,
          hsla(0, 0%, 100%, 0.9) 0%,
          hsla(0, 0%, 100%, 0.6) 100%
        );
        transform: scale(1.1);
        box-shadow:
          0 3px 8px hsla(0, 0%, 0%, 0.2),
          inset 0 1px 2px hsla(0, 0%, 100%, 0.9);
      }

      &:active {
        transform: scale(0.95);
      }

      &.e-close-button:hover {
        color: hsla(0, 70%, 50%, 1);
      }

      &.e-toggle-size-button:hover {
        color: hsla(210, 70%, 50%, 1);
      }

      &.e-layer-button:hover {
        color: hsla(270, 70%, 50%, 1);
      }
    }

    .e-bubble-name {
      flex: 1;
      background: ${({ lightweightMode }) => lightweightMode
        ? 'hsla(0, 0%, 100%, 0.3)'
        : 'linear-gradient(135deg, hsla(0, 0%, 100%, 0.5) 0%, hsla(0, 0%, 100%, 0.3) 100%)'
      };
      padding: 6px 16px;
      border-radius: 16px;
      font-size: 1em;
      font-weight: 600;
      text-align: center;
      margin: 0;
      color: hsla(0, 0%, 20%, 0.9);
      box-shadow: ${({ lightweightMode }) => lightweightMode ? 'none' : 'inset 0 1px 2px hsla(0, 0%, 100%, 0.5)'};
    }

    .e-address-bar {
      position: absolute;
      left: 50%;
      bottom: 100%;
      transform: translateX(-50%);
      margin-bottom: 8px;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.2s ease, visibility 0.2s ease;
      z-index: 10;

      .e-styled-url {
        max-width: 400px;
        overflow-x: auto;
        overflow-y: hidden;
        padding: 8px 16px;
        border: none;
        border-radius: 20px;
        background: linear-gradient(
          135deg,
          hsla(200, 80%, 90%, 0.95) 0%,
          hsla(180, 70%, 95%, 0.9) 50%,
          hsla(220, 60%, 92%, 0.95) 100%
        );
        box-shadow:
          0 4px 16px hsla(200, 50%, 50%, 0.3),
          0 2px 4px hsla(0, 0%, 0%, 0.1),
          inset 0 1px 2px hsla(0, 0%, 100%, 0.8);
        font-size: 0.85em;
        scrollbar-width: none;
        -ms-overflow-style: none;
        // direction: rtlで右端から表示（JSでscrollLeftを設定する必要なし）
        direction: rtl;

        &::-webkit-scrollbar {
          display: none;
        }

        .e-styled-url-inner {
          display: flex;
          align-items: center;
          white-space: nowrap;
          // テキスト方向を通常に戻す
          direction: ltr;
        }

        .e-url-segment {
          display: inline-flex;
          align-items: center;
        }

        .e-url-separator {
          font-size: 0.75em;
          color: hsla(200, 30%, 50%, 0.5);
          margin: 0 2px;
          font-weight: 300;
        }

        .e-url-slug {
          color: hsla(200, 40%, 30%, 1);
          font-weight: 500;

          &.e-abbreviated {
            color: hsla(200, 30%, 50%, 0.8);
            font-size: 0.9em;
            cursor: help;
          }
        }

        // "@<snapshot>" は git の HEAD@{N} / docker の image@digest と同じ
        // 「at this snapshot」イデオム。pill 状にまとめてスナップショット指定子
        // であることを視覚的に明示する。
        .e-url-snapshot {
          display: inline-flex;
          align-items: baseline;
          margin-left: 3px;
          padding: 1px 6px 1px 4px;
          border-radius: 8px;
          background: hsla(220, 60%, 88%, 0.55);
          border: 1px solid hsla(220, 50%, 70%, 0.35);
          font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace;
          font-size: 0.82em;
          line-height: 1.4;
          cursor: help;
        }

        .e-url-at {
          color: hsla(220, 60%, 45%, 0.85);
          font-weight: 700;
          margin-right: 2px;
        }

        .e-url-snapshot-node {
          color: hsla(220, 40%, 28%, 0.9);
          letter-spacing: 0.02em;
        }
      }
    }

    &:hover .e-address-bar {
      opacity: 1;
      visibility: visible;
    }
  }

  /* バブルのコメントの貼り場所。角が大きく丸いので、角の外ではなく丸みの肩に置く */
  >.e-bubble-comment-mark {
    --comment-pin-size: 18px;
    left: calc(100% - 14px);
    top: 2px;
  }

  >.e-bubble-content {
    flex: 1 1 auto;
    min-height: 0;
    // 窓型コンテンツ（universeなど）は自前のviewportを持つので、外側の
    // .e-bubble-content はスクロールしない（二重スクロールバーを避ける）。
    overflow: ${({ fillsContainer }) => (fillsContainer ? "hidden" : "auto")};
    /* 中身を端までスクロールしても、外側（海）へスクロールを伝えない。伝わると、表の端で
       指やホイールを動かし続けたときに海まで動き、入れ子のスクロールが使いづらくなる。
       中身がはみ出していないバブルはスクロールできる状態ではないので、その上のホイールは
       今までどおり海を動かす */
    overscroll-behavior: contain;
    padding: 16px;
    font-size: 1em;
    background: ${({ lightweightMode, contentBackground }) => lightweightMode
      ? (contentBackground || 'hsla(0, 0%, 100%, 0.95)')
      : `linear-gradient(
          180deg,
          ${contentBackground || 'hsla(0, 0%, 100%, 0.95)'} 0%,
          ${contentBackground || 'hsla(0, 0%, 98%, 0.9)'} 100%
        )`
    };
    border-radius: 16px;
    margin: 12px;
    box-shadow:
      inset 0 2px 4px hsla(0, 0%, 0%, 0.05),
      0 1px 2px hsla(0, 0%, 100%, 0.5);
  }

  /* 規則A: 岸に着いたバブルは装飾を持たない。
     泡の地・影・縁・角丸・ガラスの照りを落とし、中身だけが縁に貼り付いた姿にする。
     中身の地の色（アプリが持っている白など）はそのまま残す */
  ${({ $docked }) => $docked && `
    background: none;
    box-shadow: none;
    border: none;
    border-radius: 0;

    &::before { content: none; }

    /* 中身は管の内側に収まる（まわりを管が 1 周しているので、その厚みだけ空ける） */
    > .e-bubble-content {
      margin: ${TUBE_THICKNESS}px;
      border-radius: 0;
      box-shadow: none;
    }
  `}

  /* 固定された辺（＝動かす取っ手）。見た目は持たない ── 岸の管がその印になる */
  > .e-glued-edge {
    position: absolute;
    z-index: 5;
    cursor: move;
  }
  > .e-glued-top    { top: 0; left: 0; right: 0; height: 12px; }
  > .e-glued-bottom { bottom: 0; left: 0; right: 0; height: 12px; }
  > .e-glued-left   { left: 0; top: 0; bottom: 0; width: 12px; }
  > .e-glued-right  { right: 0; top: 0; bottom: 0; width: 12px; }

  >.e-debug-rect {
    //下中央
    display: flex;
    justify-content: center;
    align-items: end;

    border-radius: 30px;

    position: absolute;
    top: 0;
    left: 0;
    width: 0;
    height: 0;
    border: 1px solid blue;
    pointer-events: none;
    box-sizing: border-box;

  }

  /* 右下リサイズハンドル: 普段は透明、ホバー時に薄く現れる「斜線つまみ」。 */
  > .e-resize-handle {
    position: absolute;
    right: 2px;
    bottom: 2px;
    width: 16px;
    height: 16px;
    cursor: nwse-resize;
    z-index: 5;
    opacity: 0;
    transition: opacity 0.15s ease;
    /* 斜線 2 本（macOS 風のつまみ） */
    background:
      linear-gradient(135deg, transparent 0%, transparent 45%, hsla(0, 0%, 30%, 0.45) 45%, hsla(0, 0%, 30%, 0.45) 55%, transparent 55%) no-repeat,
      linear-gradient(135deg, transparent 0%, transparent 65%, hsla(0, 0%, 30%, 0.30) 65%, hsla(0, 0%, 30%, 0.30) 75%, transparent 75%) no-repeat;
  }

  /* 辺のリサイズ帯。見た目は出さず、掴める幅だけ持つ */
  > .e-resize-edge {
    position: absolute;
    z-index: 4;
  }
  > .e-resize-w {
    left: -3px;
    top: 8px;
    bottom: 16px;
    width: 8px;
    cursor: ew-resize;
  }
  > .e-resize-e {
    right: -3px;
    top: 8px;
    bottom: 16px;
    width: 8px;
    cursor: ew-resize;
  }
  > .e-resize-s {
    left: 16px;
    right: 16px;
    bottom: -3px;
    height: 8px;
    cursor: ns-resize;
  }
  > .e-resize-n {
    left: 16px;
    right: 16px;
    top: -3px;
    height: 8px;
    cursor: ns-resize;
  }
  /* 左下の隅。右下（e-resize-handle）と対称 */
  > .e-resize-corner {
    position: absolute;
    width: 16px;
    height: 16px;
    z-index: 5;
    opacity: 0;
    transition: opacity 0.15s ease;
  }
  > .e-resize-sw {
    left: 2px;
    bottom: 2px;
    cursor: nesw-resize;
    background:
      linear-gradient(45deg, transparent 0%, transparent 45%, hsla(0, 0%, 30%, 0.45) 45%, hsla(0, 0%, 30%, 0.45) 55%, transparent 55%) no-repeat,
      linear-gradient(45deg, transparent 0%, transparent 65%, hsla(0, 0%, 30%, 0.30) 65%, hsla(0, 0%, 30%, 0.30) 75%, transparent 75%) no-repeat;
  }

  &:hover > .e-resize-handle,
  &:hover > .e-resize-corner {
    opacity: 1;
  }
`;
