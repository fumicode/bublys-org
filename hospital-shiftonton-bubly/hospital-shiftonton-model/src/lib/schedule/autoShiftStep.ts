/**
 * AutoShiftStep — 段階的に実行できる自動シフトの「1ステップ（コマンド）」の共通型。
 *
 * 自動シフトは1発で全部やるのではなく、目的の違う複数のステップに分ける:
 *   - 希望を叶える（スタッフの希望を反映）
 *   - 必要人数を埋める（需要に足りない帯へ割り当て）
 *   - …今後さらに増える可能性
 *
 * すべてのステップは同じ型（AutoShiftStep）に揃える。これにより UI 側は
 * 登録されたステップ一覧をボタンとして並べ、ユーザーが好きな段階を好きな順で
 * 個別に実行できる。新しいコマンドはこの型で実装してリストに足すだけ。
 *
 * 全ステップ共通の大原則:
 *   1. 既に人間が入力済みのセル（出勤・休み）は絶対に上書きしない（未定セルだけ触る）
 *   2. 休みを希望している人を無理やり勤務させない
 *
 * 純粋・不変。run は新しい勤務表と結果サマリを返す。
 */
import type { WorkingDay } from "./WorkingDay.js";
import type { MonthlyStaffSchedule, ShiftCell } from "./MonthlyStaffSchedule.js";
import type { ScheduleConstraint } from "./ScheduleConstraint.js";
import type { ShiftPairingRule } from "./ShiftPairingRule.js";
import { introducesViolation } from "./placementCheck.js";
/** デコード済みの「その日のその人の希望」。希望キーの意味解釈は上位層が行う */
export type DecodedWish =
  /** 希望なし（需要充足の候補になる） */
  | { kind: "neutral" }
  /** 休みたい（休みに確定）。reason があれば種別つき休み（年休など） */
  | { kind: "day-off"; reason?: string }
  /** この勤務帯に就きたい（1つだけ確定している） */
  | { kind: "work"; shiftId: string }
  /** 希望はあるが自動では決められない（触らず人間へ） */
  | { kind: "ambiguous" };

/** 各ステップが共通で受け取る文脈（希望・制約・勤務帯名↔ID など） */
export type AutoShiftContext = {
  /** 割当対象のスタッフID一覧 */
  staffIds: string[];
  /** 勤務帯名 → この勤務表で使う勤務帯ID（需要は名前で持つので実体IDへ解決する） */
  shiftIdByName: Map<string, string>;
  /** 勤務帯ID → 勤務帯名（割当人数を需要の名前粒度で数えるため） */
  shiftNameById: Map<string, string>;
  /** (staffId, day) のデコード済み希望を返す。省略時の人は neutral 扱い */
  preferenceOf: (staffId: string, day: WorkingDay) => DecodedWish;
  /**
   * staffId がその日 shiftId に入れるか（希望の×／○）。省略時は全可。
   * 可能勤務帯はここに入れない。制約（constraints）として渡すので、置くたびの判定が守る。
   */
  isAvailable?: (staffId: string, shiftId: string, day: WorkingDay) => boolean;
  /**
   * 勤務表の制約リスト（違反表示・候補集合と同じもの）。**置くたびに、新しい違反が出ないかを見る**
   * （連勤・遅番明け・休日・希望…）。制約の中身は見ないので、制約を足せばそれも守られる。
   * 省略時は制約を見ない。
   */
  constraints?: ScheduleConstraint[];
  /**
   * 月の最低休日数。指定すると「必要人数を埋める」は先にこの日数の休みを確保してから埋める。
   * （先に需要で埋め切ってしまうと、空きセルが無くなって月◯日休めなくなるため）
   */
  minDayOff?: number;
  /** 1日に休んでよい人数の上限。休みを入れるときにこれを超えない。 */
  maxDayOffPerDay?: number;
  /**
   * 全体の連勤上限（制約セットの値）。休みを置くとき、出勤の塊をこの長さで区切るのに使う。
   * 省略時は上限なしとして扱う。
   */
  maxConsecutiveWorkdays?: number;
  /**
   * カテゴリ単位の需要（病院版）。深夜計・準夜計・日勤計など、複数の勤務帯を
   * 1つのカテゴリとしてまとめた必要人数を持つ。省略時はカテゴリ単位の充足を見ない。
   */
  categoryDemand?: ReadonlyArray<{
    /** カテゴリ名（RequiredStaffing に保存されるキー。例: "深夜"） */
    category: string;
    /** このカテゴリに属する勤務帯ID（配列順＝配置優先順） */
    shiftIds: string[];
  }>;
  /**
   * ペアリングルール（準夜→深夜など）。設定すると、ペアリング対象の勤務帯を
   * 配置するときにセットで連結配置する（片方だけ残さない）。
   */
  pairingRules?: readonly ShiftPairingRule[];
  /**
   * 勤務帯ID → 夜勤実働分。夜勤カテゴリに属さない帯は含まない。
   * 候補ソートで夜勤時間のバランシングに使う（夜勤が少ない人を優先）。
   */
  nightWorkMinutesById?: ReadonlyMap<string, number>;
};

/**
 * makeSatisfyLeaderRulesStep が「他の責任者ルールとの兼ね合いで一意に決め切れず、
 * 未定のまま残した」責任者枠。resolveAmbiguousLeaderSlotsStep がこれを受けて
 * phase違いで複数案（世界線の兄弟ブランチ）を作るのに使う。
 */
export type AmbiguousLeaderSlot = {
  day: WorkingDay;
  ruleKey: string;
  /** 担当勤務帯ID（解決済み。resolver がルールを引き直さなくて済むように） */
  shiftId: string;
  /** なお必要な人数（minCount - 現在の充足数） */
  remainingNeed: number;
  /** 他ルールで必要な人を除外した後もなお残る候補（空 = 全員が他ルールで必要） */
  candidates: string[];
  /** 除外前の候補（candidates が remainingNeed に足りないときのフォールバック） */
  fallbackCandidates: string[];
};

export type AutoShiftStepResult = {
  /** このステップ実行後の勤務表 */
  schedule: MonthlyStaffSchedule;
  /** このステップで新たに確定したセル数 */
  assigned: number;
  /** 人間向けの結果メッセージ */
  message: string;
  /** makeSatisfyLeaderRulesStep 専用。他のステップは省略する */
  ambiguousLeaderSlots?: AmbiguousLeaderSlot[];
};

/** 段階的に実行できる自動シフトの1ステップ（コマンド） */
export interface AutoShiftStep {
  /** 一意なキー（UI識別・将来のURL用） */
  readonly key: string;
  /** 表示名（ボタンのラベル） */
  readonly label: string;
  /** 説明（ツールチップ） */
  readonly description: string;
  /**
   * 同じ目的の別戦略をまとめるグループキー（任意）。
   * 同じ group を持つステップ同士は「切り替えて使う代替アルゴリズム」とみなし、
   * UI はトグルで切り替えられる1組として表示する（例: 必要人数を埋める = 早番から順に / まんべんなく）。
   */
  readonly group?: string;
  /** グループの表示名（同 group のステップで共通。UI は最初の1つを使う） */
  readonly groupLabel?: string;
  /** トグル内でこの戦略を表す短いラベル（例: "まんべんなく"） */
  readonly variantLabel?: string;
  /**
   * 休みを置くとき、`ctx.staffIds` の**前の人から先に**取らせるか。
   * 1日に休める人数には上限があるので、前に並んだ人ほど希望どおりの日に休みを取りやすい。
   * 上位層はこれを見て「並び順で誰を優先したか」を利用者に伝える（並び順が効かないステップで
   * 「優先しました」と言わないため）。省略時 false。
   */
  readonly grantsDayOffInStaffOrder?: boolean;
  /** 実行。純粋・不変で、新しい勤務表と結果を返す */
  run(schedule: MonthlyStaffSchedule, ctx: AutoShiftContext): AutoShiftStepResult;
}

// ===== ステップ実装で共有するヘルパ =====

/**
 * そのセルにその値を置いてよいか。**自動シフトが値を置くときは、必ずこれを通す。**
 *
 * 置いてよい ＝ 候補集合に載る値:
 *   - 出勤なら、その人がその日その帯に入れる（希望の×／○）
 *   - 置いても勤務表の制約に新しい違反が出ない（placementCheck.ts。可能勤務帯もここで守る）
 *
 * 「どの制約を守るか」をステップごとに書かない。書くと、書き忘れた制約（遅番明けなど）だけが
 * 自動シフトから漏れる。
 */
export const canPlace = (
  ctx: AutoShiftContext,
  schedule: MonthlyStaffSchedule,
  staffId: string,
  day: WorkingDay,
  cell: ShiftCell
): boolean => {
  if (cell.kind === "work" && ctx.isAvailable && !ctx.isAvailable(staffId, cell.shiftId, day)) {
    return false;
  }
  return !ctx.constraints || !introducesViolation(schedule, ctx.constraints, staffId, day, cell);
};

/** カテゴリに属する勤務帯IDの合計出勤人数 */
export const countWorkingByCategory = (
  schedule: MonthlyStaffSchedule,
  day: WorkingDay,
  shiftIds: readonly string[],
): number => {
  const idSet = new Set(shiftIds);
  let count = 0;
  for (const a of schedule.assignmentsOn(day)) {
    if (a.shiftId && idSet.has(a.shiftId)) count++;
  }
  return count;
};

/** その日・勤務帯名ごとの現在の出勤人数（名前粒度。Pass A の確定なども含む） */
export const countWorkingByName = (
  schedule: MonthlyStaffSchedule,
  day: WorkingDay,
  shiftNameById: Map<string, string>
): Map<string, number> => {
  const m = new Map<string, number>();
  for (const a of schedule.assignmentsOn(day)) {
    const id = a.shiftId;
    if (!id) continue;
    const name = shiftNameById.get(id) ?? id;
    m.set(name, (m.get(name) ?? 0) + 1);
  }
  return m;
};

// ===== ペアリング連結配置ヘルパ =====

/** ペアリング連結配置の結果。null = 月境界で単独配置OK。undefined = ペアが組めない。 */
export type PairPlacement = { staffId: string; day: WorkingDay; shiftId: string } | null;

/**
 * ペアリング対象の勤務帯を配置するとき、ペア先を検証する。
 * 配置は行わない（呼び出し側が本体とペアを順番に積む）。
 *
 * メインのシフトはまだ schedule に反映されていないので、ペア先の制約判定は
 * メインを仮配置した盤面で行う（連勤上限など、メインの配置が前提条件になる制約を見逃さない）。
 *
 * @returns null = 月境界で単独配置OK。undefined = ペアが組めない（スキップ）。
 *   { staffId, day, shiftId } = ペア先の配置情報。
 *   ペアリング対象外なら null。
 */
export const checkPairing = (
  ctx: AutoShiftContext,
  schedule: MonthlyStaffSchedule,
  staffId: string,
  day: WorkingDay,
  shiftId: string,
  days: readonly WorkingDay[],
): PairPlacement | undefined => {
  const rules = ctx.pairingRules;
  if (!rules || rules.length === 0) return null;

  const shiftName = ctx.shiftNameById.get(shiftId);
  if (!shiftName) return null;

  const dayIndex = days.indexOf(day);
  const isFirst = dayIndex === 0;
  const isLast = dayIndex === days.length - 1;

  // FROM側: 翌日にTO側
  for (const rule of rules) {
    const toName = rule.pairedTo(shiftName);
    if (toName) {
      if (isLast) return null;
      const nextDay = dayIndex + 1 < days.length ? days[dayIndex + 1] : undefined;
      if (!nextDay) return undefined;
      const toShiftId = ctx.shiftIdByName.get(toName);
      if (!toShiftId) return undefined;
      if (!schedule.isUndecided(staffId, nextDay)) return undefined;
      if (ctx.preferenceOf(staffId, nextDay).kind !== "neutral") return undefined;
      const tentative = schedule.assignShift(staffId, day, shiftId);
      if (!canPlace(ctx, tentative, staffId, nextDay, { kind: "work", shiftId: toShiftId }))
        return undefined;
      return { staffId, day: nextDay, shiftId: toShiftId };
    }
  }

  // TO側: 前日にFROM側
  for (const rule of rules) {
    const fromName = rule.pairedFrom(shiftName);
    if (fromName) {
      if (isFirst) return null;
      const prevDay = dayIndex > 0 ? days[dayIndex - 1] : undefined;
      if (!prevDay) return undefined;
      const fromShiftId = ctx.shiftIdByName.get(fromName);
      if (!fromShiftId) return undefined;
      if (!schedule.isUndecided(staffId, prevDay)) return undefined;
      if (ctx.preferenceOf(staffId, prevDay).kind !== "neutral") return undefined;
      const tentative = schedule.assignShift(staffId, day, shiftId);
      if (!canPlace(ctx, tentative, staffId, prevDay, { kind: "work", shiftId: fromShiftId }))
        return undefined;
      return { staffId, day: prevDay, shiftId: fromShiftId };
    }
  }

  return null; // ペアリング対象外
};
