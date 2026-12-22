import { describe, it, expect } from "vitest";
import { AttendanceKind } from "./AttendanceKind.js";
import {
  AttendanceKindSet,
  createGovernmentAttendanceKindSet,
} from "./AttendanceKindSet.js";

describe("AttendanceKind", () => {
  const workKind = AttendanceKind.of("shift-A", "A勤務", "A", {
    category: "work",
    start: { hour: 8, minute: 0 },
    end: { hour: 16, minute: 45 },
  });
  const dayOffKind = AttendanceKind.of("weekly", "週休", "週", {
    category: "dayOff",
  });
  const leaveKind = AttendanceKind.of("annual", "年次有給休暇", "年", {
    category: "leave",
  });

  it("category が正しく設定される", () => {
    expect(workKind.category).toBe("work");
    expect(dayOffKind.category).toBe("dayOff");
    expect(leaveKind.category).toBe("leave");
  });

  it("present は category === 'work' から導出される", () => {
    expect(workKind.present).toBe(true);
    expect(dayOffKind.present).toBe(false);
    expect(leaveKind.present).toBe(false);
  });

  it("時間帯が正しく計算される", () => {
    expect(workKind.startTimeLabel).toBe("8:00");
    expect(workKind.endTimeLabel).toBe("16:45");
    expect(workKind.timeRangeLabel).toBe("8:00〜16:45");
  });

  it("時間帯が無い区分は undefined", () => {
    expect(dayOffKind.timeRangeLabel).toBeUndefined();
  });

  it("不変の更新: rename", () => {
    const renamed = workKind.rename("A番");
    expect(renamed.name).toBe("A番");
    expect(workKind.name).toBe("A勤務");
  });

  it("不変の更新: changeCategory", () => {
    const changed = dayOffKind.changeCategory("leave");
    expect(changed.category).toBe("leave");
    expect(changed.present).toBe(false);
    expect(dayOffKind.category).toBe("dayOff");
  });
});

describe("AttendanceKindSet", () => {
  const gov = createGovernmentAttendanceKindSet("test");

  it("全区分を保持する", () => {
    expect(gov.kinds.length).toBeGreaterThan(0);
  });

  it("workKinds: 勤務区分だけ返す", () => {
    const works = gov.workKinds();
    expect(works.every((k) => k.category === "work")).toBe(true);
    expect(works.some((k) => k.shortName === "A")).toBe(true);
  });

  it("dayOffKinds: 休日区分だけ返す", () => {
    const dayOffs = gov.dayOffKinds();
    expect(dayOffs.every((k) => k.category === "dayOff")).toBe(true);
    expect(dayOffs.some((k) => k.shortName === "週")).toBe(true);
    expect(dayOffs.some((k) => k.shortName === "祝")).toBe(true);
  });

  it("leaveKinds: 休暇区分だけ返す", () => {
    const leaves = gov.leaveKinds();
    expect(leaves.every((k) => k.category === "leave")).toBe(true);
    expect(leaves.some((k) => k.shortName === "年")).toBe(true);
    expect(leaves.some((k) => k.shortName === "代")).toBe(true);
  });

  it("研修・出張は leave", () => {
    expect(gov.findById("training")?.category).toBe("leave");
    expect(gov.findById("business-trip")?.category).toBe("leave");
  });

  it("presentKinds は workKinds と同じ", () => {
    expect(gov.presentKinds()).toEqual(gov.workKinds());
  });

  it("absentKinds は dayOff + leave", () => {
    const absent = gov.absentKinds();
    expect(absent.every((k) => k.category !== "work")).toBe(true);
    expect(absent.length).toBe(gov.dayOffKinds().length + gov.leaveKinds().length);
  });

  it("findById で検索できる", () => {
    expect(gov.findById("shift-A")?.name).toBe("A勤務");
    expect(gov.findById("weekly")?.name).toBe("週休");
  });

  it("findByShortName で検索できる", () => {
    expect(gov.findByShortName("B")?.id).toBe("shift-B");
  });

  it("withId で id を差し替えられる", () => {
    const copy = gov.withId("schedule-1");
    expect(copy.id).toBe("schedule-1");
    expect(copy.kinds.length).toBe(gov.kinds.length);
  });

  it("toPlain → fromPlain で往復できる", () => {
    const plain = gov.toPlain();
    const restored = AttendanceKindSet.fromPlain(plain);
    expect(restored.kinds.length).toBe(gov.kinds.length);
    expect(restored.findById("shift-A")?.category).toBe("work");
    expect(restored.findById("weekly")?.category).toBe("dayOff");
    expect(restored.findById("annual-leave")?.category).toBe("leave");
  });

  it("plain は JSON.stringify できる", () => {
    const json = JSON.stringify(gov.toPlain());
    const restored = AttendanceKindSet.fromPlain(JSON.parse(json));
    expect(restored.findById("shift-B")?.timeRangeLabel).toBe("8:30〜17:15");
  });
});
