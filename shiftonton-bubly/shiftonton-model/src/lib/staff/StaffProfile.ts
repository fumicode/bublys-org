/**
 * StaffProfile — スタッフプロファイル（その人に付くものを、1つの見方に束ねたもの。#236）
 *
 * 名前の横に出す記号を組み立てる。出所が違うものを読むときに並べる:
 *
 * | 記号の種類     | 値の出所                                         |
 * |----------------|--------------------------------------------------|
 * | 絵文字タグ     | Staff.tags（フリーフォーム）                      |
 * | 責任者         | 勤務表の制約セット（責任者ルールの ID の並び）   |
 * | 休みの形       | 外から渡された dayOffStyleOf → Staff の既定      |
 *
 * React も store も触らない純粋な組み立て。
 */
import type { AffinityRule } from "../scheduling/constraint/AffinityRule.js";
import type { ShiftLeaderRule } from "../scheduling/constraint/ShiftLeaderRule.js";
import type { DayOffStyle } from "./DayOffStyle.js";
// EmojiTag is used via Staff.tags
import type { Staff } from "./Staff.js";
import type { WorkingStaffMember } from "./WorkingStaffMember.js";

/**
 * 名前の横に描く記号。何を描くかだけを言い、どう描くか（色・アイコン）は画面が決める。
 *   - emojiTag    … 絵文字タグ（🔰 など。フリーフォーム）
 *   - leader      … 責任者（早責など。役割ごとの色で描く）。staffIds はそのルールの担当者全員
 *   - dayOffStyle … 休みの形（分散型・連休型のアイコン）
 *   - affinity    … 相性がある人（🧲）。ホバーで相手と関係の種類を出す
 */
export type ProfileMark =
  | { kind: "emojiTag"; emoji: string; label?: string }
  | { kind: "leader"; ruleKey: string; label: string; shiftName: string; staffIds: readonly string[] }
  | { kind: "dayOffStyle"; style: DayOffStyle }
  | { kind: "affinity"; staffId: string; tooltip: string };

export class StaffProfile {
  constructor(readonly marks: readonly ProfileMark[]) {}

  /** 絵文字タグだけ */
  get emojiTags(): ProfileMark[] {
    return this.marks.filter((m) => m.kind === "emojiTag");
  }

  /** 責任者だけ */
  get leaderMarks(): ProfileMark[] {
    return this.marks.filter((m) => m.kind === "leader");
  }
}

export type StaffProfileSources = {
  staff?: Staff;
  member?: WorkingStaffMember;
  leaderRules?: readonly ShiftLeaderRule[];
  /** 相性ルール（ConstraintSet から。省略時は相性マークを出さない） */
  affinityRules?: readonly AffinityRule[];
  /** 相手の名前を引く関数（相性の🧲ツールチップ用） */
  staffNameOf?: (staffId: string) => string | undefined;
  /** 勤務帯の呼び名を引く関数（責任者マークの説明用。ルールは勤務帯を id で指す） */
  shiftLabelOf?: (shiftId: string) => string | undefined;
  dayOffStyleOf?: (staffId: string) => DayOffStyle;
};

/**
 * その人のプロファイルを組み立てる。
 * 絵文字タグ → 責任者 → 休みの形 の順に並べる。
 */
export function staffProfileOf(
  staffId: string,
  { staff, member, leaderRules = [], affinityRules = [], staffNameOf, shiftLabelOf, dayOffStyleOf }: StaffProfileSources
): StaffProfile {
  const marks: ProfileMark[] = [];

  // 絵文字タグ
  for (const tag of staff?.tags ?? []) {
    marks.push({ kind: "emojiTag", emoji: tag.emoji, ...(tag.label ? { label: tag.label } : {}) });
  }

  // 相性（🧲）。この人が関わるルールがあれば1つだけ出し、ホバーで全相手を列挙する
  const myRules = affinityRules.filter((r) => r.involves(staffId));
  if (myRules.length > 0 && staffNameOf) {
    const lines: string[] = [];
    for (const rule of myRules) {
      const peerId = rule.peerOf(staffId)!;
      const name = staffNameOf(peerId) ?? peerId;
      const reason = rule.state.reason ? `（${rule.state.reason}）` : "";
      lines.push(`斥力: ${name}${reason}`);
    }
    marks.push({ kind: "affinity", staffId, tooltip: `🧲 ${lines.join("、")}` });
  }

  // 責任者（勤務表の制約セットが担当者を決めている）
  const leading = leaderRules.filter((r) => r.leaderStaffIds.includes(staffId));
  for (const r of leading) {
    marks.push({
      kind: "leader",
      ruleKey: r.key,
      label: r.label,
      shiftName: shiftLabelOf?.(r.shiftId) ?? r.shiftId,
      staffIds: r.leaderStaffIds,
    });
  }

  // 休みの形（外から渡された解決関数があればそれを使う）
  if (dayOffStyleOf) {
    marks.push({ kind: "dayOffStyle", style: dayOffStyleOf(staffId) });
  } else if (staff || member) {
    const style = member ? member.dayOffStyleOf(staff) : staff!.dayOffStyle;
    marks.push({ kind: "dayOffStyle", style });
  }

  return new StaffProfile(marks);
}
