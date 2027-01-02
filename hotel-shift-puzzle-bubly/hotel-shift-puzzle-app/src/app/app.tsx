import { BublyApp, BublyStoreProvider, BubbleRouteRegistry, BUBBLE_ARRANGEMENT_DOMAIN, makeSnapshotCodec, configureDepth, type BubbleRoute } from '@bublys-org/bubbles-ui';

// hotel-shift-puzzle-libs のslices等をimport（副作用で自動注入される）
import { useSampleWhenEmpty, KoyomiContext, useKoyomi } from '@bublys-org/hotel-shift-puzzle-libs';
import { availableStoreFormats } from "../registration/storeFormats.js";
import { USE_MANDARA, seaMode } from "../registration/uiMode.js";

// ルート登録（app側で管理）
import { hotelShiftPuzzleBubbleRoutes, scheduleUrl, scheduleConstraintsUrl, scheduleCommandsUrl, scheduleDaySummaryUrl, scheduleStaffTallyUrl, storeListUrl } from '../registration/index.js';
import { sampleScheduleIdFor } from '@bublys-org/hotel-shift-puzzle-libs';
import { KoyomiCalendar } from '@bublys-org/koyomi-libs';
import { DayMemoBook, KoyomiColumnBook } from '@bublys-org/koyomi-model';

/** 開けるものは**バブリが名乗る**（`bubly.ts`）── 単体でも OS の中でも同じ 1 つ */
import { menuItems } from "../bubly";
import { MobileNotice } from './MobileNotice';
import './app.css';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DomainRegistry } from '@bublys-org/domain-registry';
import { MANDARA_ARRANGEMENT_DOMAIN, MandaraSea, type MandaraSeaHandle, type MandaraSeed } from '@bublys-org/bubble-mandara-feature';
import { useAppDispatch, setLightweightMode } from '@bublys-org/state-management';

/**
 * こよみバブリのルートを、シフトントンの KoyomiContext 付きで登録する。
 * koyomiBubbleRoutes をそのまま使うと、設定した内容が勤務表に渡らないので、app 側で包む。
 */
const CalendarBubbleWithContext: BubbleRoute['Component'] = ({ bubble }) => {
  const year = Number(bubble.params.year);
  const month = Number(bubble.params.month);
  const valid = Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12;
  const ctx = useKoyomi();
  return (
    <KoyomiCalendar
      {...(valid ? { year, month } : {})}
      columnBook={ctx?.columnBook}
      onColumnBookChange={ctx?.onColumnBookChange}
      memoBook={ctx?.memoBook}
      onMemoBookChange={ctx?.onMemoBookChange}
    />
  );
};

/** このアプリで開ける泡のすべて。旧い海（登録簿）にも曼荼羅にも、この 1 つを渡す（片方に渡し忘れると開かない） */
const ROUTES: BubbleRoute[] = [
  ...hotelShiftPuzzleBubbleRoutes,
  { pattern: "koyomi/calendar/:year/:month", type: "koyomi-calendar", Component: CalendarBubbleWithContext },
  { pattern: "koyomi/calendar", type: "koyomi-calendar", Component: CalendarBubbleWithContext },
];
BubbleRouteRegistry.registerRoutes(ROUTES);
// 曼荼羅を敷くのはここだけ。勤務表の泡は、曼荼羅の上では制約・シフトコマンドをまわりの泡に出す
seaMode.mandara = USE_MANDARA;

const SUBTITLE_BY_FORMAT: Record<string, string> = {
  hotel: "トントン拍子にシフトが決まる",
  government: "トントン拍子にシフトが決まる",
};
const appSubtitle = SUBTITLE_BY_FORMAT[availableStoreFormats[0].id] ?? SUBTITLE_BY_FORMAT.hotel;

/** 例データのうち、開いた瞬間に見せる勤務表（既定の形態で決まる。例データが無ければ undefined） */
const SAMPLE_SCHEDULE_ID = sampleScheduleIdFor(availableStoreFormats);

/** 開いた瞬間に見せるバブル（例データの有無で変わる。下の initialBubbleUrls の註） */
const INITIAL_BUBBLE_URLS = SAMPLE_SCHEDULE_ID
  ? ['hotel-shift-puzzle/schedules', scheduleUrl(SAMPLE_SCHEDULE_ID)]
  : [storeListUrl(), 'hotel-shift-puzzle/schedules'];

/**
 * ★ **奥へ行っても縮めない。** 勤務表は字が細かいので、縮むと読めなくなり、
 *   読めないから中身を省く（骨だけ）── が初めての人には「消えた」に見える。
 *   奥は重なり順だけで表す。縮めないので、骨だけにする処理もかからない（isTooSmallToRead）。
 */
configureDepth({ scaleDecayRate: 0 });

// サイドバーのメニュー項目（ルートを追加したらここに対応エントリーを足す）

/**
 * ★ **空で開かない。** 世界に何も無いときだけ、例データを入れてから見せる
 *   （`useSampleWhenEmpty` の註）。口を持たない部品なので、何も描かない。
 */
function SampleWhenEmpty() {
  // 入れる例データはデプロイの形態で決まる（既定の形態のもの）
  useSampleWhenEmpty(availableStoreFormats);
  return null;
}

/**
 * ★ **バブルは不透けで開く。** ガラスの透け・影・ぼかしは重いうえ、勤務表の文字が
 *   後ろのバブルと重なって読みにくい。軽量モード（単色・影なし）を初めから入れておく。
 *   `environment` は永続化しないので、開くたびにここで入れ直す。右下の「精」で戻せる。
 */
function LightweightByDefault() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(setLightweightMode(true));
  }, [dispatch]);
  return null;
}

/**
 * こよみバブリで設定した内容（カテゴリ列・メモ）を、勤務表とこよみカレンダーの間で共有する。
 * MVP では useState で持ち、永続化しない。
 */
function KoyomiProvider({ children }: { children: React.ReactNode }) {
  const [columnBook, setColumnBook] = useState(() => KoyomiColumnBook.empty());
  const [memoBook, setMemoBook] = useState(() => DayMemoBook.empty());
  const value = useMemo(
    () => ({ columnBook, onColumnBookChange: setColumnBook, memoBook, onMemoBookChange: setMemoBook }),
    [columnBook, memoBook],
  );
  return (
    <KoyomiContext.Provider value={value}>
      {children}
    </KoyomiContext.Provider>
  );
}

/** 世界線に記録する型。曼荼羅の並び（`MandaraWorldLine`）を足す */
const DOMAIN: DomainRegistry = { ...BUBBLE_ARRANGEMENT_DOMAIN, ...MANDARA_ARRANGEMENT_DOMAIN };

const SCHEDULE_LIST_URL = 'hotel-shift-puzzle/schedules';

/**
 * はじめの並び。**中心は勤務表の一覧**、そこから開いた勤務表が右、という元の流れのまま。
 * 例データがあれば、作成途中の勤務表の中に入った状態で始まる（開いた瞬間に「表」が見えている）。
 */
const MANDARA_SEEDS: MandaraSeed[] = SAMPLE_SCHEDULE_ID
  ? [{ url: scheduleUrl(SAMPLE_SCHEDULE_ID), cell: 6 }]
  : [{ url: storeListUrl(), cell: 4 }];

/**
 * 最初の子：**勤務表の中身はシフト表だけで、制約とシフトコマンドは勤務表の子。**
 * 勤務表を新しく開くと、制約は上（8）に、シフトコマンドは**表の手前**（開く口のすぐ下）に浮いて一緒に開く。
 * コマンドは表で選んだ人に効くので、表を見ながら使える所に置く。ヘッダーを引けば動かせる。
 * 最初の前例にすぎないので、並べ替えればそちらを覚える
 */
const firstChildrenOf = (url: string) => {
  const route = BubbleRouteRegistry.matchRoute(url);
  if (route?.type !== 'schedule') return undefined;
  const scheduleId = url.split('/').pop() ?? '';
  return [
    { url: scheduleConstraintsUrl(scheduleId), cell: 8 as const },
    // 集計：日ごとは表の下（列がそろう向き）、人ごとは表の右（行がそろう向き）。列と行は海が糸でつなぐ
    { url: scheduleDaySummaryUrl(scheduleId), cell: 2 as const },
    { url: scheduleStaffTallyUrl(scheduleId), cell: 6 as const },
    // 中心にする物＝勤務表の中の「シフトコマンド」の口（同じ URL を名乗っている）
    { url: scheduleCommandsUrl(scheduleId), cell: 2 as const, center: scheduleCommandsUrl(scheduleId) },
  ];
};

/** 泡の札に出す名前。脇の帯と同じ呼び方にそろえ、あとは種類ごとに言う */
const TITLE_BY_TYPE: Record<string, string> = {
  'schedule-list': '勤務表一覧', schedule: '勤務表', 'staff-list': 'スタッフ一覧', 'department-board': '部署と所属', staff: 'スタッフ',
  'store-list': '店舗', 'work-shift-list': '勤務帯', 'constraint-set': '制約', 'constraint-limit': '制約（人数）',
  'constraint-leader-rule': '責任者ルール', 'constraint-shift-interval-rule': '勤務間隔ルール',
  'staff-shift-wish': '希望シフト', 'shift-wish-month': '希望シフト（月）', 'shift-wish-list': '希望シフト一覧',
  'schedule-day': '1日の配置', 'schedule-staff': '出勤スタッフ', 'schedule-review': '見直し',
  'schedule-violation': '違反', 'schedule-extract': '抜き出し', 'schedule-world-line': '世界線',
  'schedule-tree': '世界線の木', 'shift-excel': 'Excel', 'world-file': 'ファイル',
  'schedule-reservation-info': '予約情報',
  'schedule-constraints': '制約', 'schedule-commands': 'シフトコマンド',
  'schedule-day-summary': '日ごとの集計', 'schedule-staff-tally': '人ごとの集計',
  'koyomi-calendar': 'こよみ',
  'leave-wallet': 'おやすみ財布',
  'leave-wallet-world-line': 'おやすみ財布の世界線',
};
const titleOf = (url: string): string | undefined => {
  const route = BubbleRouteRegistry.matchRoute(url);
  return (route && TITLE_BY_TYPE[route.type]) ?? menuItems.find((m) => m.url === url)?.label;
};

export function App() {
  const [sea, setSea] = useState<MandaraSeaHandle | null>(null);
  const openUrl = useCallback((url: string) => sea?.open(url), [sea]);
  const mandara = useMemo(
    () => (
      <MandaraSea
        routes={ROUTES}
        rootUrl={SCHEDULE_LIST_URL}
        seeds={MANDARA_SEEDS}
        startIn={SAMPLE_SCHEDULE_ID ? scheduleUrl(SAMPLE_SCHEDULE_ID) : undefined}
        titleOf={titleOf}
        firstChildrenOf={firstChildrenOf}
        // アドレスは旧い海と同じ形（/universe@<節>）。戻る・進むで並びが戻る
        worldLine={{ scopeId: 'hotel-mandara' }}
        onReady={setSea}
      />
    ),
    [],
  );
  return (
    <BublyStoreProvider
      persistKey="hotel-shift-puzzle-standalone"
      /**
       * ★ **開いた瞬間に「表」が見えている。** 一覧だけだと、初めて来た人には
       *   「押す物が並んでいるページ」でしかない ── 何ができるアプリか、1 回押すまで分からない。
       *   既定の形態の例データから勤務表を 1 つ一緒に開く（`sampleScheduleIdFor`。
       *   ホテルは作成途中の 8 月、行政は希望の入った 4 週）。
       * ★ 例データの無い形態のデプロイは空で始まるので、開く勤務表が無い。
       *   最初にやることは店舗を作ることなので、店舗の一覧と勤務表一覧を開く。
       */
      initialBubbleUrls={INITIAL_BUBBLE_URLS}
      enableWorldLine
      domainRegistry={DOMAIN}
      // アドレスを書くのは 1 人だけ。曼荼羅のときは曼荼羅の世界線が書く
      urlBinding={USE_MANDARA ? undefined : makeSnapshotCodec('universe')}
    >
      <KoyomiProvider>
        <SampleWhenEmpty />
        {/* スマホで初めて開いたときに、PC での作成・編集を勧める（MobileNotice の註） */}
        <MobileNotice />
        <LightweightByDefault />
        <BublyApp
          title="シフトントン"
          subtitle={appSubtitle}
          menuItems={menuItems}
          // 画面の地は黒（#316）。曼荼羅の地は `app.css` が上書きする
          backdropColor="#000000"
          // 岸はいったん切る。縁の近くで離すと思いがけず貼り付いて、初めての人が戸惑う
          isShowreEnabled={false}
          {...(USE_MANDARA ? { sea: mandara, onOpenUrl: openUrl } : {})}
        />
      </KoyomiProvider>
    </BublyStoreProvider>
  );
}

export default App;
