/**
 * Staff — スタッフ（従業員）ドメインモデル
 *
 * ドメインクラスは不変。更新メソッドは新しいインスタンスを返す。
 * department は省略可能（既存データとの互換性を保つため）。
 *
 * 休みの形（{@link DayOffStyle}）はその人の既定値。勤務表ごとに WorkingStaffMember で
 * 上書きできる。state は休みの形を**インスタンスで**持つので、保存形は {@link StaffPlain}。
 */
import { DayOffStyle, type DayOffStylePlain } from "./DayOffStyle.js";
import { EmojiTag, EmojiTags, type EmojiTagPlain } from "./EmojiTag.js";
import {
  StaffAffinity,
  StaffAffinities,
  type AffinityKind,
  type StaffAffinityPlain,
} from "./StaffAffinity.js";

export type StaffState = {
  id: string;
  name: string;
  /** 所属部署。未設定のスタッフは空文字列として扱う */
  department?: string;
  /** 休みの形の既定値。未設定は分散型 */
  dayOffStyle?: DayOffStyle;
  /** 絵文字タグ（#236）。フリーフォームで人に付ける。未設定は空 */
  tags?: EmojiTag[];
  /** 相性（#239）。他のスタッフとの磁力関係。未設定は空 */
  affinities?: StaffAffinity[];
};

/** シリアライズ用 */
export type StaffPlain = {
  id: string;
  name: string;
  department?: string;
  dayOffStyle?: DayOffStylePlain;
  /** 絵文字タグ。空なら書かない（タグ以前の記録と同じ形・同じハッシュを保つ） */
  tags?: EmojiTagPlain[];
  /** 相性。空なら書かない */
  affinities?: StaffAffinityPlain[];
};

export class Staff {
  constructor(readonly state: StaffState) {}

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  /** 所属部署。未設定のスタッフは空文字列 */
  get department(): string {
    return this.state.department ?? "";
  }

  /** 休みの形を決めているか（決めていなければ分散型として扱う） */
  get hasDayOffStyle(): boolean {
    return this.state.dayOffStyle !== undefined;
  }

  /** 休みの形。未設定は分散型 */
  get dayOffStyle(): DayOffStyle {
    return this.state.dayOffStyle ?? DayOffStyle.DEFAULT;
  }

  /** 絵文字タグ。未設定は空 */
  get tags(): readonly EmojiTag[] {
    return this.state.tags ?? [];
  }

  /** 相性。未設定は空 */
  get affinities(): readonly StaffAffinity[] {
    return this.state.affinities ?? [];
  }

  /** タグを追加した新しい Staff を返す。同じ絵文字が既にあれば何もしない。 */
  addTag(tag: EmojiTag): Staff {
    const next = EmojiTags.add(this.tags, tag);
    if (next.length === this.tags.length) return this;
    return new Staff({ ...this.state, tags: next });
  }

  /** タグを外した新しい Staff を返す。 */
  removeTag(emoji: string): Staff {
    const next = EmojiTags.remove(this.tags, emoji);
    if (next.length === this.tags.length) return this;
    return new Staff({ ...this.state, tags: next.length > 0 ? next : undefined });
  }

  /** タグのラベルを変えた新しい Staff を返す。 */
  updateTagLabel(emoji: string, label: string | undefined): Staff {
    const next = EmojiTags.updateLabel(this.tags, emoji, label);
    return new Staff({ ...this.state, tags: next });
  }

  /** 相性を追加した新しい Staff を返す。同じ相手・同じ種類が既にあれば何もしない。 */
  addAffinity(affinity: StaffAffinity): Staff {
    const next = StaffAffinities.add(this.affinities, affinity);
    if (next.length === this.affinities.length) return this;
    return new Staff({ ...this.state, affinities: next });
  }

  /** 指定の相手・種類の相性を外した新しい Staff を返す。 */
  removeAffinity(targetStaffId: string, kind: AffinityKind): Staff {
    const next = StaffAffinities.remove(this.affinities, targetStaffId, kind);
    if (next.length === this.affinities.length) return this;
    return new Staff({
      ...this.state,
      affinities: next.length > 0 ? next : undefined,
    });
  }

  /** 名前を変更した新しい Staff を返す。変わらなければ自分自身。 */
  rename(name: string): Staff {
    if (name === this.state.name) return this;
    return new Staff({ ...this.state, name });
  }

  /** 部署を変更した新しい Staff を返す。変わらなければ自分自身。 */
  changeDepartment(department: string): Staff {
    if (department === this.department) return this;
    return new Staff({ ...this.state, department });
  }

  /** 休みの形を変えた新しい Staff を返す。変わらなければ自分自身。 */
  changeDayOffStyle(style: DayOffStyle): Staff {
    if (this.hasDayOffStyle && style.equals(this.dayOffStyle)) return this;
    return new Staff({ ...this.state, dayOffStyle: style });
  }

  toPlain(): StaffPlain {
    const plain: StaffPlain = { id: this.state.id, name: this.state.name };
    if (this.state.department !== undefined) plain.department = this.state.department;
    if (this.state.dayOffStyle) plain.dayOffStyle = this.state.dayOffStyle.toPlain();
    if (this.state.tags && this.state.tags.length > 0) {
      plain.tags = EmojiTags.toPlain(this.state.tags);
    }
    if (this.state.affinities && this.state.affinities.length > 0) {
      plain.affinities = StaffAffinities.toPlain(this.state.affinities);
    }
    return plain;
  }

  static fromPlain(plain: StaffPlain): Staff {
    return new Staff({
      id: plain.id,
      name: plain.name,
      department: plain.department,
      dayOffStyle: plain.dayOffStyle ? DayOffStyle.fromPlain(plain.dayOffStyle) : undefined,
      tags: plain.tags?.length ? EmojiTags.fromPlain(plain.tags) : undefined,
      affinities: plain.affinities?.length
        ? StaffAffinities.fromPlain(plain.affinities)
        : undefined,
    });
  }
}
