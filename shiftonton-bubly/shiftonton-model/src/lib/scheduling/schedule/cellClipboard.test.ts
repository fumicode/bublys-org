import {
  cellText,
  cellsToText,
  copyCell,
  describeSkipped,
  parseClipboardText,
  planObjectPaste,
  planValuePaste,
  type CellPaste,
} from "./cellClipboard.js";
import { AttendanceSlot } from "../../attendance/AttendanceSlot.js";
import { WorkShift } from "../../attendance/WorkShift.js";
import { WorkingDay } from "../../period/WorkingDay.js";
import { AttendanceKind } from "../../attendance/AttendanceKind.js";
import { createGovernmentAttendanceKindSet, createDefaultAttendanceKindSet } from "../../attendance/AttendanceKindSet.js";

/**
 * セルのコピー・貼り付け（#166）。
 * 値のみ＝見えている文字を位置で貼る。オブジェクトとして＝中身を人と日で貼る。
 */
describe("cellClipboard（勤務表のセルのコピー・貼り付け）", () => {
  const shifts = createDefaultAttendanceKindSet("test").workKinds(); // early 7:00 / middle 9:00 / late 13:00
  const days = [1, 2, 3, 4].map((d) => WorkingDay.of(2026, 6, d));
  const staffIds = ["s1", "s2", "s3"];
  const early = AttendanceSlot.work("early");
  const late = AttendanceSlot.work("late");
  const off = AttendanceSlot.dayOff();
  const undecided = AttendanceSlot.empty();
  const at = (staffId: string, d: number) => ({ staffId, day: days[d - 1] });
  /** 変更を「s2:1=early」の形で並べる */
  const labels = (changes: CellPaste[]) =>
    changes.map((c) => `${c.staffId}:${c.day.day}=${c.to.kindIds().join("+") || "undecided"}`);

  describe("値のみ（位置で貼る）", () => {
    it("★ コピーした文字を別の人の行へ貼ると、同じパターンが写る", () => {
      const text = cellsToText([[early, off, late]], shifts);
      expect(text).toBe("7\t休\t13");

      const plan = planValuePaste({
        grid: parseClipboardText(text),
        targets: [at("s2", 1)],
        staffIds,
        days,
        shifts,
      });

      expect(labels(plan.changes)).toEqual(["s2:1=early", "s2:2=day-off", "s2:3=late"]);
      expect(describeSkipped(plan.skipped)).toBeUndefined();
    });

    it("★ 値が1つなら選択の全セルへ入れる", () => {
      const plan = planValuePaste({
        grid: parseClipboardText("休"),
        targets: [at("s1", 2), at("s1", 3), at("s2", 2), at("s2", 3)],
        staffIds,
        days,
        shifts,
      });

      expect(labels(plan.changes)).toEqual([
        "s1:2=day-off",
        "s1:3=day-off",
        "s2:2=day-off",
        "s2:3=day-off",
      ]);
    });

    it("★ 表は選択の左上から貼り、表の外にはみ出した分は数える", () => {
      const plan = planValuePaste({
        grid: parseClipboardText("7\t9\n13\t休"),
        targets: [at("s3", 4)],
        staffIds,
        days,
        shifts,
      });

      expect(labels(plan.changes)).toEqual(["s3:4=early"]);
      expect(plan.skipped["out-of-grid"]).toBe(3);
    });

    it("Excel の文字（\\r\\n・末尾の改行）を読める。空は未定、読めない文字は数える", () => {
      const grid = parseClipboardText("7\t\r\nzzz\t休\r\n");
      expect(grid).toEqual([["7", ""], ["zzz", "休"]]);

      const plan = planValuePaste({ grid, targets: [at("s1", 1)], staffIds, days, shifts });

      expect(labels(plan.changes)).toEqual(["s1:1=early", "s1:2=undecided", "s2:2=day-off"]);
      expect(plan.skipped.unreadable).toBe(1);
    });

  });

  describe("オブジェクトとして（人と日で貼る）", () => {
    it("★ 選択に関係なく、コピー元と同じ人・同じ日に貼る。居ない人・無い日は数える", () => {
      const copied = [
        copyCell("s1", days[0], early, shifts),
        copyCell("s2", days[1], off, shifts),
        copyCell("gone", days[0], early, shifts),
        copyCell("s3", WorkingDay.of(2026, 7, 1), late, shifts),
      ];

      const plan = planObjectPaste({ copied, staffIds, days, shifts });

      expect(labels(plan.changes)).toEqual(["s1:1=early", "s2:2=day-off"]);
      expect(plan.skipped["no-staff"]).toBe(1);
      expect(plan.skipped["no-day"]).toBe(1);
    });

    it("勤務帯は ID で合わせ、ID が無ければ名前で合わせる。どちらも無ければ貼らない", () => {
      // 貼り付け先の勤務表は勤務帯セットを作り直していて、早番の ID が違う。夜勤は無い
      const otherShifts = [
        AttendanceKind.fromWorkShift(WorkShift.of("early-2", "早番", { hour: 7 })),
        AttendanceKind.fromWorkShift(WorkShift.of("late", "遅番", { hour: 13 })),
      ];
      const night = AttendanceKind.fromWorkShift(WorkShift.of("night", "夜勤", { hour: 22 }));
      const copied = [
        copyCell("s1", days[0], early, shifts), // ID 無し → 名前「早番」で
        copyCell("s1", days[1], late, shifts), // ID で
        copyCell("s1", days[2], AttendanceSlot.work("night"), [night]), // どちらも無い
        copyCell("s1", days[3], undecided, shifts),
      ];

      const plan = planObjectPaste({ copied, staffIds, days, shifts: otherShifts });

      expect(labels(plan.changes)).toEqual(["s1:1=early-2", "s1:2=late", "s1:4=undecided"]);
      expect(plan.skipped["no-shift"]).toBe(1);
    });

  });

  describe("cellText（AttendanceKind 対応）", () => {
    const govKinds = [
      AttendanceKind.of("dt-day", "日勤", "日", { category: "work", tallyContributions: [] }),
      AttendanceKind.of("dt-weekly", "週休", "週", { category: "dayOff", tallyContributions: [{ category: "週", weight: 1.0 }] }),
      AttendanceKind.of("dt-annual", "年休", "年休", { category: "leave", tallyContributions: [{ category: "年休", weight: 1.0, countsTowardTotal: false }] }),
    ];

    it("出勤セルは AttendanceKind.shortName を返す", () => {
      const cell = AttendanceSlot.work("dt-day");
      expect(cellText(cell, shifts, govKinds)).toBe("日");
    });

    it("休みセルは reason を返す（reason あり）", () => {
      const cell = AttendanceSlot.dayOff("週");
      expect(cellText(cell, shifts, govKinds)).toBe("週");
    });

    it("休みセルは reason なしなら「休」を返す", () => {
      const cell = AttendanceSlot.dayOff();
      expect(cellText(cell, shifts, govKinds)).toBe("休");
    });

    it("未定は空文字", () => {
      const cell = AttendanceSlot.empty();
      expect(cellText(cell, shifts, govKinds)).toBe("");
    });

    it("AttendanceKind に無い shiftId はホテル版と同じフォールバック", () => {
      const cell = AttendanceSlot.work("early");
      expect(cellText(cell, shifts, govKinds)).toBe("7");
    });

    it("attendanceKinds なしの場合はホテル版と同じ動作", () => {
      expect(cellText(AttendanceSlot.work("early"), shifts)).toBe("7");
      expect(cellText(AttendanceSlot.dayOff(), shifts)).toBe("休");
    });
  });

  describe("勤務と休みを併せ持つセル", () => {
    const kinds = createGovernmentAttendanceKindSet("gov").kinds;
    const both = AttendanceSlot.work("shift-A").addDayOffOrLeave("am-annual-leave");
    const paste = (text: string, attendanceKinds?: typeof kinds) =>
      planValuePaste({
        grid: parseClipboardText(text), targets: [at("s2", 1)], staffIds, days, shifts, attendanceKinds,
      });

    it("★ 値のみ：両方を「+」でつないだ文字にし、貼ると両方が入る（行政版・ホテル版）", () => {
      const gov = cellsToText([[both]], shifts, kinds);
      expect(gov).toBe("A+AM年");
      expect(labels(paste(gov, kinds).changes)).toEqual(["s2:1=shift-A+am-annual-leave"]);

      const hotel = cellsToText([[early.addDayOffOrLeave()]], shifts);
      expect(hotel).toBe("7+休");
      expect(labels(paste(hotel).changes)).toEqual(["s2:1=early+day-off"]);
    });

    it("片方でも読めない・勤務が2つある文字は貼らない", () => {
      expect(paste("7+zzz").skipped.unreadable).toBe(1);
      expect(paste("7+13").skipped.unreadable).toBe(1);
      expect(paste("7+").skipped.unreadable).toBe(1);
    });

    it("★ オブジェクトとして：勤務帯を名前で合わせ直しても、休みは残る", () => {
      const plan = planObjectPaste({
        copied: [copyCell("s1", days[0], early.addDayOffOrLeave(), shifts)],
        staffIds,
        days,
        shifts: [AttendanceKind.fromWorkShift(WorkShift.of("early-2", "早番", { hour: 7 }))],
      });
      expect(labels(plan.changes)).toEqual(["s1:1=early-2+day-off"]);
    });
  });

  it("貼れなかった件数を、理由ごとに知らせる", () => {
    expect(
      describeSkipped({
        "no-staff": 2,
        "no-day": 0,
        "no-shift": 0,
        unreadable: 1,
        "out-of-grid": 0,
      })
    ).toBe("3件貼れませんでした（表に居ない人 2・読めない文字 1）");
  });
});
