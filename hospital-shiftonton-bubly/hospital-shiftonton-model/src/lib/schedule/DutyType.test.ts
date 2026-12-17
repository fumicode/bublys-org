import { describe, it, expect } from "vitest";
import { DutyType } from "./DutyType.js";
import { TimeRange } from "./workHours/TimeRange.js";
import { WorkHoursByBreaks } from "./workHours/WorkHours.js";
import {
  DutyTypeSet,
  createGovernmentDutyTypeSet,
  createHospitalDutyTypeSet,
  GOV_TALLY,
} from "./DutyTypeSet.js";

describe("DutyType", () => {
  const aShift = DutyType.of("shift-A", "A勤務", "A", {
    present: true,
    start: { hour: 8, minute: 0 },
    end: { hour: 16, minute: 45 },
  });

  const weeklyOff = DutyType.of("weekly", "週休", "週", {
    present: false,
    tallyContributions: [{ category: "週休", weight: 1.0 }],
  });

  it("勤務帯の時間帯を持つ", () => {
    expect(aShift.startTimeLabel).toBe("8:00");
    expect(aShift.endTimeLabel).toBe("16:45");
    expect(aShift.timeRangeLabel).toBe("8:00〜16:45");
    expect(aShift.present).toBe(true);
    expect(aShift.tallyContributions).toEqual([]);
  });

  it("休暇は時間帯を持たなくてよい", () => {
    expect(weeklyOff.startMinute).toBeUndefined();
    expect(weeklyOff.endMinute).toBeUndefined();
    expect(weeklyOff.timeRangeLabel).toBeUndefined();
    expect(weeklyOff.present).toBe(false);
    expect(weeklyOff.tallyContributions).toEqual([
      { category: "週休", weight: 1.0 },
    ]);
  });

  it("rename は名前だけ変えた新しいインスタンスを返す", () => {
    const renamed = aShift.rename("A勤務（改）");
    expect(renamed.name).toBe("A勤務（改）");
    expect(renamed.id).toBe(aShift.id);
    expect(renamed).not.toBe(aShift);
  });

  it("changeShortName は短縮名を変えた新しいインスタンスを返す", () => {
    const changed = aShift.changeShortName("Ａ");
    expect(changed.shortName).toBe("Ａ");
  });

  it("changeStart / changeEnd で時間帯を変更できる", () => {
    const changed = aShift
      .changeStart({ hour: 9, minute: 30 })
      .changeEnd({ hour: 18 });
    expect(changed.startTimeLabel).toBe("9:30");
    expect(changed.endTimeLabel).toBe("18:00");
  });

  it("changeEnd(undefined) で終了時刻を消せる", () => {
    const changed = aShift.changeEnd(undefined);
    expect(changed.endMinute).toBeUndefined();
    expect(changed.timeRangeLabel).toBe("8:00〜");
  });

  it("changePresent で在席性を変更できる", () => {
    const changed = aShift.changePresent(false);
    expect(changed.present).toBe(false);
  });

  it("changeTallyContributions で集計寄与を変更できる", () => {
    const changed = aShift.changeTallyContributions([
      { category: "週休", weight: 1.0 },
    ]);
    expect(changed.tallyContributions).toEqual([
      { category: "週休", weight: 1.0 },
    ]);
  });
});

describe("DutyTypeSet", () => {
  const set = DutyTypeSet.of("test", [
    DutyType.of("a", "A勤務", "A", { present: true }),
    DutyType.of("w", "週休", "週", {
      present: false,
      tallyContributions: [{ category: "週休", weight: 1.0 }],
    }),
  ]);

  it("findById で検索できる", () => {
    expect(set.findById("a")?.name).toBe("A勤務");
    expect(set.findById("missing")).toBeUndefined();
  });

  it("findByShortName で検索できる", () => {
    expect(set.findByShortName("A")?.name).toBe("A勤務");
    expect(set.findByShortName("X")).toBeUndefined();
  });

  it("presentTypes / absentTypes で分類できる", () => {
    expect(set.presentTypes().map((t) => t.id)).toEqual(["a"]);
    expect(set.absentTypes().map((t) => t.id)).toEqual(["w"]);
  });

  it("addType で追加できる", () => {
    const added = set.addType(
      DutyType.of("b", "B勤務", "B", { present: true })
    );
    expect(added.types).toHaveLength(3);
    expect(added.findById("b")?.name).toBe("B勤務");
  });

  it("remove で削除できる", () => {
    const removed = set.remove("a");
    expect(removed.types).toHaveLength(1);
    expect(removed.findById("a")).toBeUndefined();
  });

  it("withId で ID を差し替えられる", () => {
    const copied = set.withId("schedule-1");
    expect(copied.id).toBe("schedule-1");
    expect(copied.types).toHaveLength(2);
  });

  it("rename / changeShortName が委譲される", () => {
    const renamed = set.rename("a", "Ａ勤務").changeShortName("a", "Ａ");
    expect(renamed.findById("a")?.name).toBe("Ａ勤務");
    expect(renamed.findById("a")?.shortName).toBe("Ａ");
  });

  it("toPlain / fromPlain でシリアライズ往復できる", () => {
    const plain = set.toPlain();
    const restored = DutyTypeSet.fromPlain(plain);
    expect(restored.id).toBe(set.id);
    expect(restored.types).toHaveLength(2);
    expect(restored.findById("a")?.name).toBe("A勤務");
    expect(restored.findById("w")?.tallyContributions).toEqual([
      { category: "週休", weight: 1.0 },
    ]);
  });
});

describe("createGovernmentDutyTypeSet", () => {
  const gov = createGovernmentDutyTypeSet("gov-test");

  it("勤務系と休暇系の両方が含まれる", () => {
    expect(gov.presentTypes().length).toBeGreaterThanOrEqual(12);
    expect(gov.absentTypes().length).toBeGreaterThanOrEqual(14);
  });

  it("H勤務は在席で週休に寄与する", () => {
    const h = gov.findById("shift-H");
    expect(h?.present).toBe(true);
    expect(h?.tallyContributions).toEqual([
      { category: GOV_TALLY.WEEKLY_REST, weight: 1.0 },
    ]);
  });

  it("研修は不在で集計寄与なし", () => {
    const training = gov.findById("training");
    expect(training?.present).toBe(false);
    expect(training?.tallyContributions).toEqual([]);
  });

  it("AM年休は年休に0.5寄与する", () => {
    const amLeave = gov.findById("am-annual-leave");
    expect(amLeave?.present).toBe(false);
    expect(amLeave?.tallyContributions).toEqual([
      { category: GOV_TALLY.ANNUAL_LEAVE, weight: 0.5, countsTowardTotal: false },
    ]);
  });

  it("shortName で検索できる", () => {
    expect(gov.findByShortName("A")?.name).toBe("A勤務");
    expect(gov.findByShortName("週")?.name).toBe("週休");
    expect(gov.findByShortName("研")?.name).toBe("研修");
    expect(gov.findByShortName("AM年")?.name).toBe("AM年休");
  });
});

describe("入力キー", () => {
  it("病院版プリセットは準夜・深夜系に入力キーを持つ", () => {
    const set = createHospitalDutyTypeSet("test");
    expect(set.findById("p-night")?.inputKey).toBe("<");
    expect(set.findById("p-night-leader")?.inputKey).toBe("<<");
    expect(set.findById("d-night")?.inputKey).toBe(">");
    expect(set.findById("d-night-leader")?.inputKey).toBe(">>");
  });

  it("病院版プリセットは全部の勤務区分に入力キーを持つ（数字だけのものは無い）", () => {
    for (const t of createHospitalDutyTypeSet("test").types) {
      expect(t.inputKey, t.name).not.toBe("");
      // 数字だけの打ち込みは開始時刻として読むので、入力キーにできない
      expect(t.inputKey, t.name).not.toMatch(/^\d+$/);
      expect(t.inputKey, t.name).toMatch(/^[!-~]+$/); // キーで打てる文字だけ
    }
  });

  it("入力キーは勤務区分ごとに重ならない", () => {
    const keys = createHospitalDutyTypeSet("test")
      .types.map((t) => t.inputKey.toLowerCase())
      .filter((k) => k !== "");
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("入力キーができる前に保存されたデータには、読み込むときに既定を補う", () => {
    const plain = createHospitalDutyTypeSet("test").toPlain();
    const legacy = {
      ...plain,
      types: plain.types.map((t) => ({ ...t, inputKey: undefined })),
    };
    const loaded = DutyTypeSet.fromPlain(legacy);
    expect(loaded.findById("p-night")?.inputKey).toBe("<");
    expect(loaded.findById("p-night-leader")?.inputKey).toBe("<<");
  });

  it("無しと決めた入力キー（空文字）は、保存して読み直しても無しのまま", () => {
    const cleared = createHospitalDutyTypeSet("test").changeInputKey("p-night", "");
    const loaded = DutyTypeSet.fromPlain(cleared.toPlain());
    expect(loaded.findById("p-night")?.inputKey).toBe("");
  });

  it("変えた入力キーは、保存して読み直しても残る", () => {
    const changed = createHospitalDutyTypeSet("test").changeInputKey("p-night", " [ ");
    const loaded = DutyTypeSet.fromPlain(changed.toPlain());
    expect(loaded.findById("p-night")?.inputKey).toBe("[");
  });
});

describe("DutyType の勤務時間の詳細（仮置き）", () => {
  const t = TimeRange.of;
  const detailed = DutyType.of("p-night", "準夜", "←", {
    present: true,
    workHours: new WorkHoursByBreaks({ span: t("16:00", "24:30"), breaks: [t("20:00", "20:45")] }),
  });

  it("詳細から開始・終了・休憩分が揃う", () => {
    expect(detailed.startMinute).toBe(960);
    expect(detailed.endMinute).toBe(1470);
    expect(detailed.breakMinutes).toBe(45);
    expect(detailed.workingMinutes).toBe(465);
    expect(detailed.timeRangeLabel).toBe("16:00〜24:30");
  });

  it("詳細を持たない勤務区分は今までどおり", () => {
    const legacy = DutyType.of("day", "日勤", "", {
      present: true,
      start: { hour: 8, minute: 30 },
      end: { hour: 17, minute: 0 },
      breakMinutes: 45,
    });
    expect(legacy.workHours).toBeUndefined();
    expect(legacy.workingMinutes).toBe(465);
  });

  it("開始・終了・休憩分を直接変えると、詳細は外れる", () => {
    expect(detailed.changeStart({ hour: 16, minute: 30 }).workHours).toBeUndefined();
    expect(detailed.changeEnd({ hour: 24 }).workHours).toBeUndefined();
    expect(detailed.changeBreakMinutes(60).workHours).toBeUndefined();
    // 名前など時間に関係ない変更では残る
    expect(detailed.rename("準夜帯").workHours?.equals(detailed.workHours!)).toBe(true);
  });

  it("勤務区分セットの保存形を通っても、書き方ごと戻る", () => {
    const set = DutyTypeSet.of("s", [detailed]);
    const loaded = DutyTypeSet.fromPlain(JSON.parse(JSON.stringify(set.toPlain())));
    const back = loaded.findById("p-night")!;
    expect(back.workHours).toBeInstanceOf(WorkHoursByBreaks);
    expect(back.workHours!.equals(detailed.workHours!)).toBe(true);
    expect(back.workingMinutes).toBe(465);
  });
});
