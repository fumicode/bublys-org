/**
 * createSchedule — 勤務表を作る ＝ その世界が生まれる
 *
 * 「勤務表を作る」は、世界線スコープ `Schedule:<id>` の**誕生**そのもの。
 * 起点ノードには次の一式が1ノードで載る:
 *   - 持ち主一式 … 勤務表・勤怠区分セット・制約セット・勤務スタッフ群
 *   - 固定メンバー … そのときのスタッフ名簿（参照のコピー。以後この世界では動かない）
 *
 * 名簿（固定メンバー）と勤務スタッフ群は役割が違う。名簿は「そのとき居た人たち」を
 * 焼き付けた台帳で、以後この世界では動かない。群は「そのうち誰がこの勤務表で働くか」で、
 * 世界の中で変わる（臨時の人を足す・外す・並べ替える）。生まれた瞬間だけは同じ顔ぶれ。
 *
 * 以前は repo.save を3回呼んでいたが、それだと1回目の save で世界が生まれてしまい、
 * 起点に勤怠区分セットも可能勤務帯も固定メンバーも載らない（そこへ時間移動しても戻らない）。
 * 誕生は1回・1ノード、が守るべきルール。
 *
 * 前月の確定版から引き継ぐもの（{@link PrecedingPeriodTail}：月末の勤務と★）を渡されたら、
 * それを持って生まれる（起点ノードに載る）。確定版を読むのは非同期なので、呼び出し側が
 * 先に済ませる（precedingMonth.ts の captureInheritance）。
 */
import {
  SchedulingTable,
  defaultAttendanceKindSetFor,
  AttendanceKindSet,
  WorkingStaffGroup,
  ConstraintSet,
  constraintVocabularyOf,
  type PrecedingPeriodTail,
  type FormatId,
  type SchedulePeriod,
} from "@bublys-org/shiftonton-model";
import {
  APP_SCOPE_ID,
  adoptGlobalValue,
  commitToScope,
  ensureWorldBorn,
  localScopeId,
  pinnableRefs,
  type BundleItem,
} from "../objects/commit.js";
import {
  SCHEDULE_TYPE,
  ATTENDANCE_KIND_SET_TYPE,
  WORKING_STAFF_GROUP_TYPE,
  CONSTRAINT_SET_TYPE,
  GLOBAL_CONSTRAINT_SET_ID,
  globalAttendanceKindSetId,
} from "../objects/shiftontonObjects.js";
import { attendanceKindSetIdOf } from "../objects/attendanceDictionary.js";

type StoreLike = {
  getState: () => {
    worldLineGraph?: {
      graphs?: Record<string, unknown>;
      cas?: Record<string, unknown>;
    };
  };
  dispatch: (action: unknown) => void;
};

/** 新しい勤務表の ID を生成する（採番は feature 層の仕事。ドメインは採番しない） */
export const newScheduleId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `sched-${Date.now()}`;

export function createSchedule(
  store: StoreLike,
  params: {
    storeId: string;
    period: SchedulePeriod;
    /** 形態ID（"hotel" / "government"）。フォールバック勤務帯の選択に使う */
    formatId?: FormatId;
    /**
     * 前月の確定版から引き継ぐもの（月末の勤務と★。precedingMonth.ts の captureInheritance）。
     * 前月が確定していない・確定版が読めなければ省略（今月1日から数える）
     */
    inheritance?: PrecedingPeriodTail;
  }
): SchedulingTable {
  const id = newScheduleId();
  const scopeId = localScopeId(SCHEDULE_TYPE, id);

  const { inheritance, formatId, ...where } = params;
  const schedule = SchedulingTable.create({ id, ...where }).withPrecedingTail(inheritance);

  // グローバルの勤怠区分セットをこの勤務表用のコピーにする（id を差し替えた別オブジェクト）。
  const formatGlobalId = formatId ? globalAttendanceKindSetId(formatId) : globalAttendanceKindSetId("hotel");
  const attendanceKindSet =
    adoptGlobalValue<AttendanceKindSet>(
      store, ATTENDANCE_KIND_SET_TYPE, (g) => g.withId(id), attendanceKindSetIdOf(formatGlobalId),
    )
    ?? defaultAttendanceKindSetFor(formatId, id);

  // 制約セットも同じ形でコピーする。グローバルで整えた責任者ルール・上限が、
  // 新しい勤務表の出発点になる。未投入なら既定値だけの空セット。
  const constraintSet =
    adoptGlobalValue<ConstraintSet>(
      store,
      CONSTRAINT_SET_TYPE,
      (global) => global.withId(schedule.constraintSetId),
      GLOBAL_CONSTRAINT_SET_ID
    ) ?? ConstraintSet.empty(schedule.constraintSetId, constraintVocabularyOf(formatId ?? "hotel"));

  // 固定メンバー。**参照**だけを見るので、値が CAS から追い出されていても取りこぼさない。
  const pinnedRefs = pinnableRefs(store, SCHEDULE_TYPE);
  const staffIds = pinnedRefs.map((ref) => ref.id);
  const staffGroup = WorkingStaffGroup.ofRoster(schedule.workingStaffGroupId, staffIds);

  const seed: BundleItem[] = [
    { type: SCHEDULE_TYPE, obj: schedule },
    { type: ATTENDANCE_KIND_SET_TYPE, obj: attendanceKindSet },
    { type: WORKING_STAFF_GROUP_TYPE, obj: staffGroup },
    { type: CONSTRAINT_SET_TYPE, obj: constraintSet },
  ];

  ensureWorldBorn(store, scopeId, seed);

  // アプリ全体スコープ（全世界の最新値インデックス）にも反映する。
  for (const { type, obj } of seed) commitToScope(store, APP_SCOPE_ID, type, obj);

  return schedule;
}
