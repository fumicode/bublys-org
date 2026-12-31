"use client";

import { useContext, type ReactNode } from "react";
import { BubbleRoute, BubblesContext, type OpeningPosition } from "@bublys-org/bubbles-ui";
import {
  WorldLineInspector,
  WorldLine3DInspector,
} from "@bublys-org/world-line-graph";
import {
  APP_SCOPE_ID,
  hotelCellRole,
  ModelClassDiagram,
  hotelNestedScope,
  StoreCollection,
  DepartmentsScope,
  DepartmentBoard,
  StaffCollection,
  StaffDetail,
  LeaveWalletList,
  LeaveWalletPanel,
  LeaveWalletWorldLineView,
  WorkShiftCollection,
  AttendanceKindCollection,
  ConstraintSetCollection,
  ConstraintLimitBubbleView,
  PersonalConstraintBubbleView,
  GLOBAL_CONSTRAINT_SET_ID,
  ScheduleCollection,
  ScheduleGrid,
  ScheduleConstraintsPanel,
  ShiftCommandsPanel,
  ScheduleDayDetail,
  ScheduleReservationInfoDetail,
  ExtractedSchedule,
  HotelObjectsProvider,
  ConfirmedReviewPanel,
  ScheduleWorldLineView,
  ScheduleWorldLineTreeView,
  WorkingStaffPanel,
  ScheduleViolationView,
  ShiftWishEditor,
  ShiftWishMonthList,
  ShiftWishStaffList,
  LeaderRuleView,
  AffinityRuleView,
  AffinityRuleSinglePanel,
  ShiftIntervalRuleView,
  WorldFilePanel,
  ShiftExcelPanel,
} from "@bublys-org/hotel-shift-puzzle-libs";
import { availablePeriodRuleKinds, availableStoreFormats } from "./storeFormats.js";
// バブル URL スキーム（app 層で一元管理）。import すると同時にオブジェクト URL の
// registerObjectUrl 副作用も走る。
import {
  scheduleDayUrl,
  scheduleCellUrl,
  HOTEL_URL_PREFIX,
  scheduleViolationUrl,
  scheduleStaffUrl,
  scheduleReservationInfoUrl,
  scheduleWorldLineUrl,
  constraintBubbleUrlOf,
  scheduleWorldLineTreeUrl,
  staffShiftWishUrl,
  shiftWishPeriodUrl,
  periodOfWishParams,
  scheduleStaffDetailUrl,
  leaveWalletUrl,
  leaveWalletWorldLineUrl,
  scheduleReviewUrl,
  scheduleUrl,
  shiftExcelUrl,
  scheduleConstraintsUrl,
  scheduleCommandsUrl,
  scheduleDaySummaryUrl,
  scheduleStaffTallyUrl,
} from "./bubbleUrls.js";
import { seaMode } from "./uiMode.js";

// 全バブルは統一リポジトリ（アプリ全体の世界線スコープ）にアクセスするため、
// HotelObjectsProvider（CASレジストリ）配下に置く。
const withObjects = (node: ReactNode) => (
  <HotelObjectsProvider>
    {/* 部署の名前は、どのバブルでも部署から引く */}
    <DepartmentsScope>{node}</DepartmentsScope>
  </HotelObjectsProvider>
);

// --- スタッフ一覧バブル ---
// --- 店舗一覧バブル（勤務表の外のデータ。選べる形態・区切り方はデプロイが決める） ---
const StoreListBubble: BubbleRoute["Component"] = () =>
  withObjects(
    <StoreCollection formats={availableStoreFormats} ruleKinds={availablePeriodRuleKinds} />
  );

// --- 部署と所属のバブル ---
const DepartmentBoardBubble: BubbleRoute["Component"] = () => withObjects(<DepartmentBoard />);

const StaffListBubble: BubbleRoute["Component"] = () => withObjects(<StaffCollection />);

// --- スタッフ詳細バブル ---
const StaffDetailBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const staffId = bubble.params.staffId;
  return withObjects(
    <StaffDetail
      staffId={staffId}
      shiftWishUrl={(period) => staffShiftWishUrl(staffId, period)}
      leaveWalletUrl={leaveWalletUrl(staffId)}
    />
  );
};

// --- 全員のおやすみ財布の一覧バブル（管理者の入口） ---
const LeaveWalletListBubble: BubbleRoute["Component"] = () =>
  withObjects(<LeaveWalletList walletUrl={leaveWalletUrl} />);

// --- おやすみ財布バブル（スタッフ1人の年休・代休の付与と使用） ---
const LeaveWalletBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <LeaveWalletPanel
      staffId={bubble.params.staffId}
      worldLineUrl={leaveWalletWorldLineUrl(bubble.params.staffId)}
    />
  );

// --- おやすみ財布の世界線バブル（残高の変わった経緯） ---
const LeaveWalletWorldLineBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(<LeaveWalletWorldLineView staffId={bubble.params.staffId} />);

// --- 勤務表から開いたスタッフ詳細バブル（その勤務表の前月の振り返りも出す） ---
const ScheduleStaffDetailBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const { staffId, scheduleId } = bubble.params;
  return withObjects(
    <StaffDetail
      staffId={staffId}
      scheduleId={scheduleId}
      shiftWishUrl={(period) => staffShiftWishUrl(staffId, period)}
      leaveWalletUrl={leaveWalletUrl(staffId)}
    />
  );
};

// --- シフト希望の入口バブル（希望を集める期が並ぶ） ---
const ShiftWishListBubble: BubbleRoute["Component"] = () =>
  withObjects(<ShiftWishMonthList periodUrl={shiftWishPeriodUrl} />);

const invalidPeriod = (
  <div style={{ padding: 16, color: "#666" }}>期の指定が正しくありません</div>
);

// --- その期のシフト希望一覧バブル（スタッフ全員 × 回収状況） ---
// 対象の期は URL（期のキー、または期を入れる前の :year/:month）で決まる。
// 別の期・別の人は、それぞれ別のバブルとして開く。
const ShiftWishMonthBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const period = periodOfWishParams(bubble.params);
  if (!period) return invalidPeriod;
  return withObjects(
    <ShiftWishStaffList
      period={period}
      wishUrl={(staffId) => staffShiftWishUrl(staffId, period)}
    />
  );
};

// --- スタッフの期ごとのシフト希望エディタバブル ---
const ShiftWishBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const period = periodOfWishParams(bubble.params);
  if (!period) return invalidPeriod;
  return withObjects(
    <ShiftWishEditor staffId={bubble.params.staffId} period={period} formatId={availableStoreFormats[0].id} />
  );
};

// --- 勤務帯リストバブル（リスト内で追加・編集） ---
// 行政版では AttendanceKindCollection（勤怠区分セット）を表示する。
// 同じバブル URL で中身が切り替わる（同じ概念には同じ入口）。
const WorkShiftListBubble: BubbleRoute["Component"] = () => {
  const formatId = availableStoreFormats[0].id;
  return formatId === "government"
    ? withObjects(<AttendanceKindCollection formatId={formatId} />)
    : withObjects(<WorkShiftCollection formatId={formatId} />);
};

// --- 制約セットバブル（グローバルのテンプレート。勤務表作成時にコピーされる） ---
const ConstraintSetBubble: BubbleRoute["Component"] = () =>
  withObjects(
    <ConstraintSetCollection
      formatId={availableStoreFormats[0].id}
      bubbleUrlOf={(kind, key) =>
        constraintBubbleUrlOf(GLOBAL_CONSTRAINT_SET_ID, kind, key)
      }
    />
  );

// --- 勤務表一覧バブル（複数の勤務表を作成・管理） ---
const ScheduleListBubble: BubbleRoute["Component"] = () =>
  withObjects(<ScheduleCollection formats={availableStoreFormats} />);

/**
 * 候補集合の計算 worker を作る。worker の作り方（new Worker + import.meta.url）は
 * bundler 依存なので、バブル URL と同じく app 層の関心事として ここ に置き、
 * ScheduleGrid へは関数として注入する。
 */
const createCandidatesWorker = () =>
  new Worker(new URL("../workers/candidates.worker.ts", import.meta.url), {
    type: "module",
  });

// --- 月間スタッフ勤務表バブル（グリッド + 可能勤務帯 / 世界線 / 自動シフトへのリンク） ---
// 世界線ビュー・キセキの木・振り返りは、それぞれ独立したボタンから勤務表バブルを opener にして
// 単独で開く。振り返りは ScheduleReviewBubble で独立バブルとして開く（#231）。
// `part` を渡すと、同じ勤務表の集計だけを描く泡になる（日ごと＝下の行／人ごと＝右の列）。
// 違反・日別などの URL の作り方は勤務表の泡と同じなので、同じ部品を部分だけ替えて使う
type ScheduleBubbleProps = Parameters<BubbleRoute["Component"]>[0] & { part?: "days" | "staff" };
const ScheduleBubbleBody = ({ bubble, part }: ScheduleBubbleProps) => {
  const { openBubble, isOpen, bringToFront } = useContext(BubblesContext);
  const scheduleId = bubble.params.scheduleId;
  // バブル URL のスキームは app 層（ここ）の関心事。
  // 勤務スタッフ・世界線・自動シフトは、勤務表バブルを opener にして bubble-side で開く。
  // 同じ URL をボタンの data-url（*Url props）にも渡すことで、ボタンから link bubble が伸びる。
  const workingStaffUrl = scheduleStaffUrl(scheduleId);
  const worldLineUrl = scheduleWorldLineUrl(scheduleId);
  // 各アクションの方向は元のバブル配置（下＝世界線、上＝違反）を踏襲する。
  const openSide = (url: string, position: OpeningPosition) =>
    openBubble(url, bubble.id, position);
  // 抽出はクリックした要素（バッジ／抽出ボタン）の近くに出したいので origin-side で開く
  const openOrigin = (url: string) => openBubble(url, bubble.id, "origin-side");
  const treeUrl = scheduleWorldLineTreeUrl(scheduleId);
  const rvUrl = scheduleReviewUrl(scheduleId);
  // 世界線ビューは勤務表に1つあれば足りる。すでに開いていれば新しく開かず、最前面へ出す
  // （何も起きないと押した手応えが無い）。解決案生成のあとの自動展開も、
  // ボタンのダブルクリックも、この1箇所を通る。
  const openWorldLine = () => {
    if (isOpen?.(worldLineUrl)) {
      bringToFront?.(worldLineUrl);
      return;
    }
    openSide(worldLineUrl, "bubble-side-bottom");
  };
  return withObjects(
    <ScheduleGrid
      scheduleId={scheduleId}
      onOpenWorldLine={openWorldLine}
      workingStaffUrl={workingStaffUrl}
      shiftWishesUrl={shiftWishPeriodUrl}
      worldLineUrl={worldLineUrl}
      treeUrl={treeUrl}
      bubbleUrlOf={(kind, key) => constraintBubbleUrlOf(scheduleId, kind, key)}
      staffBubbleUrl={(staffId) => scheduleStaffDetailUrl(scheduleId, staffId)}
      onOpenRule={(ruleKey) =>
        openOrigin(constraintBubbleUrlOf(scheduleId, "leaderRule", ruleKey))
      }
      dayBubbleUrl={(dayKey) => scheduleDayUrl(scheduleId, dayKey)}
      cellUrl={(staffId, dayKey) => scheduleCellUrl(scheduleId, staffId, dayKey)}
      violationBubbleUrl={(violationKey) =>
        scheduleViolationUrl(scheduleId, violationKey)
      }
      reservationInfoUrl={scheduleReservationInfoUrl(scheduleId)}
      shiftExcelUrl={availableStoreFormats.some(f => f.id === "government") ? shiftExcelUrl(scheduleId) : undefined}
      // 曼荼羅の上では、勤務表の泡の中身はシフト表だけ。制約・シフトコマンド・集計（日ごと・人ごと）はまわりの泡
      {...(seaMode.mandara
        ? {
            constraintsUrl: scheduleConstraintsUrl(scheduleId),
            commandsUrl: scheduleCommandsUrl(scheduleId),
            daySummaryUrl: scheduleDaySummaryUrl(scheduleId),
            staffTallyUrl: scheduleStaffTallyUrl(scheduleId),
          }
        : {})}
      part={part}
      createCandidatesWorker={createCandidatesWorker}
      reviewUrl={rvUrl}
      onOpenReview={() => openSide(rvUrl, "bubble-side-right")}
      precedingReviewUrl={scheduleReviewUrl}
    />
  );
};

const ScheduleBubble: BubbleRoute["Component"] = (props) => <ScheduleBubbleBody {...props} />;
// --- 勤務表のまわりの泡（曼荼羅UI）：集計。シフト表の下に日ごと、右に人ごと ---
const ScheduleDaySummaryBubble: BubbleRoute["Component"] = (props) => <ScheduleBubbleBody {...props} part="days" />;
const ScheduleStaffTallyBubble: BubbleRoute["Component"] = (props) => <ScheduleBubbleBody {...props} part="staff" />;

// --- 勤務表のまわりの泡（曼荼羅UI）：制約・シフトコマンド ---
// 勤務表の中（表の上の段）に置くときと同じ部品。選択とメッセージは勤務表と分け合う。
// 責任者ルールを足したら、その編集バブルをこの泡のそばに開く。世界線ビューは勤務表の下に開く
const ScheduleConstraintsBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const { openBubble } = useContext(BubblesContext);
  const scheduleId = bubble.params.scheduleId;
  return withObjects(
    <ScheduleConstraintsPanel
      scheduleId={scheduleId}
      bubbleUrlOf={(kind, key) => constraintBubbleUrlOf(scheduleId, kind, key)}
      onOpenRule={(ruleKey) =>
        openBubble(constraintBubbleUrlOf(scheduleId, "leaderRule", ruleKey), bubble.id, "origin-side")
      }
    />
  );
};

const ShiftCommandsBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const { openBubble, isOpen, bringToFront } = useContext(BubblesContext);
  const scheduleId = bubble.params.scheduleId;
  const worldLineUrl = scheduleWorldLineUrl(scheduleId);
  const openWorldLine = () => {
    if (isOpen?.(worldLineUrl)) {
      bringToFront?.(worldLineUrl);
      return;
    }
    openBubble(worldLineUrl, bubble.id, "bubble-side-bottom");
  };
  return withObjects(<ShiftCommandsPanel scheduleId={scheduleId} onOpenWorldLine={openWorldLine} />);
};

// --- 振り返りバブル（確定版の振り返りを独立したバブルとして開く） ---
const ScheduleReviewBubble: BubbleRoute["Component"] = ({ bubble }) => {
  const sid = bubble.params.scheduleId;
  return withObjects(
    <ConfirmedReviewPanel scheduleId={sid} scheduleUrl={scheduleUrl(sid)} />
  );
};

// --- 勤務スタッフ群バブル（勤務表の「勤務スタッフ」ボタンから開く） ---
const WorkingStaffBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(<WorkingStaffPanel scheduleId={bubble.params.scheduleId} />);

// --- 抽出勤務表バブル（選択スタッフだけの勤務表。「抽出」ボタンから開く） ---
const ExtractedScheduleBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <ExtractedSchedule
      scheduleId={bubble.params.scheduleId}
      staffIds={(bubble.params.staffIds ?? "").split(",").filter(Boolean)}
    />
  );

// --- 稼働日 詳細バブル（勤務表の日付ヘッダクリックで開く） ---
const ScheduleDayBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <ScheduleDayDetail
      scheduleId={bubble.params.scheduleId}
      dayKey={bubble.params.dayKey}
      createCandidatesWorker={createCandidatesWorker}
      staffBubbleUrl={(staffId) => scheduleStaffDetailUrl(bubble.params.scheduleId, staffId)}
      leaderRuleUrl={(ruleKey) => constraintBubbleUrlOf(bubble.params.scheduleId, "leaderRule", ruleKey)}
    />
  );

// --- 予約状況 詳細バブル（勤務表の予約行クリックで開く。稼働日ごとの宿泊人数・部屋数を入力） ---
const ScheduleReservationInfoBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(<ScheduleReservationInfoDetail scheduleId={bubble.params.scheduleId} />);

// --- 制約違反バブル（赤線クリックで開く） ---
const ScheduleViolationBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <ScheduleViolationView
      scheduleId={bubble.params.scheduleId}
      violationKey={bubble.params.violationKey}
    />
  );

// --- 勤務表の世界線ビューバブル（canvas版） ---
const ScheduleWorldLineBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(<ScheduleWorldLineView scheduleId={bubble.params.scheduleId} />);

// --- 勤務表のキセキの木ビューバブル（SVG版・読み取り専用） ---
const ScheduleWorldLineTreeBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(<ScheduleWorldLineTreeView scheduleId={bubble.params.scheduleId} />);

// --- 制約1つぶんのバブル（上部ルール行のアイコンをダブルクリックで開く） ---
// 主語は制約セットID（"global" か scheduleId）。グローバルのテンプレートからも
// 勤務表からも、同じルートで開く。
const LeaderRuleBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <LeaderRuleView
      constraintSetId={bubble.params.constraintSetId}
      ruleKey={bubble.params.ruleKey}
    />
  );

const AffinityRuleBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <AffinityRuleView constraintSetId={bubble.params.constraintSetId} />
  );

const AffinityRuleSingleBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <AffinityRuleSinglePanel
      constraintSetId={bubble.params.constraintSetId}
      pairKey={bubble.params.pairKey}
    />
  );

const ShiftIntervalRuleBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <ShiftIntervalRuleView
      constraintSetId={bubble.params.constraintSetId}
      ruleKey={bubble.params.ruleKey}
    />
  );

const ConstraintLimitBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <ConstraintLimitBubbleView
      constraintSetId={bubble.params.constraintSetId}
      limitKey={bubble.params.limitKey}
    />
  );

const PersonalConstraintBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <PersonalConstraintBubbleView
      constraintSetId={bubble.params.constraintSetId}
      specKey={bubble.params.specKey}
    />
  );

// 旧住所（勤務表を主語にしていた頃）。ポケットや開きっぱなしのバブルに残った URL を
// 切らないためのエイリアス。新しく作られる URL はすべて新しい住所になる。
const LegacyScheduleLeaderRuleBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(
    <LeaderRuleView
      constraintSetId={bubble.params.scheduleId}
      ruleKey={bubble.params.ruleKey}
    />
  );

const LegacyScheduleShiftIntervalRuleBubble: BubbleRoute["Component"] = ({
  bubble,
}) =>
  withObjects(
    <ShiftIntervalRuleView
      constraintSetId={bubble.params.scheduleId}
      ruleKey={bubble.params.ruleKey}
    />
  );

// --- Excel入出力バブル（勤務表のインポート・エクスポート） ---
const ShiftExcelBubble: BubbleRoute["Component"] = ({ bubble }) =>
  withObjects(<ShiftExcelPanel scheduleId={bubble.params.scheduleId} />);

// --- 勤務表ファイルバブル（世界線ごとローカルファイルへ保存・読み込み） ---
// 世界全体を扱うので勤務表 ID は取らない。Provider 配下に置くのは他バブルと同じ。
const WorldFileBubble: BubbleRoute["Component"] = () =>
  withObjects(
    <WorldFilePanel formats={availableStoreFormats} commentUrlPrefix={HOTEL_URL_PREFIX} />
  );

// --- 世界線インスペクタ（デバッグ用） ---
// 読み取り専用。Provider は要らない（Redux と IndexedDB を直接覗くだけ）が、
// 他バブルと揃えて配下に置いておく。既定で「アプリ全体スコープ」を選んで開く。
const WorldLineInspectorBubble: BubbleRoute["Component"] = () =>
  withObjects(<WorldLineInspector defaultScopeId={APP_SCOPE_ID} />);

// --- 世界線 3D ビュー（デバッグ用） ---
// 入れ子も立場（固定メンバーか）も、このバブリの記述子だけから導く純粋なクエリで答える。
// 中身は libs の objects/worldLineViewQueries.ts に対で置いてある。
// このバブリの入れ子はアドレス連動しない（名前の規約だけ）ので isLinked は渡さない。
const WorldLine3DBubble: BubbleRoute["Component"] = () =>
  withObjects(
    <WorldLine3DInspector
      rootScopeId={APP_SCOPE_ID}
      resolveNestedScopeId={hotelNestedScope}
      // 「勤務表から見たスタッフは焼き付いていて動かない」を図に語らせる。
      // 判定は記述子だけから導く純粋なクエリ（読むだけ）なので、
      // module トップレベルの参照のままで済む＝レイアウトを作り直させない
      resolveCellRole={hotelCellRole}
    />
  );

// --- モデルのクラス図 ---
// 構造は TypeScript のソースから生成したもの、世界線での所属は記述子から。
// 別々の出どころを、それぞれ知っている側に聞いている（片方を推測で埋めない）。
const ModelClassDiagramBubble: BubbleRoute["Component"] = () =>
  withObjects(<ModelClassDiagram />);

/** このバブリのバブルルート定義 */
export const hotelShiftPuzzleBubbleRoutes: BubbleRoute[] = [
  // 希望のバブルは期のキーで開く。:year/:month は期を入れる前の URL（保存済みの配置に残っている）
  { pattern: "hotel-shift-puzzle/staffs/:staffId/shift-wish/:periodKey", type: "staff-shift-wish", Component: ShiftWishBubble },
  { pattern: "hotel-shift-puzzle/staffs/:staffId/shift-wish/:year/:month", type: "staff-shift-wish", Component: ShiftWishBubble },
  { pattern: "hotel-shift-puzzle/shift-wishes/:periodKey", type: "shift-wish-month", Component: ShiftWishMonthBubble },
  { pattern: "hotel-shift-puzzle/shift-wishes/:year/:month", type: "shift-wish-month", Component: ShiftWishMonthBubble },
  { pattern: "hotel-shift-puzzle/shift-wishes", type: "shift-wish-list", Component: ShiftWishListBubble },
  { pattern: "hotel-shift-puzzle/leave-wallets", type: "leave-wallet-list", Component: LeaveWalletListBubble },
  { pattern: "hotel-shift-puzzle/staffs/:staffId/leave-wallet/world-line", type: "leave-wallet-world-line", Component: LeaveWalletWorldLineBubble, bubbleOptions: { contentBackground: "rgba(15,18,28,0.3)", fillsContainer: true, defaultSize: { width: 400, height: 300 } } },
  { pattern: "hotel-shift-puzzle/staffs/:staffId/leave-wallet", type: "leave-wallet", Component: LeaveWalletBubble },
  { pattern: "hotel-shift-puzzle/staffs/:staffId", type: "staff", Component: StaffDetailBubble },
  { pattern: "hotel-shift-puzzle/stores", type: "store-list", Component: StoreListBubble },
  { pattern: "hotel-shift-puzzle/departments", type: "department-board", Component: DepartmentBoardBubble, bubbleOptions: { defaultSize: { width: 680, height: 520 } } },
  { pattern: "hotel-shift-puzzle/staffs", type: "staff-list", Component: StaffListBubble },
  { pattern: "hotel-shift-puzzle/work-shifts", type: "work-shift-list", Component: WorkShiftListBubble },
  // 制約1つぶんのバブル。具体的な pattern を先に置く（constraints 単体より上）
  { pattern: "hotel-shift-puzzle/constraints/:constraintSetId/personal/:specKey", type: "personal-constraint", Component: PersonalConstraintBubble, bubbleOptions: { defaultSize: { width: 350, height: 450 } } },
  { pattern: "hotel-shift-puzzle/constraints/:constraintSetId/limits/:limitKey", type: "constraint-limit", Component: ConstraintLimitBubble, bubbleOptions: { defaultSize: { width: 300, height: 320 } } },
  { pattern: "hotel-shift-puzzle/constraints/:constraintSetId/leader-rules/:ruleKey", type: "constraint-leader-rule", Component: LeaderRuleBubble },
  { pattern: "hotel-shift-puzzle/constraints/:constraintSetId/affinity-rules/:pairKey", type: "constraint-affinity-rule-single", Component: AffinityRuleSingleBubble, bubbleOptions: { defaultSize: { width: 320, height: 200 } } },
  { pattern: "hotel-shift-puzzle/constraints/:constraintSetId/affinity-rules", type: "constraint-affinity-rules", Component: AffinityRuleBubble },
  { pattern: "hotel-shift-puzzle/constraints/:constraintSetId/shift-interval-rules/:ruleKey", type: "constraint-shift-interval-rule", Component: ShiftIntervalRuleBubble },
  { pattern: "hotel-shift-puzzle/constraints", type: "constraint-set", Component: ConstraintSetBubble, bubbleOptions: { defaultSize: { width: 760, height: 460 } } },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/excel", type: "shift-excel", Component: ShiftExcelBubble, bubbleOptions: { defaultSize: { width: 400, height: 380 } } },
  { pattern: "hotel-shift-puzzle/file", type: "world-file", Component: WorldFileBubble },
  // インスペクタは表が詰まっているので、窓型（fillsContainer）で大きめに開く
  { pattern: "hotel-shift-puzzle/world-line-inspector", type: "world-line-inspector", Component: WorldLineInspectorBubble, bubbleOptions: { fillsContainer: true, defaultSize: { width: 900, height: 600 } } },
  // クラス図は横に広いので、窓型で大きめに開く
  { pattern: "hotel-shift-puzzle/model-class-diagram", type: "model-class-diagram", Component: ModelClassDiagramBubble, bubbleOptions: { fillsContainer: true, defaultSize: { width: 1200, height: 760 } } },
  { pattern: "hotel-shift-puzzle/world-line-3d", type: "world-line-3d", Component: WorldLine3DBubble, bubbleOptions: { fillsContainer: true, defaultSize: { width: 1100, height: 700 } } },
  // 世界線ビューは左下のボタンを opener に bubble-side で開く（canvas を透かす半透明ダーク背景）。
  // URL は /history だと bubbles-ui が下部ストリップ展開に特別扱いするため /world-line にしている。
  // canvas は容器いっぱいに広がるので fillsContainer（窓型レイアウト）で開く。universe ではない
  // ので普通の BubbleView（クリック可）として描かれ、窓をリサイズすると canvas も伸縮する。
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/world-line", type: "schedule-world-line", Component: ScheduleWorldLineBubble, bubbleOptions: { contentBackground: "rgba(15,18,28,0.3)", fillsContainer: true, defaultSize: { width: 400, height: 300 } } },
  // キセキの木ビューも同じくSVGを透かすため背景は半透明ダークに揃える。
  // 木の全体像をゆったり眺められるよう、世界線ビューより大きめの窓（fillsContainer）で開く。
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/tree", type: "schedule-tree", Component: ScheduleWorldLineTreeBubble, bubbleOptions: { contentBackground: "rgba(15,18,28,0.3)", fillsContainer: true, defaultSize: { width: 700, height: 500 } } },
  // 旧住所（エイリアス）。新しい URL は constraints/:constraintSetId/... で作られる
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/leader-rules/:ruleKey", type: "schedule-leader-rule", Component: LegacyScheduleLeaderRuleBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/shift-interval-rules/:ruleKey", type: "schedule-shift-interval-rule", Component: LegacyScheduleShiftIntervalRuleBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/staffs/:staffId", type: "staff", Component: ScheduleStaffDetailBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/staff", type: "schedule-staff", Component: WorkingStaffBubble, bubbleOptions: { defaultSize: { width: 620, height: 440 } } },
  // 抽出バブルはフロストガラス調：背景を半透明にして裏がうっすら見えるようにする（ぼかしは中で付与）
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/extract/:staffIds", type: "schedule-extract", Component: ExtractedScheduleBubble, bubbleOptions: { contentBackground: "hsla(0, 0%, 100%, 0.5)" } },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/review", type: "schedule-review", Component: ScheduleReviewBubble, bubbleOptions: { defaultSize: { width: 600, height: 500 } } },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/violations/:violationKey", type: "schedule-violation", Component: ScheduleViolationBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/days/:dayKey", type: "schedule-day", Component: ScheduleDayBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/constraints", type: "schedule-constraints", Component: ScheduleConstraintsBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/commands", type: "schedule-commands", Component: ShiftCommandsBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/day-summary", type: "schedule-day-summary", Component: ScheduleDaySummaryBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/staff-tally", type: "schedule-staff-tally", Component: ScheduleStaffTallyBubble },
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId/reservation-info", type: "schedule-reservation-info", Component: ScheduleReservationInfoBubble },
  // 勤務表は 1 か月ぶんの表（名前 + 31 日 + 集計 ≒ 1490px）がそのまま入る大きさで開く。
  // 画面に入らない分は、開くときに見えている範囲まで縮む（Bubble.fitInto）
  { pattern: "hotel-shift-puzzle/schedules/:scheduleId", type: "schedule", Component: ScheduleBubble, bubbleOptions: { defaultSize: { width: 1560, height: 1100 } } },
  { pattern: "hotel-shift-puzzle/schedules", type: "schedule-list", Component: ScheduleListBubble },
];
