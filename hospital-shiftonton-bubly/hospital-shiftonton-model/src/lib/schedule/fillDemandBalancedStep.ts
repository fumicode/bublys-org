/**
 * fillDemandBalancedStep — 自動シフトのステップ「必要人数を埋める（まんべんなく）」
 *
 * fillDemandStep（早番から順に詰める貪欲版）の代替戦略。前から詰めると人数不足のとき
 * 後ろの帯（遅番）が枯れてバランスが悪くなる。こちらは**全勤務帯の充足率が均等に
 * 近づくよう、最も足りていない帯へ1人ずつ配っていく**。
 *
 * 1人配るごとに「充足率（現在の人数 / 必要人数）が最も低い帯」を選び直す。これにより
 * 早番だけ満杯・遅番ゼロ、にならず不足が各帯へ散る。可能勤務帯の偏りも考慮し、配る人は
 * 「まだ足りない帯のうち入れる帯が少ない人（＝融通の利かない人）」を優先して充てることで、
 * 何でも入れる人を後の帯のために温存する。
 *
 * 実行の流れは早番から順に版と同じ3段:
 *   1. 需要を埋める（最も足りない帯へ1人ずつ＝まんべんなく）
 *   2. 空きを埋め切る（需要を満たしてもなお未定で残る人を、いま人数が一番少ない帯へ入れる）
 *      ＝完成した勤務表に「何も入っていないセル」を残さない（必要人数は超えうる）。
 *
 * 候補・制約・大原則は早番から順に版と同じ:
 *   - 候補は「希望なし(neutral) & 未定 & その帯に入れる & 勤務表の制約に新しい違反が出ない」スタッフ
 *   - 休み希望など希望のある人は触らない／人間入力済みのセルは触らない
 *   - 候補が足りなければ入れられるだけ入れる（需要は満たしきれないことがある）
 */
import type {
  AutoShiftStep,
  AutoShiftContext,
  AutoShiftStepResult,
} from "./autoShiftStep.js";
import { canPlace, countWorkingByName, countWorkingByCategory, checkPairing } from "./autoShiftStep.js";
import { MonthlyStaffSchedule } from "./MonthlyStaffSchedule.js";

export const fillDemandBalancedStep: AutoShiftStep = {
  key: "fill-demand-balanced",
  label: "必要人数を埋める（まんべんなく）",
  group: "fill-demand",
  groupLabel: "必要人数を埋める",
  variantLabel: "まんべんなく",
  description:
    "必要人数に足りない勤務帯へ、全帯の充足率が均等になるよう最も足りない帯から1人ずつ配ります。需要を満たしたあとに残る空きセルも、いま人数が一番少ない帯へ入れて埋め切ります（未定を残さない）。早番だけ満杯で遅番ゼロ、になりにくい。休み希望の人は入れず、人間入力済みのセルも触りません。",

  run(schedule: MonthlyStaffSchedule, ctx: AutoShiftContext): AutoShiftStepResult {
    let result = schedule;
    let assigned = 0;
    const days = schedule.workingDays();

    for (const day of days) {
      // その日の候補プール（希望なし & 未定）。割り当てるたびに減らす
      const pool = ctx.staffIds.filter(
        (s) => result.isUndecided(s, day) && ctx.preferenceOf(s, day).kind === "neutral"
      );
      if (pool.length === 0) continue;

      // その人がその帯に「いま」入れるか（入れる帯か & 勤務表の制約に新しい違反が出ないか）
      const canTake = (staffId: string, shiftId: string): boolean =>
        canPlace(ctx, result, staffId, day, { kind: "work", shiftId });

      // ペアリングに失敗した (staffId, shiftId) を記録し、同じ組を再試行しない
      const pairingBlocked = new Set<string>();
      const blockKey = (staffId: string, shiftId: string) => `${staffId}\0${shiftId}`;
      const canTakeWithPairing = (staffId: string, shiftId: string): boolean =>
        !pairingBlocked.has(blockKey(staffId, shiftId)) && canTake(staffId, shiftId);

      // 1人ずつ、最も充足率の低い帯へ配る
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const counts = countWorkingByName(result, day, ctx.shiftNameById);

        // まだ不足していて、入れられる候補がいる帯を集める
        const needyShifts: { name: string; shiftId: string; ratio: number; remaining: number }[] = [];
        for (const [name, shiftId] of ctx.shiftIdByName) {
          const required = result.requiredFor(day, name);
          if (required <= 0) continue;
          const current = counts.get(name) ?? 0;
          const remaining = required - current;
          if (remaining <= 0) continue;
          if (!pool.some((s) => canTakeWithPairing(s, shiftId))) continue;
          needyShifts.push({ name, shiftId, ratio: current / required, remaining });
        }
        if (needyShifts.length === 0) break;

        // 充足率が最も低い帯を選ぶ（同率なら不足人数が多い方 → 並び順）
        // カテゴリ単位の需要（深夜計・準夜計・日勤計）も候補に加える
        if (ctx.categoryDemand) {
          for (const cat of ctx.categoryDemand) {
            const current = countWorkingByCategory(result, day, cat.shiftIds);
            const required = result.requiredFor(day, cat.category);
            if (required <= 0) continue;
            const remaining = required - current;
            if (remaining <= 0) continue;
            const repShiftId = cat.shiftIds.find((id) => pool.some((s) => canTakeWithPairing(s, id)));
            if (!repShiftId) continue;
            if (!needyShifts.some((ns) => ns.name === cat.category)) {
              needyShifts.push({
                name: cat.category,
                shiftId: repShiftId,
                ratio: current / required,
                remaining,
              });
            }
          }
        }

        needyShifts.sort((a, b) => b.remaining - a.remaining);
        const target = needyShifts.reduce((best, s) => (s.ratio < best.ratio ? s : best));

        // その帯に入れる候補のうち、「まだ足りない帯」で入れる帯数が最も少ない人を充てる
        // （融通の利かない人を先に使い、何でも入れる人を他の帯のために温存する）
        const flexibilityOf = (staffId: string): number =>
          needyShifts.filter((s) => canTakeWithPairing(staffId, s.shiftId)).length;
        const candidates = pool.filter((s) => canTakeWithPairing(s, target.shiftId));
        const pick = candidates.reduce((best, s) =>
          flexibilityOf(s) < flexibilityOf(best) ? s : best
        );

        // ペアリング連結: 準夜→深夜のセット配置。ペアが組めなければ記録してやり直す
        const pair = checkPairing(ctx, result, pick, day, target.shiftId, days);
        if (pair === undefined) {
          pairingBlocked.add(blockKey(pick, target.shiftId));
          continue;
        }

        result = result.assignShift(pick, day, target.shiftId);
        assigned++;
        if (pair) {
          result = result.assignShift(pair.staffId, pair.day, pair.shiftId);
          assigned++;
        }
        pool.splice(pool.indexOf(pick), 1);
      }
    }

    // 需要を満たしてもなお未定のまま残るセル（＝その日の必要人数を超えるぶんの人）を埋める。
    // まんべんなく版なので、その人が入れる帯のうち「いま人数が一番少ない帯」へ入れる。
    let extra = 0;
    for (const day of days) {
      for (const s of ctx.staffIds) {
        if (!result.isUndecided(s, day)) continue;
        if (ctx.preferenceOf(s, day).kind !== "neutral") continue;

        const counts = countWorkingByName(result, day, ctx.shiftNameById);
        let best: { shiftId: string; n: number } | null = null;
        for (const [name, shiftId] of ctx.shiftIdByName) {
          if (!canPlace(ctx, result, s, day, { kind: "work", shiftId })) continue;
          // ペアリング対象はペアが組めるときだけ候補にする
          const pair = checkPairing(ctx, result, s, day, shiftId, days);
          if (pair === undefined) continue;
          const n = counts.get(name) ?? 0;
          if (!best || n < best.n) best = { shiftId, n };
        }
        if (!best) continue;

        const pair = checkPairing(ctx, result, s, day, best.shiftId, days);
        if (pair === undefined) continue;
        result = result.assignShift(s, day, best.shiftId);
        extra++;
        if (pair) {
          result = result.assignShift(pair.staffId, pair.day, pair.shiftId);
          extra++;
        }
      }
    }

    const parts: string[] = [];
    parts.push(`需要から ${assigned}件を確定`);
    if (extra > 0) parts.push(`残りの空きを ${extra}件 埋めました（まんべんなく）`);

    return {
      schedule: result,
      assigned: assigned + extra,
      message: `${parts.join("し、")}。`,
    };
  },
};
