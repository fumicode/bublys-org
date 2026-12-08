import { describe, it, expect } from "vitest";
import { formatHospitalShift, type HospitalFormatInput } from "./HospitalShiftFormatter.js";
import { HOSPITAL_SYMBOL_MAPPING } from "./SymbolMapping.js";
import { createHospitalDutyTypeSet } from "../schedule/DutyTypeSet.js";
import { MonthlyStaffSchedule } from "../schedule/MonthlyStaffSchedule.js";
import { CalendarMonthPeriod } from "../schedule/SchedulePeriod.js";
import { WorkingDay } from "../schedule/WorkingDay.js";
import type { StaffRow } from "./GovernmentShiftFormatter.js";

function buildInput(): HospitalFormatInput {
  const period = new CalendarMonthPeriod({ year: 2026, month: 12 });
  const days = period.days();

  let schedule = MonthlyStaffSchedule.create({
    id: "s1",
    storeId: "store-1",
    period,
  });

  const staffRows: StaffRow[] = [
    { rowNumber: 1, subNumber: undefined, name: "田中太郎", staffId: "alice" },
    { rowNumber: 2, subNumber: undefined, name: "鈴木花子", staffId: "bob" },
  ];

  // alice: day1=日勤, day2=準夜, day3=深夜, day4=休み
  schedule = schedule
    .assignShift("alice", days[0], "day")
    .assignShift("alice", days[1], "p-night")
    .assignShift("alice", days[2], "d-night")
    .assignDayOff("alice", days[3]);

  // bob: day1=準夜, day2=深夜, day3=日勤, day4=早出
  schedule = schedule
    .assignShift("bob", days[0], "p-night")
    .assignShift("bob", days[1], "d-night")
    .assignShift("bob", days[2], "day")
    .assignShift("bob", days[3], "early");

  const dutyTypeSet = createHospitalDutyTypeSet("dt1");

  const dayMap = new Map(days.map((d) => [d.key, d]));
  return {
    title: "2026年12月 勤務表",
    period,
    days,
    staffRows,
    schedule,
    dutyTypes: dutyTypeSet.types,
    shiftValueOf: (staffId, dayKey) => {
      const day = dayMap.get(dayKey);
      if (!day) return null;
      const a = schedule.getAssignment(staffId, day);
      return a?.shift ?? null;
    },
    dayOffReasonOf: (staffId, dayKey) => {
      const day = dayMap.get(dayKey);
      if (!day) return undefined;
      return schedule.getAssignment(staffId, day)?.dayOffReason;
    },
  };
}

describe("formatHospitalShift", () => {
  it("produces title, day, weekday, staff, and summary rows", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);

    // 行0: タイトル
    expect(grid[0][0]).toBe("2026年12月 勤務表");

    // 行1: 日付行
    expect(grid[1][0]).toBe("12月");
    expect(grid[1][3]).toBe("1");   // HEADER_COLS=3 → 3番目が最初の日
    expect(grid[1][4]).toBe("2");

    // 行2: 曜日行
    const dec1Weekday = WorkingDay.of(2026, 12, 1).weekday;
    const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
    expect(grid[2][3]).toBe(weekdays[dec1Weekday]);

    // 行3: alice（staff row 1）
    expect(grid[3][0]).toBe("1");          // rowNumber
    expect(grid[3][2]).toBe("田中太郎");    // name

    // 行4: bob（staff row 2）
    expect(grid[4][0]).toBe("2");
    expect(grid[4][2]).toBe("鈴木花子");

    // 集計行: 深夜計・準夜計・日勤計
    const summaryStart = 5; // after 2 staff rows + 3 header rows
    expect(grid[summaryStart][2]).toBe("深夜計");
    expect(grid[summaryStart + 1][2]).toBe("準夜計");
    expect(grid[summaryStart + 2][2]).toBe("日勤計");
  });

  it("computes per-day column totals correctly", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);

    const summaryStart = 5;

    // day1 (index 0 → col 3): alice=日勤, bob=準夜 → 深夜計=0, 準夜計=1, 日勤計=1
    expect(grid[summaryStart][3]).toBe("");   // 深夜計 day1 = 0
    expect(grid[summaryStart + 1][3]).toBe("1"); // 準夜計 day1 = 1
    expect(grid[summaryStart + 2][3]).toBe("1"); // 日勤計 day1 = 1

    // day2 (col 4): alice=準夜, bob=深夜 → 深夜計=1, 準夜計=1, 日勤計=0
    expect(grid[summaryStart][4]).toBe("1");     // 深夜計 day2
    expect(grid[summaryStart + 1][4]).toBe("1"); // 準夜計 day2
    expect(grid[summaryStart + 2][4]).toBe("");  // 日勤計 day2

    // day3 (col 5): alice=深夜, bob=日勤 → 深夜計=1, 準夜計=0, 日勤計=1
    expect(grid[summaryStart][5]).toBe("1");
    expect(grid[summaryStart + 1][5]).toBe("");
    expect(grid[summaryStart + 2][5]).toBe("1");

    // day4 (col 6): alice=休み, bob=早出 → 深夜計=0, 準夜計=0, 日勤計=1
    expect(grid[summaryStart][6]).toBe("");
    expect(grid[summaryStart + 1][6]).toBe("");
    expect(grid[summaryStart + 2][6]).toBe("1");
  });

  it("computes per-staff row tallies correctly", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);
    const days = input.days;

    // 集計列は HEADER_COLS(3) + days.length の位置から
    const tallyStart = 3 + days.length;

    // alice: 日勤1, 準夜1, 深夜1 → tally categories are 日勤, 準夜, 深夜
    // The order depends on tallyCategories which follows DutyType declaration order
    // Looking at createHospitalDutyTypeSet, first contribution is 日勤, then 準夜, then 深夜
    const aliceRow = grid[3];
    const bobRow = grid[4];

    // alice: 1 day shift, 1 p-night, 1 d-night
    expect(Number(aliceRow[tallyStart]) || 0).toBe(1); // 日勤
    expect(Number(aliceRow[tallyStart + 1]) || 0).toBe(1); // 準夜
    expect(Number(aliceRow[tallyStart + 2]) || 0).toBe(1); // 深夜

    // bob: 1 day shift + 1 early = 2 day shifts, 1 p-night, 1 d-night
    expect(Number(bobRow[tallyStart]) || 0).toBe(2); // 日勤
    expect(Number(bobRow[tallyStart + 1]) || 0).toBe(1); // 準夜
    expect(Number(bobRow[tallyStart + 2]) || 0).toBe(1); // 深夜
  });

  it("includes tally category headers in day row", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);
    const days = input.days;
    const dayRow = grid[1];
    const tallyStart = 3 + days.length;

    expect(dayRow[tallyStart]).toBe("日勤");
    expect(dayRow[tallyStart + 1]).toBe("準夜");
    expect(dayRow[tallyStart + 2]).toBe("深夜");
  });
});
