/**
 * ShiftIntervalRule — 勤務間インターバルの「宣言的ルール」
 *
 * 2つのモードを持つ:
 *   - **ブロックリスト**: 「<from> の翌日は <forbiddenNextShiftNames> に入れない」
 *     例: 遅番の翌日は早番・中番に入れない
 *   - **アローリスト**: 「<from> の翌日は <allowedNextShiftNames> のみ」
 *     例: 準夜の翌日は深夜のみ
 *
 * from 側は単一名（fromShiftName）または複数名（fromShiftNames）で指定できる。
 * 複数名はカテゴリをまとめる用途（準夜/準夜リーダー/準夜変則3 → "準夜明け"）。
 *
 * 由来は勤務間インターバル（退勤して家に帰ってから次の勤務まで minRestHours 時間以上あける）
 * という法律の要請。minRestHours は判定には使わず、説明文に出すための根拠として保持する。
 *
 * 責務の分け方は ShiftLeaderRule / ShiftLeaderConstraint と同じ:
 *   - 入れていいかの判定（allowsNextDay）はこのルールが持つ
 *   - 勤務帯名 → 勤務帯ID の解決と違反への詰め替えは制約アダプタの仕事
 *
 * 不変。
 */

export type ShiftIntervalRuleState = {
  /** 一意キー（例: "late"）。制約種別 "shift-interval:late" になる */
  key: string;
  /** 前日の勤務帯名（単一）。fromShiftNames と排他 */
  fromShiftName?: string;
  /** 前日の勤務帯名（複数）。同じカテゴリの勤務帯をまとめる */
  fromShiftNames?: string[];
  /** その翌日に入れない勤務帯名（ブロックリスト）。allowedNextShiftNames と排他 */
  forbiddenNextShiftNames?: string[];
  /** その翌日に入れる勤務帯名（アローリスト。これ以外＋休み以外は禁止） */
  allowedNextShiftNames?: string[];
  /**
   * 根拠となる勤務間インターバル（時間）。既定 8。
   * 判定には使わない。説明文に出すためだけの値。
   */
  minRestHours?: number;
  /** 表示ラベル（例: "準夜明け"）。省略時は fromShiftName(s) の先頭 + "明け" */
  label?: string;
};

/** 勤務間インターバルの既定値（時間）。労働基準まわりの「8時間あける」に由来。 */
export const DEFAULT_MIN_REST_HOURS = 8;

export class ShiftIntervalRule {
  constructor(readonly state: ShiftIntervalRuleState) {}

  get key(): string {
    return this.state.key;
  }

  /** 前日の勤務帯名（複数対応。単一指定は1要素の配列として返す） */
  get fromShiftNames(): string[] {
    return this.state.fromShiftNames ?? (this.state.fromShiftName ? [this.state.fromShiftName] : []);
  }

  /** 後方互換: 前日の勤務帯名（先頭） */
  get fromShiftName(): string {
    return this.fromShiftNames[0] ?? "";
  }

  get forbiddenNextShiftNames(): string[] {
    return this.state.forbiddenNextShiftNames ?? [];
  }

  get allowedNextShiftNames(): string[] | undefined {
    return this.state.allowedNextShiftNames;
  }

  /** 根拠となる勤務間インターバル（時間）。既定 8。 */
  get minRestHours(): number {
    return this.state.minRestHours ?? DEFAULT_MIN_REST_HOURS;
  }

  /** 表示ラベル（例: "準夜明け"）。制約バーのキャプションに使う。 */
  get label(): string {
    return this.state.label ?? `${this.fromShiftName}明け`;
  }

  /**
   * 前日が prevShiftName の人を、翌日 nextShiftName に入れてよいか。
   *
   * 判定の単一の置き場。制約もサンプル生成器も同じここを呼ぶ。
   * 休み・未定・このルールと関係ない勤務帯は undefined ＝常に許可。
   */
  allowsNextDay(
    prevShiftName: string | undefined,
    nextShiftName: string | undefined
  ): boolean {
    if (prevShiftName === undefined) return true;
    if (!this.fromShiftNames.includes(prevShiftName)) return true;
    if (nextShiftName === undefined) return true;
    if (this.state.allowedNextShiftNames) {
      return this.state.allowedNextShiftNames.includes(nextShiftName);
    }
    return !this.forbiddenNextShiftNames.includes(nextShiftName);
  }

  /** このルールが名指ししている勤務帯名すべて（from + next の両側） */
  get allShiftNames(): string[] {
    const names = [...this.fromShiftNames];
    if (this.state.allowedNextShiftNames) {
      names.push(...this.state.allowedNextShiftNames);
    }
    if (this.state.forbiddenNextShiftNames) {
      names.push(...this.state.forbiddenNextShiftNames);
    }
    return names;
  }

  /** 根拠の1文（例: "帰宅から次の勤務まで8時間あける"）。 */
  get restReason(): string {
    return `帰宅から次の勤務まで${this.minRestHours}時間あける`;
  }

  /** 人が読める1文（制約バーのツールチップ・違反バブルで使う）。 */
  describe(): string {
    const from = this.fromShiftNames.join("・");
    if (this.state.allowedNextShiftNames) {
      return `${from}の翌日は${this.state.allowedNextShiftNames.join(
        "・"
      )}のみ（${this.restReason}）`;
    }
    return `${from}の翌日は${this.forbiddenNextShiftNames.join(
      "・"
    )}に入れない（${this.restReason}）`;
  }
}
