import { describe, it, expect } from "vitest";
import { buildWorkHours, entryIssues, notationInterpreter, seedWorkHoursDraft } from "./WorkHoursEditor.js";

describe("勤務時間の詳細の下書き", () => {
  it("開始・終了・休憩分から始めると、休憩分の長さで真ん中に休憩が1つ置かれる", () => {
    const d = seedWorkHoursDraft(8 * 60 + 30, 17 * 60, 45);
    expect(d.by).toBe("breaks");
    expect(d.entries).toEqual([{ start: 12 * 60 + 30, end: 13 * 60 + 15 }]); // 8:30〜17:00 の真ん中（15分単位）
    expect(buildWorkHours(d).hours?.workMinutes).toBe(465);
  });

  it("休憩分が無ければ休憩は置かない", () => {
    expect(seedWorkHoursDraft(540, 600, 0).entries).toEqual([]);
  });

  it("不変条件を破っていれば作れず、理由が返る", () => {
    const built = buildWorkHours({ by: "breaks", span: { start: 510, end: 1020 }, entries: [{ start: 480, end: 540 }] });
    expect(built.hours).toBeUndefined();
    expect(built.error).toMatch(/はみ出/);
  });

  it("文字の欄が読めていないあいだは作れない（entries が正しくても）", () => {
    const d = { ...seedWorkHoursDraft(510, 1020, 45), textIssue: "休憩の2行目：読めない" };
    expect(buildWorkHours(d).error).toBe("休憩の2行目：読めない");
  });

  it("既定の解釈は行と1対1で返す", async () => {
    const lines = await notationInterpreter("12:00-12:45\n15:00-15:15", {}, new AbortController().signal);
    expect(lines.map((l) => l.ranges)).toEqual([[{ start: 720, end: 765 }], [{ start: 900, end: 915 }]]);
  });

  it("どの時間帯が悪いかを、時間帯ごとに返す", () => {
    const issues = entryIssues({
      by: "breaks",
      span: { start: 510, end: 1020 },
      entries: [
        { start: 720, end: 765 }, // 良い
        { start: 900, end: 840 }, // 逆向き
        { start: 480, end: 540 }, // はみ出し
        { start: 750, end: 780 }, // 1つ目と重なる
      ],
    });
    expect(issues).toEqual(["重なり", "逆向き", "はみ出し", "重なり"]);
  });
});
