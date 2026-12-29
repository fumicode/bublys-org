import { describe, it, expect } from "vitest";
import { formatHospitalShift, type HospitalFormatInput } from "./HospitalShiftFormatter.js";
import { HOSPITAL_SYMBOL_MAPPING } from "./SymbolMapping.js";
import {
  createHospitalAttendanceKindSet,
  SchedulingTable,
  CalendarMonthPeriod,
  WorkingDay,
} from "@bublys-org/shiftonton-model";
import type { StaffRow } from "./GovernmentShiftFormatter.js";

function buildInput(): HospitalFormatInput {
  const period = new CalendarMonthPeriod({ year: 2026, month: 12 });
  const days = period.days();

  let schedule = SchedulingTable.create({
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

  const kindSet = createHospitalAttendanceKindSet("aks1");

  const dayMap = new Map(days.map((d) => [d.key, d]));
  return {
    title: "2026年12月 勤務表",
    period,
    days,
    staffRows,
    schedule,
    attendanceKinds: kindSet.kinds,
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
    expect(grid[1][3]).toBe("1");   // HEADER_COLS=3
    expect(grid[1][4]).toBe("2");

    // 行2: 曜日行
    const dec1Weekday = WorkingDay.of(2026, 12, 1).weekday;
    const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
    expect(grid[2][3]).toBe(weekdays[dec1Weekday]);

    // 行3: alice（staff row 1）
    expect(grid[3][0]).toBe("1");
    expect(grid[3][2]).toBe("田中太郎");

    // 行4: bob（staff row 2）
    expect(grid[4][0]).toBe("2");
    expect(grid[4][2]).toBe("鈴木花子");

    // 集計行: カテゴリ計（日勤計・準夜計・深夜計）
    const summaryStart = 5;
    const summaryLabels = [grid[summaryStart][2], grid[summaryStart + 1][2], grid[summaryStart + 2][2]];
    expect(summaryLabels).toContain("深夜計");
    expect(summaryLabels).toContain("準夜計");
    expect(summaryLabels).toContain("日勤計");
  });

  it("computes per-day column totals correctly", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);

    // Find summary row indices by label
    const summaryStart = 5;
    const labelToRow = new Map<string, string[]>();
    for (let i = summaryStart; i < grid.length; i++) {
      labelToRow.set(grid[i][2], grid[i]);
    }

    const nightRow = labelToRow.get("深夜計")!;
    const pNightRow = labelToRow.get("準夜計")!;
    const dayRow = labelToRow.get("日勤計")!;

    // day1 (col 3): alice=日勤, bob=準夜 → 深夜計=0, 準夜計=1, 日勤計=1
    expect(nightRow[3]).toBe("");
    expect(pNightRow[3]).toBe("1");
    expect(dayRow[3]).toBe("1");

    // day2 (col 4): alice=準夜, bob=深夜 → 深夜計=1, 準夜計=1, 日勤計=0
    expect(nightRow[4]).toBe("1");
    expect(pNightRow[4]).toBe("1");
    expect(dayRow[4]).toBe("");

    // day3 (col 5): alice=深夜, bob=日勤 → 深夜計=1, 準夜計=0, 日勤計=1
    expect(nightRow[5]).toBe("1");
    expect(pNightRow[5]).toBe("");
    expect(dayRow[5]).toBe("1");

    // day4 (col 6): alice=休み, bob=早出 → 深夜計=0, 準夜計=0, 日勤計=1
    expect(nightRow[6]).toBe("");
    expect(pNightRow[6]).toBe("");
    expect(dayRow[6]).toBe("1");
  });

  it("computes per-staff row tallies correctly", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);
    const days = input.days;

    const tallyStart = 3 + days.length;

    // Find tally category header positions from day row
    const dayRow = grid[1];
    const catPositions = new Map<string, number>();
    for (let i = tallyStart; i < dayRow.length; i++) {
      if (dayRow[i]) catPositions.set(dayRow[i], i);
    }

    const aliceRow = grid[3];
    const bobRow = grid[4];

    // alice: 1 day shift, 1 p-night, 1 d-night
    expect(Number(aliceRow[catPositions.get("日勤")!]) || 0).toBe(1);
    expect(Number(aliceRow[catPositions.get("準夜")!]) || 0).toBe(1);
    expect(Number(aliceRow[catPositions.get("深夜")!]) || 0).toBe(1);

    // bob: 1 day shift + 1 early = 2 day shifts, 1 p-night, 1 d-night
    expect(Number(bobRow[catPositions.get("日勤")!]) || 0).toBe(2);
    expect(Number(bobRow[catPositions.get("準夜")!]) || 0).toBe(1);
    expect(Number(bobRow[catPositions.get("深夜")!]) || 0).toBe(1);
  });

  it("includes tally category headers in day row", () => {
    const input = buildInput();
    const grid = formatHospitalShift(input, HOSPITAL_SYMBOL_MAPPING);
    const days = input.days;
    const dayRow = grid[1];
    const tallyStart = 3 + days.length;

    const headers = [dayRow[tallyStart], dayRow[tallyStart + 1], dayRow[tallyStart + 2]];
    expect(headers).toContain("日勤");
    expect(headers).toContain("準夜");
    expect(headers).toContain("深夜");
  });
});
