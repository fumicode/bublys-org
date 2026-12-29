import { describe, it, expect } from "vitest";
import { attendanceKindSetIdOf } from "./attendanceDictionary.js";

describe("辞書の住所", () => {
  it("勤務表ごとの辞書は勤務表と同じ id、テンプレートは形態ごとの id", () => {
    expect(attendanceKindSetIdOf("sched-1")).toBe("sched-1");
    expect(attendanceKindSetIdOf("global-hotel")).toBe("global-attendance-kind-hotel");
    expect(attendanceKindSetIdOf("global-government")).toBe("global-attendance-kind-government");
    expect(attendanceKindSetIdOf("global")).toBe("global-attendance-kind-hotel");
    expect(attendanceKindSetIdOf("global-attendance-kind-hotel")).toBe("global-attendance-kind-hotel");
  });
});
