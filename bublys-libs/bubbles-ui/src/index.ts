export * from './lib/BubblesProcess.domain.js';
export * from './lib/BubblesProcessDPO.js';
export * from './lib/BubbleArrangement.domain.js';

// 2D Geometry (bubbles-ui-utilから再エクスポート)
export * from '@bublys-org/bubbles-ui-util';
export * from './lib/Bubble.domain.js';
export * from './lib/utils/get-origin-rect.js';

// バブリ共通ユーティリティ
export * from './lib/utils/url-props.js';
export * from './lib/utils/url-parser.js';
export * from './lib/utils/drag-types.js';
export * from './lib/utils/ime.js';
export * from './lib/utils/new-id.js';
export * from './lib/components/UrledPlace.js';
export * from './lib/components/EditableText.js';
export * from './lib/context/FocusedObjectContext.js';
/**
 * ★ 型の登録簿は `@bublys-org/object-types` へ出した（`domain-registry` との輪を切るため）。
 *   ここから今までどおり全部出すので、使う側の import は 1 か所も変わらない。
 */
export * from '@bublys-org/object-types';
export * from './lib/object-view/ObjectView.js';

// Bubble Routing
export * from './lib/bubble-routing/BubbleRouting.js';
export * from './lib/bubble-routing/BubbleRouteRegistry.js';
export * from './lib/bubble-routing/useBubbleRoutes.js';
export * from './lib/bubble-routing/SnapshotCodec.js';
export * from './lib/bubble-routing/makeSnapshotRoute.js';
export * from './lib/bubble-routing/makeBublyRoute.js';

// Bubly System
export * from './lib/bubly/index.js';

// Hooks
export * from './lib/hooks/useWindowSize.js';
export * from './lib/hooks/useMyRect.js';
export * from './lib/hooks/useBubbleDrag.js';
export * from './lib/hooks/useUniverseDropZone.js';
export * from './lib/hooks/useBubbleResize.js';
export * from './lib/hooks/useHeaderShift.js';
export * from './lib/hooks/useKeyBindings.js';
export * from './lib/hooks/shortcut.js';

// Context
export * from './lib/context/BubbleRefsContext.js';
export * from './lib/context/UniverseContext.js';
export * from './lib/context/HoveredBubbleContext.js';
export * from './lib/context/CurrentBubbleContext.js';
export * from './lib/context/BubbleBoxContext.js';
export * from './lib/context/KeyboardFocusContext.js';

// Universe / Viewport glue
export * from './lib/universe-config.js';
export * from './lib/utils/measure-viewport.js';
export * from './lib/utils/narrow-screen.js';
export * from './lib/utils/drop-point.js';
export * from './lib/utils/drag-session.js';

// UI Components
export * from './lib/ui/BubbleView.js';
export * from './lib/ui/BubbleChrome.js';
export * from './lib/ui/UniverseBubbleView.js';
export * from './lib/ui/LinkBubbleView.js';
export * from './lib/ui/BubbleContent.js';
export * from './lib/ui/BubblesLayeredView.js';
export * from './lib/ui/UniverseView.js';

// Pocket
export * from './lib/pocket/index.js';

// URL に付けるもの（右クリックの 8 方向メニュー・コメント）
export * from './lib/url-menu/index.js';
export * from './lib/comment/index.js';

// 岸（Showre）: 辺に着いたバブル
export * from './lib/showre/index.js';

// State Management (Redux)
export * from './lib/state/index.js';

// World-line integration (per-universe BubbleArrangement ⇄ world-line-graph)
export * from './lib/world-line/index.js';
