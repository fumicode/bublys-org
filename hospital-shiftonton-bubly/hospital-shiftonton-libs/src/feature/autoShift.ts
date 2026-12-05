/**
 * 自動シフト（段階的ステップ）の feature 層アダプタ。
 *
 * ドメインの各ステップ（model 層の AutoShiftStep）は希望の「オプションキー」の意味を知らない。
 * ここで shiftWishOptions の規約に従って希望をデコードし、AutoShiftContext を組んでステップへ渡す。
 * 希望キーの解釈はこの層が持つ。可能勤務帯はここでは見ない——制約リスト（constraints）に
 * 入っているので、置くたびの判定（canPlace）が他の制約と一緒に守る（#216）。
 *
 * UI へはステップ一覧（AUTO_SHIFT_STEPS）をそのまま見せ、選ばれたステップを runAutoShiftStep で
 * 実行する。新しいコマンドが増えても UI は変更不要（リスト駆動）。
 */
import {
  ConstraintSet,
  MonthlyStaffSchedule,
  StaffMonthlyShiftWish,
  WorkingStaffGroup,
  WorkShift,
  Staff,
  DEFAULT_MIN_MONTHLY_DAY_OFF,
  DEFAULT_MAX_DAY_OFF_PER_DAY,
  DEFAULT_MAX_CONSECUTIVE_WORKDAYS,
  AUTO_SHIFT_STEPS,
  type AutoShiftStep,
  type AutoShiftContext,
  type AutoShiftStepResult,
  type DecodedWish,
  type ScheduleConstraint,
  type WorkingDay,
  type DutyType,
  type ShiftPairingRule,
  buildNightWorkMinutesById,
  HOSPITAL_TALLY,
} from "@bublys-org/hospital-shiftonton-model";
import {
  DAY_OFF_WISH,
  isDayOffWish,
  dayOffWishReason,
  isWorkWish,
  workWishKey,
  workWishName,
} from "../ui/shiftWishOptions.js";

export { AUTO_SHIFT_STEPS };
export type { AutoShiftStep, AutoShiftStepResult };

/**
 * その日のその人の希望を、自動シフトが扱える形にデコードする。
 *
 * 入力仕様は「休」か「勤務帯ごとの×／○」のどちらか一方なので、×・○は**その日に入れる帯を
 * 絞り込むもの**として読む:
 *   - 休みたい                     → day-off
 *   - 絞った候補が1帯だけ           → work（その帯に決まる）
 *   - 絞った候補が2帯以上           → neutral（需要充足ステップが残りから選ぶ）
 *   - × で全帯が消えた             → day-off（入れる帯が無い＝休みたい。入力表と同じ扱い）
 *   - 希望なし                     → neutral
 *
 * 候補の絞り方は「○が付いていれば○の帯だけ、無ければ×を除いた残り」。つまり「早番○」と
 * 「中番×・遅番×」は同じ結論になる。ただし○の帯がこの勤務表に無い場合は休みたいという
 * 意味ではないので ambiguous（人間へ）。
 */
/** その日のその人の希望をデコードする（シフト提案ポリシー等からも利用） */
export const decodeWishForStaff = (
  wish: StaffMonthlyShiftWish | undefined,
  day: WorkingDay,
  shiftIdByName: Map<string, string>
): DecodedWish => {
  if (!wish) return { kind: "neutral" };
  const wishes = wish.wishesOn(day);
  const keys = Object.keys(wishes);
  if (keys.length === 0) return { kind: "neutral" };

  if (wishes[DAY_OFF_WISH] === "want") return { kind: "day-off" };

  // 種別つき休み希望（"day-off:年" など）
  const dayOffWishKey = keys.find((k) => isDayOffWish(k) && k !== DAY_OFF_WISH && wishes[k] === "want");
  if (dayOffWishKey) {
    const reason = dayOffWishReason(dayOffWishKey);
    return { kind: "day-off", reason };
  }

  const wantShiftNames = keys
    .filter((k) => isWorkWish(k) && wishes[k] === "want")
    .map(workWishName);
  const avoidShiftNames = keys
    .filter((k) => isWorkWish(k) && wishes[k] === "avoid")
    .map(workWishName);

  // ○が付いていればそれだけが候補、無ければ × を除いた残りが候補。
  const wantedOnly = wantShiftNames.length > 0;
  const allowedNames = (
    wantedOnly ? wantShiftNames : [...shiftIdByName.keys()]
  ).filter((name) => !avoidShiftNames.includes(name));

  // ×で全帯が消えたのなら「入れる帯が無い＝休みたい」（入力表が自動でそう畳むのと同じ）。
  // ○の帯がこの勤務表に無いだけのときは休みたいという意味ではないので人間へ。
  if (allowedNames.length === 0) {
    return wantedOnly ? { kind: "ambiguous" } : { kind: "day-off" };
  }
  if (allowedNames.length === 1) {
    const shiftId = shiftIdByName.get(allowedNames[0]);
    return shiftId ? { kind: "work", shiftId } : { kind: "ambiguous" };
  }
  // 候補は絞れたが1つには決まらない。どの帯にするかは需要充足ステップに委ねる
  // （×の帯を選ばせないのは AutoShiftContext.isAvailable が担う）。
  return { kind: "neutral" };
};

/**
 * その日その人が、その勤務帯に入れるか（希望の×／○を見る）。
 * 候補の絞り方は decodeWishForStaff と同じ：○があれば○の帯だけ、無ければ×を除いた残り。
 * ただし○の帯がこの勤務表に無いときは絞り込まない（絞ると埋められるセルが無くなるため）。
 * これがそのまま AutoShiftContext.isAvailable になる（可能勤務帯は制約リストの側で守る）。
 */
const isWishedShift = (
  wish: StaffMonthlyShiftWish | undefined,
  day: WorkingDay,
  shiftName: string | undefined,
  shiftIdByName: Map<string, string>
): boolean => {
  if (!wish || !shiftName) return true;
  const wishes = wish.wishesOn(day);
  const wantedNames = Object.keys(wishes)
    .filter((k) => isWorkWish(k) && wishes[k] === "want")
    .map(workWishName)
    .filter((name) => shiftIdByName.has(name));
  if (wantedNames.length > 0) return wantedNames.includes(shiftName);
  return wishes[workWishKey(shiftName)] !== "avoid";
};

export type AutoShiftParams = {
  schedule: MonthlyStaffSchedule;
  staffList: Staff[];
  workShifts: WorkShift[];
  /** staffId → その月のシフト希望 */
  wishByStaff: Map<string, StaffMonthlyShiftWish>;
  /**
   * 勤務メンバー。人ごとの休みの形の上書きを引くのに使う。
   * 可能勤務帯は制約リスト（constraints）が見るので、ここでは見ない。
   */
  staffGroup?: WorkingStaffGroup;
  /**
   * 勤務表の制約リスト（違反表示・候補集合と同じもの。scheduleConstraintsOf で組む）。
   * 自動シフトは置くたびに、これに新しい違反が出ないかを見る（連勤・遅番明け・希望・可能勤務帯…）。
   */
  constraints?: ScheduleConstraint[];
  /**
   * 月の最低休日数。渡すと「必要人数を埋める」は先にこの日数の休みを確保してから埋める
   * （先に需要で埋め切ると空きセルが無くなって月◯日休めなくなるため）。
   */
  minDayOff?: number;
  /** 1日に休んでよい人数の上限（休みを入れるときに超えない） */
  maxDayOffPerDay?: number;
  /** 全体の連勤上限。連休型の人の出勤の塊をこの長さ（目標があれば小さい方）で区切る */
  maxConsecutiveWorkdays?: number;
  /** 勤務区分（病院版）。カテゴリ単位の需要充足に使う。省略時はカテゴリ充足を行わない */
  dutyTypes?: readonly DutyType[];
  /** ペアリングルール（準夜→深夜など）。設定すると必要人数を埋めるステップもセットで連結配置する */
  pairingRules?: readonly ShiftPairingRule[];
};

/** 自動シフトが目指す休みの置き方（制約セットから取り出したもの） */
export type AutoShiftLimits = Required<
  Pick<AutoShiftParams, "minDayOff" | "maxDayOffPerDay" | "maxConsecutiveWorkdays">
>;

/**
 * 制約セットから、自動シフトが「何日休みを置くか・1日何人まで休ませるか」を取り出す。
 *
 * これは守る制約ではなく**置く目標**（休みの段が何日ぶん置きにいくか）。守る制約
 * （連勤・遅番明け…）は制約リスト（constraints）で渡し、ここには含めない。
 *
 * **自動シフトを呼ぶところは、必ずこれを `...limits` で渡す。** 呼び出しごとに手で書くと、
 * 書き忘れた呼び出しだけが黙って既定値で走る（#158）。
 * 制約セットがまだ読めていないときは、制約セットの既定値と同じ値を返す
 * （制約バーが既定値の空セットを描くのと揃える）。
 */
export const autoShiftLimitsOf = (
  constraints: ConstraintSet | undefined
): AutoShiftLimits => ({
  minDayOff: constraints?.minMonthlyDayOff ?? DEFAULT_MIN_MONTHLY_DAY_OFF,
  maxDayOffPerDay: constraints?.maxDayOffPerDay ?? DEFAULT_MAX_DAY_OFF_PER_DAY,
  maxConsecutiveWorkdays:
    constraints?.maxConsecutiveWorkdays ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS,
});

/** params から各ステップ共通の文脈を組む（希望のデコード・希望の×／○の述語化） */
/** DutyType の tallyContributions からカテゴリ → 勤務帯ID の対応を組み立てる */
function buildCategoryDemand(
  dutyTypes: readonly DutyType[],
  workShifts: WorkShift[],
): AutoShiftContext["categoryDemand"] {
  const catMap = new Map<string, string[]>();
  const shiftIdSet = new Set(workShifts.map((w) => w.id));
  for (const dt of dutyTypes) {
    if (!dt.present) continue;
    if (!shiftIdSet.has(dt.id)) continue;
    for (const c of dt.tallyContributions) {
      let ids = catMap.get(c.category);
      if (!ids) {
        ids = [];
        catMap.set(c.category, ids);
      }
      ids.push(dt.id);
    }
  }
  return [...catMap.entries()].map(([category, shiftIds]) => ({ category, shiftIds }));
}

const buildContext = (params: AutoShiftParams): AutoShiftContext => {
  const {
    staffList,
    workShifts,
    wishByStaff,
    constraints,
    minDayOff,
    maxDayOffPerDay,
    maxConsecutiveWorkdays,
    dutyTypes,
  } = params;

  const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
  // 勤務帯名 → 実体ID。同名が複数あれば最初の1つ（需要は名前粒度なので代表IDで埋める）
  const shiftIdByName = new Map<string, string>();
  for (const w of workShifts) {
    if (!shiftIdByName.has(w.name)) shiftIdByName.set(w.name, w.id);
  }

  return {
    staffIds: staffList.map((s) => s.id),
    shiftIdByName,
    shiftNameById,
    preferenceOf: (staffId, day) =>
      decodeWishForStaff(wishByStaff.get(staffId), day, shiftIdByName),
    // 「入れるか」はその日の希望×／○（日ごと）で決まる。可能勤務帯（人ごと・月通し）は
    // 制約リストに入っているので、ここで名指ししない（名指しすると判断が2箇所になる）。
    isAvailable: (staffId, shiftId, day) =>
      isWishedShift(
        wishByStaff.get(staffId),
        day,
        shiftNameById.get(shiftId),
        shiftIdByName
      ),
    constraints,
    minDayOff,
    maxDayOffPerDay,
    maxConsecutiveWorkdays,
    categoryDemand: dutyTypes ? buildCategoryDemand(dutyTypes, workShifts) : undefined,
    pairingRules: params.pairingRules,
    nightWorkMinutesById: dutyTypes
      ? buildNightWorkMinutesById(dutyTypes, [HOSPITAL_TALLY.P_NIGHT, HOSPITAL_TALLY.D_NIGHT])
      : undefined,
  };
};

/** 指定の自動シフトステップを1つ実行し、新しい勤務表と結果を返す */
export const runAutoShiftStep = (
  step: AutoShiftStep,
  params: AutoShiftParams
): AutoShiftStepResult => step.run(params.schedule, buildContext(params));
