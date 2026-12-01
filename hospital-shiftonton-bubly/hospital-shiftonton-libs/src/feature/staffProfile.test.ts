import {
  DayOffStyle,
  EmojiTag,
  ShiftLeaderRule,
  Staff,
  WorkingStaffGroup,
} from "@bublys-org/hospital-shiftonton-model";
import { staffProfileResolver } from "./staffProfile.js";

const staffList = [
  new Staff({
    id: "s1", name: "田中",
    tags: [new EmojiTag({ emoji: "⭐", label: "ベテラン" })],
  }),
  new Staff({ id: "s2", name: "鈴木" }),
  new Staff({ id: "s3", name: "佐藤" }),
];
const night = new ShiftLeaderRule({
  key: "night",
  label: "夜責",
  shiftName: "遅番",
  leaderStaffIds: ["s1"],
});

describe("staffProfileResolver — 名前の横の記号を、勤務表・日別バブル・名簿で同じ引き方で読む", () => {
  test("絵文字タグを持つ人には印が付く", () => {
    const profileOf = staffProfileResolver({ staffList });
    expect(profileOf("s1").marks[0]).toEqual({
      kind: "emojiTag",
      emoji: "⭐",
      label: "ベテラン",
    });
  });

  test("勤務表では、責任者は制約セットから、休みの形はメンバーの上書きから読む", () => {
    const staffGroup = WorkingStaffGroup.ofRoster(
      "g",
      staffList.map((s) => s.id)
    ).overrideDayOffStyle("s1", DayOffStyle.clustered());
    const profileOf = staffProfileResolver({
      staffList,
      staffGroup,
      leaderRules: [night],
    });

    expect(profileOf("s1").marks.map((m) => m.kind)).toEqual([
      "emojiTag",
      "leader",
      "dayOffStyle",
    ]);
  });

  test("タグのない人には絵文字タグが出ない", () => {
    const profileOf = staffProfileResolver({ staffList });
    expect(profileOf("s2").emojiTags).toHaveLength(0);
  });
});
