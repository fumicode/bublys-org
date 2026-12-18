/**
 * 時のバブリを**単体で**開いたときの姿。
 *
 * OS の中に居るときと同じ泡を、自分の海に出すだけ。違うのは「海をどこに置くか」だけで、
 * 中身（`toki-libs`）も海（`BubbleSea`）もひとつ。
 */
import { useCallback, useMemo, useState } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import {
  BUBBLE_ARRANGEMENT_DOMAIN,
  BublyApp,
  BublyStoreProvider,
  BubblesContext,
  FocusedObjectProvider,
  type BublyMenuItem,
} from '@bublys-org/bubbles-ui';
import { DomainRegistryProvider, type DomainRegistry } from '@bublys-org/domain-registry';
import { SEA_ARRANGEMENT_DOMAIN } from '@bublys-org/bubble-space-shell';
import { BubbleSea } from '@bublys-org/bubble-space-shell';
import type { BubbleSpaceApi } from '@bublys-org/bubble-layout-feature';
import { tokiBubbleRoutes } from '@bublys-org/toki-libs';

/** 開く口。**バブリの定義（`bubly.ts`）と同じものを指す** */
const menuItems: BublyMenuItem[] = [
  { label: '時の机', url: 'toki', icon: <AccessTimeIcon /> },
];

const BACKDROP = 'hsl(215, 38%, 20%)';

/**
 * **この空間が知っているドメインの型。**
 * 時間の値は url がそのまま値なので、世界線に載せる自前の型は無い。
 * 海が岸の姿を記録する口のために、配置の型だけ渡す（`koyomi-app` の註）。
 */
const DOMAIN: DomainRegistry = { ...BUBBLE_ARRANGEMENT_DOMAIN, ...SEA_ARRANGEMENT_DOMAIN };

export function App() {
  /** 海の口。器（サイドバー）は海の外に居るので、押されたものをここへ通す */
  const [space, setSpace] = useState<BubbleSpaceApi | null>(null);
  const openUrl = useCallback((url: string) => { space?.openBubble(url, null); }, [space]);

  /** 海の中の泡が使う口（札のダブルクリック）も、同じ海へ向ける。開いた元の泡の隣に出す */
  const bubbles = useMemo(
    () => ({
      openBubble: (url: string, openerId?: string) => space?.openBubble(url, openerId ?? null) ?? '',
    }),
    [space],
  );

  const sea = (
    <BubbleSea
      routes={tokiBubbleRoutes}
      initialUrls={['toki']}
      onSpaceReady={setSpace}
      style={{ background: BACKDROP }}
    />
  );

  return (
    <BublyStoreProvider persistKey="toki-standalone" initialBubbleUrls={['toki']}>
      <FocusedObjectProvider>
        <DomainRegistryProvider registry={DOMAIN}>
          <BubblesContext.Provider value={bubbles as never}>
            <BublyApp
              title="時"
              menuItems={menuItems}
              backdropColor={BACKDROP}
              sea={sea}
              onOpenUrl={openUrl}
            />
          </BubblesContext.Provider>
        </DomainRegistryProvider>
      </FocusedObjectProvider>
    </BublyStoreProvider>
  );
}

export default App;
