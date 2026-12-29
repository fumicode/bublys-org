import { SchedulingTable } from "../schedule/SchedulingTable.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { createDefaultAttendanceKindSet } from "../../attendance/AttendanceKindSet.js";
import { makeMinDayOffStep } from './minDayOffStep.js';
import type { AutoShiftContext, DecodedWish } from './autoShiftStep.js';

import { PrecedingPeriodTail } from "../schedule/PrecedingPeriodTail.js";
import { MaxConsecutiveWorkdaysConstraint } from "../constraint/MaxConsecutiveWorkdaysConstraint.js";
import { DayOffStyle } from "../../staff/DayOffStyle.js";
import { CalendarMonthPeriod } from "../../period/SchedulePeriod.js";
describe('makeMinDayOffStep（月◯日休む）', () => {
  const workShifts = createDefaultAttendanceKindSet("test").workKinds();
  const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
  const shiftIdByName = new Map(workShifts.map((w) => [w.name, w.id]));
  const day = (d: number) => WorkingDay.of(2026, 6, d);

  const emptySchedule = () =>
    SchedulingTable.create({
      id: 'sched-1',
      storeId: 'store-1',
      period: CalendarMonthPeriod.of(2026, 6),
    });

  const ctxOf = (
    staffIds: string[],
    prefs: Record<string, DecodedWish> = {},
    extra?: Partial<AutoShiftContext>
  ): AutoShiftContext => ({
    schedule: extra?.schedule ?? emptySchedule(),
    constraints: [],
    workShifts,
    staffIds,
    shiftIdByName,
    shiftNameById,
    preferenceOf: (staffId, d) => prefs[`${staffId}|${d.key}`] ?? { kind: 'neutral' },
    ...extra,
  });

  const step = makeMinDayOffStep(8);

  test('休みが足りない分だけ入れて、月8日休めるようにする', () => {
    const result = step.run(emptySchedule(), ctxOf(['A']));

    expect(result.assigned).toBe(8);
    expect(result.schedule.countDayOffForStaff('A')).toBe(8);
  });

  test('既に休みがある分は数に入れ、不足分だけ足す', () => {
    let schedule = emptySchedule();
    // 既に3日休み（人間入力）
    for (const d of [1, 2, 3]) schedule = schedule.assignDayOff('A', day(d));
    const result = step.run(schedule, ctxOf(['A']));

    // 8 - 3 = 5 件追加
    expect(result.assigned).toBe(5);
    expect(result.schedule.countDayOffForStaff('A')).toBe(8);
  });

  test('既に8日以上休んでいる人は触らない', () => {
    let schedule = emptySchedule();
    for (let d = 1; d <= 8; d++) schedule = schedule.assignDayOff('A', day(d));
    const result = step.run(schedule, ctxOf(['A']));

    expect(result.assigned).toBe(0);
  });

  test('人間入力済みの出勤セルは休みで上書きしない（未定だけ触る）', () => {
    let schedule = emptySchedule();
    // 全日 早番で確定済み → 未定セルが無い
    for (let d = 1; d <= 30; d++) schedule = schedule.assignShift('A', day(d), 'early');
    const result = step.run(schedule, ctxOf(['A']));

    expect(result.assigned).toBe(0);
    expect(result.schedule.countDayOffForStaff('A')).toBe(0);
  });

  test('出勤希望（work）の日は休みにしない', () => {
    // 6月は30日。A は全日「早番がいい」希望 → どこにも休みを入れられない
    const prefs: Record<string, DecodedWish> = {};
    for (let d = 1; d <= 30; d++) prefs[`A|${day(d).key}`] = { kind: 'work', shiftId: 'early' };
    const result = step.run(emptySchedule(), ctxOf(['A'], prefs));

    expect(result.assigned).toBe(0);
  });

  test('maxPerDay: 1日の休み人数が上限を超えない', () => {
    // 3人×各8日休み。1日上限1人 → どの日も休みは1人以下
    const capped = makeMinDayOffStep(8, { maxPerDay: 1 });
    const result = capped.run(emptySchedule(), ctxOf(['A', 'B', 'C']));

    for (const day of result.schedule.workingDays()) {
      expect(result.schedule.countDayOffOn(day)).toBeLessThanOrEqual(1);
    }
  });

  test('phase を変えると別の休み配分（案）になる', () => {
    const p0 = makeMinDayOffStep(8, { phase: 0 }).run(emptySchedule(), ctxOf(['A']));
    const p1 = makeMinDayOffStep(8, { phase: 1 }).run(emptySchedule(), ctxOf(['A']));

    const offDays = (s: ReturnType<typeof emptySchedule>) =>
      s.workingDays().filter((d) => s.isDayOff('A', d)).map((d) => d.key).join(",");
    // どちらも8日休みだが、入る日が違う
    expect(p0.schedule.countDayOffForStaff('A')).toBe(8);
    expect(p1.schedule.countDayOffForStaff('A')).toBe(8);
    expect(offDays(p0.schedule)).not.toBe(offDays(p1.schedule));
  });

  // 「休みでない日」（＝出勤 or 未定）が連続する最長区間の長さ。
  // 未定を出勤で埋めた将来でも連勤が上限を超えないよう、この長さが maxConsecutive 以下であるべき。
  const longestNonOffRun = (
    s: ReturnType<typeof emptySchedule>,
    staffId: string
  ): number => {
    let max = 0;
    let run = 0;
    for (const d of s.workingDays()) {
      if (s.isDayOff(staffId, d)) {
        run = 0;
      } else {
        run += 1;
        if (run > max) max = run;
      }
    }
    return max;
  };

  test('休みを暦全体に散らし、休みでない日が連勤上限(5)より長く続かない', () => {
    // 30日の月に8日休み。空きを全部出勤で埋めても連勤6以上にならない配置になっているべき。
    const result = step.run(emptySchedule(), ctxOf(['A']));

    expect(result.schedule.countDayOffForStaff('A')).toBe(8);
    // 8日休みなら休みでない日の最長連続は 5 以下（＝将来 連勤6 が生まれない）
    expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
  });

  test('スタッフの並び順が後ろの人でも連勤上限(5)を超えない（月末に連勤を残さない）', () => {
    // 旧実装は splitDay のズラしが区間の端に飛んで偏り、並び順 i が大きい人（例: 6人目）で
    // 月末に6連勤が残っていた（山本・小林さんの症状）。全員について最長連続が5以下であるべき。
    const ids = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const result = step.run(emptySchedule(), ctxOf(ids));

    for (const id of ids) {
      expect(result.schedule.countDayOffForStaff(id)).toBe(8);
      expect(longestNonOffRun(result.schedule, id)).toBeLessThanOrEqual(5);
    }
  });

  test('確定出勤が飛び飛びにあっても、暦全体で連勤上限(5)を超えさせない', () => {
    // 偶数日を早番で確定（＝飛び飛びの出勤）。奇数日は未定で休みを入れられる。
    // 旧実装は「未定セルの添字空間」で均していたため、暦上の連勤（出勤＋未定の連続）を
    // 意識できなかった。新実装は暦の最長連続区間から割るので、奇数日に休みが散って連勤が割れる。
    let schedule = emptySchedule();
    for (let d = 2; d <= 30; d += 2) schedule = schedule.assignShift('A', day(d), 'early');
    const result = step.run(schedule, ctxOf(['A']));

    expect(result.schedule.countDayOffForStaff('A')).toBe(8);
    expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
  });

  describe('前月とつないだとき（月跨ぎ）', () => {
    /** 前月（5月）末に5連勤して終わった確定版 */
    const tail = () => {
      let may = SchedulingTable.create({ id: 'may', storeId: 'store-1', period: CalendarMonthPeriod.of(2026, 5) });
      for (let d = 27; d <= 31; d++) may = may.assignShift('A', WorkingDay.of(2026, 5, d), 'early');
      may = may.assignDayOff('A', WorkingDay.of(2026, 5, 26));
      return PrecedingPeriodTail.capture({
        source: { scheduleId: 'may', worldLineNodeId: 'n' },
        stars: [],
        schedule: may,
        shiftNameOf: () => '早番',
        length: 7,
      });
    };

    test('前月末からの連勤を足して区間を割るので、月初に休みが入る', () => {
      const ctx = { ...ctxOf(['A']), constraints: [new MaxConsecutiveWorkdaysConstraint(5)] };
      const result = step.run(emptySchedule().withPrecedingTail(tail()), ctx);

      expect(result.schedule.countDayOffForStaff('A')).toBe(8);
      // 前月末の5連勤に続けて働くと6連勤になる。休みは月初の早いうちに入る
      const firstOff = result.schedule.workingDays().findIndex((d) => result.schedule.isDayOff('A', d));
      expect(firstOff).toBeLessThanOrEqual(1);
    });
  });

  describe('休みの形（連休型）', () => {
    /** 休みが2日続いている組の数 */
    const pairCount = (s: ReturnType<typeof emptySchedule>, staffId: string): number => {
      const days = s.workingDays();
      let n = 0;
      for (let k = 0; k + 1 < days.length; k++) {
        if (s.isDayOff(staffId, days[k]) && s.isDayOff(staffId, days[k + 1])) n++;
      }
      return n;
    };
    /** 休みが3日以上続いているところがあるか */
    const hasTripleOff = (s: ReturnType<typeof emptySchedule>, staffId: string): boolean => {
      const days = s.workingDays();
      return days.some(
        (_, k) =>
          k + 2 < days.length &&
          [0, 1, 2].every((o) => s.isDayOff(staffId, days[k + o]))
      );
    };
    const clusteredCtx = () => ({
      ...ctxOf(['A']),
      maxConsecutiveWorkdays: 5,
      dayOffStyleOf: () => DayOffStyle.clustered(),
    });

    test('連休型：連勤上限で区切りながら、休みの隣に置いて連休にする', () => {
      const result = step.run(emptySchedule(), clusteredCtx());

      expect(result.schedule.countDayOffForStaff('A')).toBe(8);
      expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
      expect(pairCount(result.schedule, 'A')).toBeGreaterThanOrEqual(1);
      expect(hasTripleOff(result.schedule, 'A')).toBe(false);
    });

    test('連勤上限が4なら、4日以内で区切る', () => {
      const ctx = { ...clusteredCtx(), maxConsecutiveWorkdays: 4 };
      const result = step.run(emptySchedule(), ctx);

      expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(4);
    });

    test('分散型は、希望の休みがあっても休みの隣に置かない（連休を作らない）', () => {
      let schedule = emptySchedule();
      for (const d of [4, 12, 20, 27]) schedule = schedule.assignDayOff('A', day(d));
      const result = step.run(schedule, {
        ...ctxOf(['A']),
        maxConsecutiveWorkdays: 5,
        dayOffStyleOf: () => DayOffStyle.spread(),
      });

      expect(result.schedule.countDayOffForStaff('A')).toBe(8);
      expect(pairCount(result.schedule, 'A')).toBe(0);
      expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
    });

    test('分散型は、希望休みを固定点として全休みの間隔が均等になるよう散らす', () => {
      // 希望休みが5日と25日にある。残り6日を配置すると、全8日の休みが均等に散る。
      // 5日と25日の間（6〜24日: 19日間）が最長区間なので、まずそこの中央（15日あたり）に置く
      let schedule = emptySchedule();
      const prefs: Record<string, DecodedWish> = {};
      for (const d of [5, 25]) {
        schedule = schedule.assignDayOff('A', day(d));
        prefs[`A|${day(d).key}`] = { kind: 'day-off' };
      }
      const result = step.run(schedule, {
        ...ctxOf(['A'], prefs),
        maxConsecutiveWorkdays: 5,
        dayOffStyleOf: () => DayOffStyle.spread(),
      });

      expect(result.schedule.countDayOffForStaff('A')).toBe(8);
      expect(pairCount(result.schedule, 'A')).toBe(0);
      expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
    });

    test('連休型は、希望休みの隣を最優先でペアリングする', () => {
      // 希望休みが10日と20日にある。連休型なら、まず9日か11日、19日か21日を相方にする
      let schedule = emptySchedule();
      const prefs: Record<string, DecodedWish> = {};
      for (const d of [10, 20]) {
        schedule = schedule.assignDayOff('A', day(d));
        prefs[`A|${day(d).key}`] = { kind: 'day-off' };
      }
      const result = step.run(schedule, {
        ...ctxOf(['A'], prefs),
        maxConsecutiveWorkdays: 5,
        dayOffStyleOf: () => DayOffStyle.clustered(),
      });

      expect(result.schedule.countDayOffForStaff('A')).toBe(8);
      // 希望休みの隣が連休になっている
      const day10paired =
        result.schedule.isDayOff('A', day(9)) || result.schedule.isDayOff('A', day(11));
      const day20paired =
        result.schedule.isDayOff('A', day(19)) || result.schedule.isDayOff('A', day(21));
      expect(day10paired).toBe(true);
      expect(day20paired).toBe(true);
      expect(hasTripleOff(result.schedule, 'A')).toBe(false);
    });

    test('分散型でも、連勤上限を超える区間は休みの隣でも割る（上限が先）', () => {
      // 1〜5日は出勤、6日だけ未定、7日は休み → 1〜6日の6連勤を割れるのは休みの隣の6日だけ
      let schedule = emptySchedule().assignDayOff('A', day(7));
      for (let d = 1; d <= 5; d++) schedule = schedule.assignShift('A', day(d), 'early');
      for (let d = 8; d <= 30; d++) schedule = schedule.assignDayOff('A', day(d));
      const result = makeMinDayOffStep(schedule.countDayOffForStaff('A') + 1).run(schedule, {
        ...ctxOf(['A']),
        maxConsecutiveWorkdays: 5,
        dayOffStyleOf: () => DayOffStyle.spread(),
      });

      expect(result.schedule.isDayOff('A', day(6))).toBe(true);
    });

    test('分散型は、連勤上限を超える区間を、両側が上限以内に収まる日で割る', () => {
      // 1〜6日が休み、7〜14日が8連勤（9〜11日は出勤確定、ほかは未定）、15日以降は休み。
      // 置ける休みは1日。真ん中に近い8日で割ると9〜14日の6連勤が残るので、12日で割る
      let schedule = emptySchedule();
      for (let d = 1; d <= 6; d++) schedule = schedule.assignDayOff('A', day(d));
      for (const d of [9, 10, 11]) schedule = schedule.assignShift('A', day(d), 'early');
      for (let d = 15; d <= 30; d++) schedule = schedule.assignDayOff('A', day(d));
      for (const phase of [0, 1, 2]) {
        const result = makeMinDayOffStep(schedule.countDayOffForStaff('A') + 1, { phase }).run(
          schedule,
          { ...ctxOf(['A']), maxConsecutiveWorkdays: 5, dayOffStyleOf: () => DayOffStyle.spread() }
        );
        expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
      }
    });

    test('分散型は連休を狙わない（これまでと同じ置き方）', () => {
      const spread = step.run(emptySchedule(), {
        ...ctxOf(['A']),
        maxConsecutiveWorkdays: 5,
        dayOffStyleOf: () => DayOffStyle.spread(),
      });
      // 休みの形を渡さなければ分散型と同じ
      const plain = step.run(emptySchedule(), { ...ctxOf(['A']), maxConsecutiveWorkdays: 5 });

      expect(pairCount(spread.schedule, 'A')).toBe(0);
      expect(spread.schedule.toPlain()).toEqual(plain.schedule.toPlain());
    });

    test('長すぎる区間は、希望の休みの隣に置いて縮める（区切りと連休を兼ねる）', () => {
      // 希望の休み 4・12・20・27日。5〜11日の7連勤は、11日に置けば12日と連休になり5連以内に収まる
      let schedule = emptySchedule();
      for (const d of [4, 12, 20, 27]) schedule = schedule.assignDayOff('A', day(d));
      const result = step.run(schedule, clusteredCtx());

      expect(result.schedule.isDayOff('A', day(11))).toBe(true);
      expect(result.schedule.isDayOff('A', day(10))).toBe(false);
      expect(pairCount(result.schedule, 'A')).toBe(3);
      expect(hasTripleOff(result.schedule, 'A')).toBe(false);
    });

    test('連休にしても、残りの休みで長すぎる区間を区切りきれないなら、連休より区切りを取る', () => {
      // 1〜11日が未定（11連勤）、12日が単発の休み、13日は出勤、14日以降は休み。置ける休みは1日だけ。
      // 11日に置けば12日と連休になるが、1〜10日の10連勤が残る → 真ん中で区切る
      let schedule = emptySchedule().assignDayOff('A', day(12)).assignShift('A', day(13), 'early');
      for (let d = 14; d <= 30; d++) schedule = schedule.assignDayOff('A', day(d));
      const result = makeMinDayOffStep(schedule.countDayOffForStaff('A') + 1).run(
        schedule,
        clusteredCtx()
      );

      expect(result.schedule.isDayOff('A', day(11))).toBe(false);
      expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
    });

    test('希望の休みの隣に寄せて連休にする', () => {
      const schedule = emptySchedule().assignDayOff('A', day(10));
      const result = step.run(schedule, clusteredCtx());

      expect(
        result.schedule.isDayOff('A', day(9)) || result.schedule.isDayOff('A', day(11))
      ).toBe(true);
    });

    describe('月を跨いでもリセットしない', () => {
      /** 前月（5月）の末尾。lastOff なら末日が単発の休み、そうでなければ末日まで workdays 連勤 */
      const mayTail = (opts: { lastOff: boolean; workdays: number }) => {
        let may = SchedulingTable.create({ id: 'may', storeId: 'store-1', period: CalendarMonthPeriod.of(2026, 5) });
        const lastWork = opts.lastOff ? 30 : 31;
        for (let d = lastWork; d > lastWork - opts.workdays; d--) {
          may = may.assignShift('A', WorkingDay.of(2026, 5, d), 'early');
        }
        may = may.assignDayOff('A', WorkingDay.of(2026, 5, lastWork - opts.workdays));
        if (opts.lastOff) may = may.assignDayOff('A', WorkingDay.of(2026, 5, 31));
        return PrecedingPeriodTail.capture({
          source: { scheduleId: 'may', worldLineNodeId: 'n' },
          stars: [],
          schedule: may,
          shiftNameOf: () => '早番',
          length: 7,
        });
      };

      test('前月末日が単発の休みなら、1日目を相方にして連休にする', () => {
        const schedule = emptySchedule().withPrecedingTail(mayTail({ lastOff: true, workdays: 4 }));
        const result = step.run(schedule, clusteredCtx());

        expect(result.schedule.isDayOff('A', day(1))).toBe(true);
        expect(result.schedule.isDayOff('A', day(2))).toBe(false); // 3連休にはしない
      });

      test('前月末から続く出勤を足して、連勤上限で区切る', () => {
        // 前月末に3連勤 → 連勤上限5なので、遅くとも3日目には休む（前月から5連勤まで）
        const schedule = emptySchedule().withPrecedingTail(mayTail({ lastOff: false, workdays: 3 }));
        const result = step.run(schedule, clusteredCtx());

        expect(result.schedule.isDayOff('A', day(3))).toBe(true);
        expect(longestNonOffRun(result.schedule, 'A')).toBeLessThanOrEqual(5);
        expect(hasTripleOff(result.schedule, 'A')).toBe(false);
      });
    });
  });

  describe('行政版（govWeeklyRestReason）', () => {
    const govStep = makeMinDayOffStep(8, { govWeeklyRestReason: '週' });

    test('休みに reason "週" が付く', () => {
      const result = govStep.run(emptySchedule(), ctxOf(['A']));
      expect(result.assigned).toBe(8);
      for (const d of emptySchedule().workingDays()) {
        const cell = result.schedule.statusOf('A', d);
        if (cell.kind === 'day-off') {
          expect(cell.reason).toBe('週');
        }
      }
    });

    test('土日から先に埋める', () => {
      const result = govStep.run(emptySchedule(), ctxOf(['A']));
      const offDays = emptySchedule().workingDays().filter(
        (d) => result.schedule.isDayOff('A', d),
      );
      const weekendOffs = offDays.filter((d) => d.weekday === 0 || d.weekday === 6);
      // 2026年6月は土日が 8日あるので、8日の休みは全て土日に入るはず
      expect(weekendOffs.length).toBe(8);
    });

    test('土日だけでは足りない場合、平日にも週を入れる', () => {
      let schedule = emptySchedule();
      // 土日の一部を出勤（work）にして埋める
      const weekends = schedule.workingDays().filter((d) => d.weekday === 0 || d.weekday === 6);
      for (const d of weekends.slice(0, 3)) {
        schedule = schedule.assignShift('A', d, 'early');
      }
      const result = govStep.run(schedule, ctxOf(['A']));
      expect(result.schedule.countDayOffForStaff('A')).toBe(8);
      // 一部は平日に入ったはず
      const offDays = schedule.workingDays().filter(
        (d) => result.schedule.isDayOff('A', d),
      );
      const weekdayOffs = offDays.filter((d) => d.weekday !== 0 && d.weekday !== 6);
      expect(weekdayOffs.length).toBeGreaterThanOrEqual(1);
    });

    test('govWeeklyRestReason なしなら従来の休みの形ロジックが動く', () => {
      const normalStep = makeMinDayOffStep(8);
      const result = normalStep.run(emptySchedule(), ctxOf(['A']));
      // reason は付かない
      for (const d of emptySchedule().workingDays()) {
        const cell = result.schedule.statusOf('A', d);
        if (cell.kind === 'day-off') {
          expect(cell.reason).toBeUndefined();
        }
      }
    });
  });
});
