'use client';

/**
 * このバブリのオブジェクト型を「1箇所」で定義する。
 *
 * 1つの型に1エントリ書くだけで:
 *   - ドラッグ&ドロップ（registerObjects 経由）
 *   - バブルのダブルクリック展開（open）
 *   - 世界線記録（serialize を付けると対象になる）
 * がすべて効く。型を増やしても Provider を作る必要はない。
 */
import React from "react";
import PersonIcon from "@mui/icons-material/Person";
import GroupsIcon from "@mui/icons-material/Groups";
import RuleIcon from "@mui/icons-material/Rule";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import AssessmentIcon from "@mui/icons-material/Assessment";
import StorefrontIcon from "@mui/icons-material/Storefront";
import ApartmentIcon from "@mui/icons-material/Apartment";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import {
  Department,
  Staff,
  type StaffPlain,
  WorkingStaffGroup,
  type WorkingStaffGroupPlain,
  WorkShiftSet,
  type WorkShiftSetPlain,
  AttendanceKindSet,
  type AttendanceKindSetPlain,
  SchedulingTable,
  DailyReservationInfo,
  StaffPeriodShiftWish,
  type StaffPeriodShiftWishPlain,
  ConstraintSet,
  type ConstraintSetPlain,
  ConfirmedSchedule,
  type ConfirmedSchedulePlain,
  Organization,
  type OrganizationPlain,
  Store,
  type StorePlain,
  type SchedulingTablePlain,
  LeaveWallet,
  type LeaveWalletPlain,
} from "@bublys-org/shiftonton-model";
import { objectShape, primitiveShape } from "@bublys-org/domain-registry";
import { defineObjects, makeObjectsProvider } from "./framework.js";
import { AppWorld } from "./world.js";
import { localScopeId } from "./commit.js";
// 型名は画面の「もの」としての名前と同じ文字列（まだ保存されていない財布も開けるように）
import { LEAVE_WALLET_VIEW_TYPE } from "../ui/viewObjectTypes.js";

/** オブジェクト型名 */
/** 組織（ルート集約。業界を切り分ける） */
export const ORGANIZATION_TYPE = "Organization";
/** 店舗（勤務表の外のデータ。勤務表を作るときに読むだけ） */
export const STORE_TYPE = "Store";
export const STAFF_TYPE = "Staff";
/** 部署（スタッフの所属先。スタッフは id で指す） */
export const DEPARTMENT_TYPE = "Department";
/** 勤務表ごとの「働く人たち」。勤務表が workingStaffGroupId で指す（id=scheduleId） */
export const WORKING_STAFF_GROUP_TYPE = "WorkingStaffGroup";
export const WORKSHIFT_SET_TYPE = "WorkShiftSet";
/**
 * グローバルの勤務帯セット（テンプレート）の固定ID。形態ごとに分かれている。
 * 勤務表作成時にこれをコピーする。
 * @deprecated 形態を指定して {@link globalWorkShiftSetId} を使う。
 *   既存の "global" はホテル用として読み替える（互換のため残す）。
 */
export const GLOBAL_WORKSHIFT_SET_ID = "global-hotel";

/** 形態ごとのグローバル勤務帯セットID */
export const globalWorkShiftSetId = (formatId: string): string =>
  `global-${formatId}`;

/** そのIDがグローバル勤務帯セット（テンプレート）のものか。旧 "global" も含む */
export const isGlobalWorkShiftSetId = (id: string): boolean =>
  id.startsWith("global-") || id === "global";

/** 勤怠区分セット（行政版の統一モデル。勤務帯も休暇も不在勤務もすべて AttendanceKind で表す） */
export const ATTENDANCE_KIND_SET_TYPE = "AttendanceKindSet";

/** 形態ごとのグローバル勤怠区分セットID（WorkShiftSet と同じ命名規則） */
export const globalAttendanceKindSetId = (formatId: string): string =>
  `global-attendance-kind-${formatId}`;

/** そのIDがグローバル勤怠区分セット（テンプレート）のものか */
export const isGlobalAttendanceKindSetId = (id: string): boolean =>
  id.startsWith("global-attendance-kind-");

export const SCHEDULE_TYPE = "Schedule";
/** 稼働日ごとの予約状況（宿泊人数・部屋数）。勤務表ごとに1つ（id=scheduleId）。 */
export const SCHEDULE_RESERVATION_INFO_TYPE = "ScheduleReservationInfo";
export const STAFF_SHIFT_WISH_TYPE = "StaffPeriodShiftWish";

/**
 * 制約セット。勤務帯セットと同じく2通り:
 *   グローバルのテンプレート（id="global"）／勤務表ごとの独自セット（id=scheduleId）
 */
export const CONSTRAINT_SET_TYPE = "ConstraintSet";
/** グローバルの制約セット（テンプレート）の固定ID。勤務表作成時にこれをコピーする。 */
export const GLOBAL_CONSTRAINT_SET_ID = "global";

/**
 * 確定版（店舗×月で1つ。#231）。型名は保存されている世界線の参照に載っているので、
 * クラスを ConfirmedSchedule に改めたあとも旧名 "ScheduleReport" のまま変えない。
 */
export const CONFIRMED_SCHEDULE_TYPE = "ScheduleReport";

/** おやすみ財布（スタッフ1人に1つ。年休・代休の付与と使用。id はスタッフの id） */
export const LEAVE_WALLET_TYPE = LEAVE_WALLET_VIEW_TYPE;

// 注: バブル URL（開く URL のスキーム）は app 層の関心事なので、ここ（libs）では持たない。
// オブジェクトの正規 URL は app の registration/bubbleUrls.ts が registerObjectUrl で登録する。
export const SHIFTONTON_OBJECTS = defineObjects({
  Organization: {
    class: Organization,
    getId: (o: Organization) => o.id,
    icon: React.createElement(ApartmentIcon, { fontSize: "small" }),
    // 組織は世界に属さない（external、既定）。子に Store[] を持つので codec を明示する。
    serialize: {
      toJSON: (o: Organization) => o.toPlain(),
      fromJSON: (j) => Organization.fromPlain(j as OrganizationPlain),
    },
  },
  Store: {
    class: Store,
    getId: (s: Store) => s.id,
    icon: React.createElement(StorefrontIcon, { fontSize: "small" }),
    // 勤務表の外のデータ。世界に属さない（external、既定）。店舗の設定は勤務表を作るときに
    // 読むだけで、できた勤務表は自分の期を持つので、時間移動で店舗が戻る必要は無い。
    // 形態・期の決め方をインスタンスで持つので codec を明示する。
    serialize: {
      toJSON: (s: Store) => s.toPlain(),
      fromJSON: (j) => Store.fromPlain(j as StorePlain),
    },
  },
  Department: {
    class: Department,
    getId: (d: Department) => d.id,
    icon: React.createElement(ApartmentIcon, { fontSize: "small" }),
    // 世界に属さない（external、既定）。スタッフは勤務表の世界に焼き付くが、部署の名前は
    // 焼き付けない ── 名前を直したら、どの勤務表でも同じ名前で読めるように。
    // 子を持たないので既定の state 規約のまま。
  },
  Staff: {
    class: Staff,
    getId: (s: Staff) => s.id,
    icon: React.createElement(PersonIcon, { fontSize: "small" }),
    // url は app 層（registration/bubbleUrls.ts）で登録する
    // 休みの形をインスタンスで持つので codec を明示する（plain にするのは記録するこの1箇所）
    serialize: {
      toJSON: (s: Staff) => s.toPlain(),
      fromJSON: (j) => Staff.fromPlain(j as StaffPlain),
    },
    //
    // 固定メンバー。名簿はグローバルの資産だが、勤務表は「その時点のメンバーで組んだ記録」
    // なので、あとの入退社・改名に揺さぶられてはいけない。勤務表の世界が生まれるときに
    // そのときの参照が焼き付けられ、以後その世界の中では動かない
    // （どの世界へ焼くかは Schedule 側の scope.pinTypes が決める）。
    membership: { kind: "pinned" },
    // ドメインスキーマ（object-transformer など横断で使う）
    shape: objectShape([
      { name: "id", shape: primitiveShape("string"), required: true, label: "ID" },
      { name: "name", shape: primitiveShape("string"), required: true, label: "名前" },
      { name: "department", shape: primitiveShape("string"), required: false, label: "所属部署（id）" },
    ]),
  },
  WorkingStaffGroup: {
    class: WorkingStaffGroup,
    getId: (g: WorkingStaffGroup) => g.id,
    icon: React.createElement(GroupsIcon, { fontSize: "small" }),
    // 勤務表とスタッフの間に噛む入れ物。「誰が働くか」を持つ。
    //
    // スタッフ本体（固定メンバー）とは属し方が違う。名簿は世界が生まれた瞬間に焼き付いて
    // 動かないが、**誰が働くかはこの世界の中で変わる**（臨時の人を足す・外す・並べ替える）。
    // だから群は live で、親 Schedule の世界線に相乗りする（case B）。
    // 臨時の人の実体は群が抱えるので、名簿には出ずに時間移動で一緒に戻る。
    //
    // 入れ子にインスタンスを持つので codec を明示（Schedule と同じ）。
    // state は保存形ではなくドメインの形なので、plain にするのは記録するこの1箇所でやる。
    serialize: {
      toJSON: (g: WorkingStaffGroup) => g.toPlain(),
      fromJSON: (j) => WorkingStaffGroup.fromPlain(j as WorkingStaffGroupPlain),
    },
    membership: {
      kind: "live",
      homeScope: (id: string) => localScopeId(SCHEDULE_TYPE, id),
    },
  },
  WorkShiftSet: {
    class: WorkShiftSet,
    getId: (s: WorkShiftSet) => s.id,
    // 2通りの使われ方をする集約:
    //   - グローバルのテンプレート（id="global"）… ローカル世界線を持たない
    //   - 勤務表ごとの独自セット（id=scheduleId）… 親 Schedule の世界線に束ねる（case B）
    // 入れ子にインスタンス（WorkShift）を持つので codec を明示。
    serialize: {
      toJSON: (s: WorkShiftSet) => s.toPlain(),
      fromJSON: (j) => WorkShiftSet.fromPlain(j as WorkShiftSetPlain),
    },
    membership: {
      kind: "live",
      homeScope: (id: string) =>
        isGlobalWorkShiftSetId(id) ? undefined : localScopeId(SCHEDULE_TYPE, id),
    },
  },
  AttendanceKindSet: {
    class: AttendanceKindSet,
    getId: (s: AttendanceKindSet) => s.id,
    // 行政版の勤怠区分セット。WorkShiftSet と同じ2通りの使われ方:
    //   - グローバルのテンプレート（id="global-attendance-kind-government"）… ローカル世界線を持たない
    //   - 勤務表ごとの独自セット（id=scheduleId）… 親 Schedule の世界線に束ねる（case B）
    // 入れ子にインスタンス（AttendanceKind）を持つので codec を明示。
    serialize: {
      toJSON: (s: AttendanceKindSet) => s.toPlain(),
      fromJSON: (j) => AttendanceKindSet.fromPlain(j as AttendanceKindSetPlain),
    },
    membership: {
      kind: "live",
      homeScope: (id: string) =>
        isGlobalAttendanceKindSetId(id) ? undefined : localScopeId(SCHEDULE_TYPE, id),
    },
  },
  Schedule: {
    class: SchedulingTable,
    getId: (s: SchedulingTable) => s.state.id,
    icon: React.createElement(CalendarMonthIcon, { fontSize: "small" }),
    // url は app 層（registration/bubbleUrls.ts）で登録する
    // 入れ子にインスタンスを持つので codec を明示
    serialize: {
      toJSON: (s: SchedulingTable) => s.toPlain(),
      fromJSON: (j) => SchedulingTable.fromPlain(j as SchedulingTablePlain),
    },
    // 勤務表ごとのローカル世界線（自分のスコープ）
    membership: {
      kind: "live",
      homeScope: (id: string) => localScopeId(SCHEDULE_TYPE, id),
    },
    // この世界が生まれるとき、そのときのスタッフ名簿を焼き付ける
    scope: { pinTypes: [STAFF_TYPE] },
  },
  ScheduleReservationInfo: {
    class: DailyReservationInfo,
    getId: (r: DailyReservationInfo) => r.id,
    // 稼働日ごとの予約状況（宿泊人数・部屋数）は「実際の予約」という外部の実データ。
    // シフト作成の試行錯誤（勤務表の世界線）とは別物なので、世界に属さない（external、既定）。
    // 勤務表の世界の中から読んでも常にグローバルを見るので、時間移動しても予約状況は
    // 変わらない（ConfirmedSchedule と同じ考え方）。
    // state が完全 plain（scheduleId ＋ byDay マップ）なので serialize 不要。
  },
  StaffPeriodShiftWish: {
    class: StaffPeriodShiftWish,
    getId: (w: StaffPeriodShiftWish) => w.id,
    // スタッフ×期で1つ。店舗・勤務表には依存しないので世界に属さない（external、既定）。
    // 期をインスタンスで持つので codec を明示する（暦月の期は前と同じ year/month で書くので、
    // 保存済みの希望と形・ハッシュが変わらない）。
    serialize: {
      toJSON: (w: StaffPeriodShiftWish) => w.toPlain(),
      fromJSON: (j) => StaffPeriodShiftWish.fromPlain(j as StaffPeriodShiftWishPlain),
    },
  },
  ConstraintSet: {
    class: ConstraintSet,
    getId: (c: ConstraintSet) => c.id,
    icon: React.createElement(RuleIcon, { fontSize: "small" }),
    // 勤務帯セットと同じく2通りの使われ方をする集約:
    //   - グローバルのテンプレート（id="global"）… ローカル世界線を持たない
    //   - 勤務表ごとの独自セット（id=scheduleId）… 親 Schedule の世界線に束ねる（case B）。
    //     担当者をドロップで足すと世界線にノードが増え、時間移動で一緒に戻る
    // 入れ子にインスタンス（ShiftLeaderRule）を持つので codec を明示。
    serialize: {
      toJSON: (c: ConstraintSet) => c.toPlain(),
      // 読むときは形態を問わずどの制約も読む（落とすと次の保存で消える）
      fromJSON: (j) => ConstraintSet.fromPlain(j as ConstraintSetPlain),
    },
    membership: {
      kind: "live",
      homeScope: (id: string) =>
        id === GLOBAL_CONSTRAINT_SET_ID ? undefined : localScopeId(SCHEDULE_TYPE, id),
    },
  },
  // 保存上の型名は旧名のまま（CONFIRMED_SCHEDULE_TYPE を参照）
  ScheduleReport: {
    class: ConfirmedSchedule,
    getId: (r: ConfirmedSchedule) => r.state.id,
    icon: React.createElement(AssessmentIcon, { fontSize: "small" }),
    // 確定時点のスナップショット。世界に属さない（external、既定）。
    // 勤務表の世界に相乗りさせると、時間移動のたびに現れたり消えたりして確定記録の
    // 意味が壊れる。保存形は旧形式の名前（contributionScores）も読めるよう codec を明示する。
    serialize: {
      toJSON: (r: ConfirmedSchedule) => r.toPlain(),
      fromJSON: (j) => ConfirmedSchedule.fromPlain(j as ConfirmedSchedulePlain),
    },
  },
  LeaveWallet: {
    class: LeaveWallet,
    getId: (w: LeaveWallet) => w.id,
    icon: React.createElement(AccountBalanceWalletIcon, { fontSize: "small" }),
    // 財布は**自分の世界線**を持つ（勤務表と同じ「自分のスコープ」）。1ノード＝1回の増減なので、
    // 世界線がそのまま残高の変わった経緯になる。勤務表の世界には相乗りさせない
    // （勤務表の時間移動で残高が戻ってしまう）。
    // 入れ子にインスタンス（残高・付与・使用）を持つので codec を明示する。
    serialize: {
      toJSON: (w: LeaveWallet) => w.toPlain(),
      fromJSON: (j) => LeaveWallet.fromPlain(j as LeaveWalletPlain),
    },
    membership: {
      kind: "live",
      homeScope: (id: string) => localScopeId(LEAVE_WALLET_TYPE, id),
    },
  },
});

const ObjectsProvider = makeObjectsProvider(SHIFTONTON_OBJECTS);

/**
 * 世界線対象オブジェクトをまとめた Provider（バブリ全体で1つ）。
 * 併せて根の World（グローバル台帳）を張る。バブルはここから世界に入る。
 */
export const ShiftontonObjectsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <ObjectsProvider>
    <AppWorld>{children}</AppWorld>
  </ObjectsProvider>
);
