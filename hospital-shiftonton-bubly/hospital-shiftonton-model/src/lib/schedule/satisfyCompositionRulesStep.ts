/**
 * satisfyCompositionRulesStep — 自動シフトのステップ「構成ルールを満たす」
 *
 * 宣言的ルール `ShiftCompositionRule`（「カテゴリ X にタグ A が最低 n1 人、タグ B が最低 n2 人…」）を
 * 各稼働日で満たしにいくコマンド。
 *
 * **ペアリング連結**: 準夜→深夜のような必須シーケンスは常にセットで配置する。
 *   - FROM側（準夜）を配置 → 翌日にTO側（深夜）もセットで配置
 *   - TO側（深夜）が不足 → 前日にFROM側（準夜）をセットで配置
 *   - 月初（前日が期の外）・月末（翌日が期の外）は例外として単独配置を許可
 *
 * 深夜明け制約や他の制約は canPlace が一括で見るので、このステップは制約を名指ししない。
 *
 * 休圧（restPressure）で候補をソートし、休みに余裕のある人から配置する。
 *
 * 純粋・不変。
 */
import type {
  AutoShiftStep,
  AutoShiftContext,
  AutoShiftStepResult,
} from "./autoShiftStep.js";
import { canPlace } from "./autoShiftStep.js";
import type { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";
import type { ShiftCompositionRule } from "./ShiftCompositionRule.js";
import type { DutyType } from "./DutyType.js";
import type { ShiftPairingRule } from "./ShiftPairingRule.js";
import type { WorkingDay } from "./WorkingDay.js";
import { restPressureOf, compareRestPressure } from "./restPressure.js";

export function makeSatisfyCompositionRulesStep(
  rules: ShiftCompositionRule[],
  dutyTypes: readonly DutyType[],
  pairingRules?: readonly ShiftPairingRule[],
): AutoShiftStep {
  const dutyTypeMap = new Map(dutyTypes.map((dt) => [dt.id, dt]));
  const localShiftIdByName = new Map<string, string>();
  for (const dt of dutyTypes) {
    if (!localShiftIdByName.has(dt.name)) localShiftIdByName.set(dt.name, dt.id);
  }
  const shiftNameById = new Map(dutyTypes.map((dt) => [dt.id, dt.name]));

  // ペアリングの逆引き: TO側の勤務帯名 → FROM側の勤務帯名
  const reversePairMap = new Map<string, string>();
  if (pairingRules) {
    for (const rule of pairingRules) {
      for (const pair of rule.pairs) {
        reversePairMap.set(pair.to, pair.from);
      }
    }
  }

  const resolveShiftId = (name: string, ctx: AutoShiftContext): string | undefined =>
    ctx.shiftIdByName.get(name) ?? localShiftIdByName.get(name);

  return {
    key: "satisfy-composition-rules",
    label: "構成ルールを満たす",
    description:
      "構成ルール（準夜帯に三交代1人・変則1人…など）を、各稼働日で最低人数になるよう満たします。準夜→深夜はセットで配置します。",

    run(schedule: MonthlyStaffSchedule, ctx: AutoShiftContext): AutoShiftStepResult {
      let result = schedule;
      let assigned = 0;
      const days = schedule.workingDays();
      const dayIndex = new Map(days.map((d, i) => [d.key, i]));

      const nextDayOf = (day: WorkingDay): WorkingDay | undefined => {
        const idx = dayIndex.get(day.key);
        return idx !== undefined ? days[idx + 1] : undefined;
      };
      const prevDayOf = (day: WorkingDay): WorkingDay | undefined => {
        const idx = dayIndex.get(day.key);
        return idx !== undefined && idx > 0 ? days[idx - 1] : undefined;
      };
      const isFirstDay = (day: WorkingDay): boolean => dayIndex.get(day.key) === 0;
      const isLastDay = (day: WorkingDay): boolean =>
        dayIndex.get(day.key) === days.length - 1;

      const isAvailableForPair = (
        staffId: string,
        day: WorkingDay,
      ): boolean =>
        result.isUndecided(staffId, day) &&
        ctx.preferenceOf(staffId, day).kind === "neutral";

      type PairInfo = { day: WorkingDay; shiftId: string } | null;

      /**
       * FROM側のペア先（翌日のTO側）を検証する。
       * @returns ペア配置先の情報。月末なら null（単独配置OK）。配置不可なら undefined。
       */
      const checkForwardPair = (
        staffId: string,
        day: WorkingDay,
        shiftId: string,
      ): PairInfo | undefined => {
        if (!pairingRules || pairingRules.length === 0) return undefined;
        const shiftName = shiftNameById.get(shiftId);
        if (!shiftName) return undefined;

        for (const rule of pairingRules) {
          const toName = rule.pairedTo(shiftName);
          if (!toName) continue;

          if (isLastDay(day)) return null;

          const nextDay = nextDayOf(day);
          if (!nextDay) return undefined;

          const toShiftId = resolveShiftId(toName, ctx);
          if (!toShiftId) return undefined;
          if (!isAvailableForPair(staffId, nextDay)) return undefined;
          const tentative = result.assignShift(staffId, day, shiftId);
          if (!canPlace(ctx, tentative, staffId, nextDay, { kind: "work", shiftId: toShiftId }))
            return undefined;

          return { day: nextDay, shiftId: toShiftId };
        }
        return undefined;
      };

      /**
       * TO側のペア先（前日のFROM側）を検証する。
       * @returns ペア配置先の情報。月初なら null（単独配置OK）。配置不可なら undefined。
       */
      const checkReversePair = (
        staffId: string,
        day: WorkingDay,
        shiftId: string,
      ): PairInfo | undefined => {
        if (!pairingRules || pairingRules.length === 0) return undefined;
        const shiftName = shiftNameById.get(shiftId);
        if (!shiftName) return undefined;
        const fromName = reversePairMap.get(shiftName);
        if (!fromName) return undefined;

        if (isFirstDay(day)) return null;

        const prevDay = prevDayOf(day);
        if (!prevDay) return undefined;

        const fromShiftId = resolveShiftId(fromName, ctx);
        if (!fromShiftId) return undefined;
        if (!isAvailableForPair(staffId, prevDay)) return undefined;
        const tentative = result.assignShift(staffId, day, shiftId);
        if (!canPlace(ctx, tentative, staffId, prevDay, { kind: "work", shiftId: fromShiftId }))
          return undefined;

        return { day: prevDay, shiftId: fromShiftId };
      };

      /** そのシフトがペアリングFROM側か */
      const isPairingFrom = (shiftId: string): boolean => {
        if (!pairingRules || pairingRules.length === 0) return false;
        const name = shiftNameById.get(shiftId);
        return name !== undefined && pairingRules.some((r) => r.pairedTo(name) !== undefined);
      };

      /** そのシフトがペアリングTO側か */
      const isPairingTo = (shiftId: string): boolean => {
        const name = shiftNameById.get(shiftId);
        return name !== undefined && reversePairMap.has(name);
      };

      const sortedPool = (day: WorkingDay): string[] => {
        const pool = ctx.staffIds.filter((s) => isAvailableForPair(s, day));
        return pool
          .map((s) => ({ s, rp: restPressureOf(result, ctx, s, day) }))
          .sort((a, b) => compareRestPressure(a.rp, b.rp))
          .map((x) => x.s);
      };

      for (const day of days) {
        for (const rule of rules) {
          const unsatisfied = rule.unsatisfiedOn(result, day, dutyTypeMap);
          if (unsatisfied.length === 0) continue;

          for (const req of unsatisfied) {
            let remaining = req.minCount - req.actual;
            if (remaining <= 0) continue;

            const shiftIdsForTag = dutyTypes
              .filter((dt) => dt.present && rule.matchesDutyType(dt, req.tag))
              .map((dt) => dt.id);
            if (shiftIdsForTag.length === 0) continue;

            // FROM側のシフトとTO側のシフトを分ける
            const fromShifts = shiftIdsForTag.filter((id) => isPairingFrom(id));
            const toShifts = shiftIdsForTag.filter((id) => isPairingTo(id));
            const normalShifts = shiftIdsForTag.filter(
              (id) => !isPairingFrom(id) && !isPairingTo(id),
            );
            // ペアリング対象のシフトを先に試す（FROM → TO → ペアリング無し）
            const orderedShifts = [...fromShifts, ...toShifts, ...normalShifts];

            const sorted = sortedPool(day);

            for (const staffId of sorted) {
              if (remaining <= 0) break;
              for (const shiftId of orderedShifts) {
                if (!canPlace(ctx, result, staffId, day, { kind: "work", shiftId }))
                  continue;

                if (isPairingFrom(shiftId)) {
                  const pair = checkForwardPair(staffId, day, shiftId);
                  if (pair === undefined) continue;
                  result = result.assignShift(staffId, day, shiftId);
                  assigned++;
                  remaining--;
                  if (pair) {
                    result = result.assignShift(staffId, pair.day, pair.shiftId);
                    assigned++;
                  }
                  break;
                }

                if (isPairingTo(shiftId)) {
                  const pair = checkReversePair(staffId, day, shiftId);
                  if (pair === undefined) continue;
                  result = result.assignShift(staffId, day, shiftId);
                  assigned++;
                  remaining--;
                  if (pair) {
                    result = result.assignShift(staffId, pair.day, pair.shiftId);
                    assigned++;
                  }
                  break;
                }

                // ペアリング無し: そのまま配置
                result = result.assignShift(staffId, day, shiftId);
                assigned++;
                remaining--;
                break;
              }
            }
          }
        }
      }

      return {
        schedule: result,
        assigned,
        message: `構成ルールから ${assigned}件を確定。`,
      };
    },
  };
}
