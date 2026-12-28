/**
 * makeResolveAmbiguousLeaderSlotsStep — makeSatisfyLeaderRulesStep が一意に決め切れず
 * 未定のまま残した責任者枠（AmbiguousLeaderSlot）を、phase 違いで確定させるステップ。
 *
 * makeSatisfyLeaderRulesStep は「他に選択肢がない」場合だけ確定するので、ここで受け取る
 * 枠は本当に複数の正解がありうる（or 取り合いになっている）もの。3案生成（世界線の
 * 兄弟ブランチ）で phase を変えて呼び分けることで、それぞれ違う人を選んだ案になる。
 *
 * 各 slot の候補は、その時点の勤務表に対して都度再フィルタする（キャッシュされた
 * candidates/fallbackCandidates をそのまま使わない）。同じ人を必要とする複数の slot が
 * 並んでいるとき、先に確定した slot でその人が使われれば、後続の slot の候補プールから
 * 自然に消えるようにするため。
 *
 * **候補は、その日を出勤にしても休みの形が崩れにくい人から選ぶ**（{@link restPressureOf}）。
 * 休みを置く段は確定した出勤の隙間にしか休みを入れられないので、ここで休みの形を知らずに
 * 出勤を固めると、連休型の人の連休の相方の日を潰したり、分散型の人に連休を作らせたりする。
 * 崩れ方が同じ候補の中では、これまで通り phase で順番をずらす（複数案の違いはここで出る）。
 */
import type {
  AutoShiftStep,
  AutoShiftContext,
  AutoShiftStepResult,
  AmbiguousLeaderSlot,
} from "./autoShiftStep.js";
import { canPlace } from "./autoShiftStep.js";
import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { compareRestPressure, restPressureOf } from "../constraint/restPressure.js";

export type ResolveAmbiguousLeaderSlotsOptions = {
  /** 候補の並び順をずらすオフセット（複数案の生成に使う。既定 0） */
  phase?: number;
};

export function makeResolveAmbiguousLeaderSlotsStep(
  slots: AmbiguousLeaderSlot[],
  opts: ResolveAmbiguousLeaderSlotsOptions = {}
): AutoShiftStep {
  const phase = opts.phase ?? 0;
  return {
    key: phase === 0 ? "resolve-ambiguous-leader-slots" : `resolve-ambiguous-leader-slots:p${phase}`,
    label: "残った責任者枠を決める",
    description:
      "責任者制約を満たすステップで一意に決め切れなかった枠を、phase違いで確定します（複数案の生成に使う）。",

    run(schedule: SchedulingTable, ctx: AutoShiftContext): AutoShiftStepResult {
      let result = schedule;
      let assigned = 0;

      const refilter = (ids: string[], slot: AmbiguousLeaderSlot): string[] =>
        ids.filter(
          (id) =>
            result.isUndecided(id, slot.day) &&
            ctx.preferenceOf(id, slot.day).kind !== "day-off" &&
            canPlace(ctx, result, id, slot.day, { kind: "work", shiftId: slot.shiftId })
        );

      slots.forEach((slot, slotIndex) => {
        let pool = refilter(slot.candidates, slot);
        if (pool.length === 0) pool = refilter(slot.fallbackCandidates, slot);
        if (pool.length === 0) return; // 候補が尽きている。従来通り妥協として残る

        const start = ((slotIndex + phase) % pool.length + pool.length) % pool.length;
        const rotated = [...pool.slice(start), ...pool.slice(0, start)];

        let need = slot.remainingNeed;
        while (need > 0) {
          // 他の slot 解決で既に埋まった／直前に置いた人のせいで置けなくなった（日単位の制約など）
          const open = refilter(rotated, slot);
          if (open.length === 0) break;
          // 休みの形が崩れにくい人から。同じなら phase でずらした順（sort は安定）
          const pressure = new Map(
            open.map((id) => [id, restPressureOf(result, ctx, id, slot.day)])
          );
          const [id] = [...open].sort((a, b) =>
            compareRestPressure(pressure.get(a)!, pressure.get(b)!)
          );
          result = result.assignShift(id, slot.day, slot.shiftId);
          ctx.onPlace?.(result);
          assigned++;
          need--;
        }
      });

      return {
        schedule: result,
        assigned,
        message: `残っていた責任者枠のうち ${assigned}件を確定しました。`,
      };
    },
  };
}
