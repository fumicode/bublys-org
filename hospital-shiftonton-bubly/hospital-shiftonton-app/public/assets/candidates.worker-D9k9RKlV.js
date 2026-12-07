(function() {
  "use strict";
  class WorkingDay {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(year, month, day) {
      return new WorkingDay({ year, month, day });
    }
    /** key（"2026-06-01"）から復元する */
    static fromKey(key) {
      const [year, month, day] = key.split("-").map((s) => Number(s));
      return new WorkingDay({ year, month, day });
    }
    get year() {
      return this.state.year;
    }
    get month() {
      return this.state.month;
    }
    get day() {
      return this.state.day;
    }
    /**
     * 一意キー・ISO日付 "2026-06-01"（辞書順でソート可能）
     * 索引や比較で多用されるので、不変であることを利用して初回だけ組み立てる。
     *
     * 覚え書きは `#`（本当の非公開フィールド）に置く。普通のフィールドだと、`.key` を読んだ日と
     * 読んでいない日が、同じ日なのに深い比較（テストの toMatchObject / toEqual）で別物になる。
     */
    #cachedKey;
    get key() {
      if (this.#cachedKey === void 0) {
        const yyyy = String(this.state.year).padStart(4, "0");
        const mm = String(this.state.month).padStart(2, "0");
        const dd = String(this.state.day).padStart(2, "0");
        this.#cachedKey = `${yyyy}-${mm}-${dd}`;
      }
      return this.#cachedKey;
    }
    /** "6/1" のような短い表示 */
    get label() {
      return `${this.state.month}/${this.state.day}`;
    }
    /** 曜日 0=日 ... 6=土 */
    get weekday() {
      return this.toDate().getDay();
    }
    /** カレンダー演算用のローカル Date を返す */
    toDate() {
      return new Date(this.state.year, this.state.month - 1, this.state.day);
    }
    /** n 日後（負なら前）の日。月・年をまたいでも暦どおりに進む */
    addDays(n) {
      const d = new Date(this.state.year, this.state.month - 1, this.state.day + n);
      return WorkingDay.of(d.getFullYear(), d.getMonth() + 1, d.getDate());
    }
    /** other から何日後か（other より前なら負） */
    daysSince(other) {
      const utc = (w) => Date.UTC(w.year, w.month - 1, w.day, 12);
      return Math.round((utc(this) - utc(other)) / 864e5);
    }
    equals(other) {
      return this.key === other.key;
    }
    /** -1 / 0 / 1 */
    compareTo(other) {
      if (this.key < other.key)
        return -1;
      if (this.key > other.key)
        return 1;
      return 0;
    }
  }
  const CALENDAR_MONTH_WORDS = {
    unit: "月",
    previous: "前月",
    next: "翌月",
    previousEnd: "前月末"
  };
  const FOUR_WEEK_WORDS = {
    unit: "期",
    previous: "前の期",
    next: "次の期",
    previousEnd: "前の期の最終日"
  };
  const DAYS_BY_PERIOD = /* @__PURE__ */ new Map();
  class SchedulePeriod {
    /**
     * この期の全稼働日（起点日から順に）。
     * 制約チェックは何千回も呼ぶので、期ごとに作った WorkingDay を使い回す
     * （配列は呼び出し側が触れるよう毎回複製する）。
     */
    days() {
      let days = DAYS_BY_PERIOD.get(this.key);
      if (!days) {
        const start = this.start;
        days = Array.from({ length: this.length }, (_, i) => start.addDays(i));
        DAYS_BY_PERIOD.set(this.key, days);
      }
      return days.slice();
    }
    /** 最終日 */
    get end() {
      return this.start.addDays(this.length - 1);
    }
    /** その日がこの期に入るか */
    contains(day) {
      return this.start.compareTo(day) <= 0 && day.compareTo(this.end) <= 0;
    }
    /** その日の翌日からこの期が始まるか（＝その日で終わるものの直後に続くか） */
    startsRightAfter(day) {
      return this.start.equals(day.addDays(1));
    }
    equals(other) {
      return this.key === other.key;
    }
    /**
     * キー（{@link key}）から期に戻す。読めなければ undefined。
     * URL に期を載せるときに使う（"2026-06" / "four-week:2026-06-07"）。
     */
    static fromKey(key) {
      const month = /^(\d{4})-(\d{2})$/.exec(key);
      if (month) {
        const m = Number(month[2]);
        return m >= 1 && m <= 12 ? CalendarMonthPeriod.of(Number(month[1]), m) : void 0;
      }
      const fourWeek = /^four-week:(\d{4}-\d{2}-\d{2})$/.exec(key);
      if (fourWeek)
        return new FourWeekPeriod({ start: WorkingDay.fromKey(fourWeek[1]) });
      return void 0;
    }
    static fromPlain(plain) {
      switch (plain.kind) {
        case "calendar-month":
          return CalendarMonthPeriod.of(plain.year, plain.month);
        case "four-week":
          return new FourWeekPeriod({ start: new WorkingDay(plain.start) });
      }
    }
  }
  class CalendarMonthPeriod extends SchedulePeriod {
    state;
    kind = "calendar-month";
    constructor(state) {
      super();
      this.state = state;
    }
    static of(year, month) {
      return new CalendarMonthPeriod({ year, month });
    }
    get year() {
      return this.state.year;
    }
    /** 1-12 */
    get month() {
      return this.state.month;
    }
    get start() {
      return WorkingDay.of(this.state.year, this.state.month, 1);
    }
    /** "2026-06"（期を入れる前からある確定版の ID "店舗:2026-06" と同じ書式） */
    get key() {
      return `${this.state.year}-${String(this.state.month).padStart(2, "0")}`;
    }
    get length() {
      return new Date(this.state.year, this.state.month, 0).getDate();
    }
    previous() {
      return this.state.month === 1 ? CalendarMonthPeriod.of(this.state.year - 1, 12) : CalendarMonthPeriod.of(this.state.year, this.state.month - 1);
    }
    next() {
      return this.state.month === 12 ? CalendarMonthPeriod.of(this.state.year + 1, 1) : CalendarMonthPeriod.of(this.state.year, this.state.month + 1);
    }
    get label() {
      return `${this.state.year}年${this.state.month}月`;
    }
    get words() {
      return CALENDAR_MONTH_WORDS;
    }
    toPlain() {
      return { kind: "calendar-month", year: this.state.year, month: this.state.month };
    }
  }
  const FOUR_WEEK_PERIOD_DAYS = 28;
  class FourWeekPeriod extends SchedulePeriod {
    state;
    kind = "four-week";
    constructor(state) {
      super();
      this.state = state;
    }
    /**
     * 起算日から4週ずつ数えたとき、その日を含む期。
     * 起算日より前の日も、起算日から後ろへ4週ずつ戻って数える。
     */
    static containing(anchor, day) {
      const offset = day.daysSince(anchor);
      const index = Math.floor(offset / FOUR_WEEK_PERIOD_DAYS);
      return new FourWeekPeriod({ start: anchor.addDays(index * FOUR_WEEK_PERIOD_DAYS) });
    }
    get start() {
      return this.state.start;
    }
    /** "four-week:2026-06-07" */
    get key() {
      return `${this.kind}:${this.state.start.key}`;
    }
    get length() {
      return FOUR_WEEK_PERIOD_DAYS;
    }
    previous() {
      return new FourWeekPeriod({ start: this.state.start.addDays(-FOUR_WEEK_PERIOD_DAYS) });
    }
    next() {
      return new FourWeekPeriod({ start: this.state.start.addDays(FOUR_WEEK_PERIOD_DAYS) });
    }
    /** "2026/6/7〜7/4"（年をまたぐときは終わりにも年を付ける） */
    get label() {
      const s = this.start;
      const e = this.end;
      const endLabel = e.year === s.year ? e.label : `${e.year}/${e.label}`;
      return `${s.year}/${s.label}〜${endLabel}`;
    }
    get words() {
      return FOUR_WEEK_WORDS;
    }
    toPlain() {
      return { kind: "four-week", start: this.state.start.state };
    }
  }
  function periodFieldsOf(period) {
    if (period instanceof CalendarMonthPeriod) {
      return { year: period.year, month: period.month };
    }
    return { period: period.toPlain() };
  }
  function periodFromFields(fields) {
    if (fields.period)
      return SchedulePeriod.fromPlain(fields.period);
    return CalendarMonthPeriod.of(fields.year, fields.month);
  }
  class DayOffStyle {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 分散型（既定） */
    static spread() {
      return new DayOffStyle({ kind: "spread" });
    }
    /** 連休型。maxRun を省略すると全体の連勤上限まで続けてよい */
    static clustered(maxRun) {
      return new DayOffStyle(maxRun === void 0 ? { kind: "clustered" } : { kind: "clustered", maxRun });
    }
    /** 何も決めていない人の形 */
    static DEFAULT = DayOffStyle.spread();
    get isClustered() {
      return this.state.kind === "clustered";
    }
    /** 連休型の連勤の目標（分散型・目標なしは undefined） */
    get maxRun() {
      return this.state.kind === "clustered" ? this.state.maxRun : void 0;
    }
    /**
     * 休みを置くとき、続けて出勤させてよい日数。目標と全体の上限の小さい方。
     * 分散型・目標なしは全体の上限そのもの。
     */
    runLimitWithin(maxConsecutiveWorkdays) {
      const target = this.maxRun;
      return target === void 0 ? maxConsecutiveWorkdays : Math.max(1, Math.min(target, maxConsecutiveWorkdays));
    }
    /** 表示名（例: 「分散型」「連休型（4連まで）」） */
    get label() {
      if (!this.isClustered)
        return "分散型";
      return this.maxRun === void 0 ? "連休型" : `連休型（${this.maxRun}連まで）`;
    }
    equals(other) {
      return this.state.kind === other.state.kind && this.maxRun === other.maxRun;
    }
    toPlain() {
      return { ...this.state };
    }
    static fromPlain(plain) {
      return plain.kind === "clustered" ? DayOffStyle.clustered(plain.maxRun) : DayOffStyle.spread();
    }
  }
  class EmojiTag {
    state;
    constructor(state) {
      this.state = state;
    }
    get emoji() {
      return this.state.emoji;
    }
    get label() {
      return this.state.label || void 0;
    }
    /** ラベルを変えた新しいタグを返す。空文字はラベルなし。変わらなければ自分自身。 */
    withLabel(label) {
      const next = label || void 0;
      if (next === this.label)
        return this;
      return new EmojiTag({ emoji: this.state.emoji, ...next ? { label: next } : {} });
    }
    /** 同じ絵文字か（ラベルは見ない。重複判定に使う） */
    sameEmoji(other) {
      return this.state.emoji === other.state.emoji;
    }
    toPlain() {
      const plain = { emoji: this.state.emoji };
      if (this.state.label)
        plain.label = this.state.label;
      return plain;
    }
    static fromPlain(plain) {
      return new EmojiTag({ ...plain });
    }
  }
  const EmojiTags = {
    /** タグを末尾に追加。同じ絵文字が既にあれば何もしない */
    add(tags, tag) {
      if (tags.some((t) => t.sameEmoji(tag)))
        return [...tags];
      return [...tags, tag];
    },
    /** 指定の絵文字のタグを外す */
    remove(tags, emoji) {
      return tags.filter((t) => t.emoji !== emoji);
    },
    /** 指定の絵文字のタグのラベルを変える */
    updateLabel(tags, emoji, label) {
      return tags.map((t) => t.emoji === emoji ? t.withLabel(label) : t);
    },
    toPlain(tags) {
      return tags.map((t) => t.toPlain());
    },
    fromPlain(plain) {
      return plain?.map(EmojiTag.fromPlain) ?? [];
    }
  };
  class Staff {
    state;
    constructor(state) {
      this.state = state;
    }
    get id() {
      return this.state.id;
    }
    get name() {
      return this.state.name;
    }
    /** 所属部署。未設定のスタッフは空文字列 */
    get department() {
      return this.state.department ?? "";
    }
    /** 休みの形を決めているか（決めていなければ分散型として扱う） */
    get hasDayOffStyle() {
      return this.state.dayOffStyle !== void 0;
    }
    /** 休みの形。未設定は分散型 */
    get dayOffStyle() {
      return this.state.dayOffStyle ?? DayOffStyle.DEFAULT;
    }
    /** 絵文字タグ。未設定は空 */
    get tags() {
      return this.state.tags ?? [];
    }
    /** タグを追加した新しい Staff を返す。同じ絵文字が既にあれば何もしない。 */
    addTag(tag) {
      const next = EmojiTags.add(this.tags, tag);
      if (next.length === this.tags.length)
        return this;
      return new Staff({ ...this.state, tags: next });
    }
    /** タグを外した新しい Staff を返す。 */
    removeTag(emoji) {
      const next = EmojiTags.remove(this.tags, emoji);
      if (next.length === this.tags.length)
        return this;
      return new Staff({ ...this.state, tags: next.length > 0 ? next : void 0 });
    }
    /** タグのラベルを変えた新しい Staff を返す。 */
    updateTagLabel(emoji, label) {
      const next = EmojiTags.updateLabel(this.tags, emoji, label);
      return new Staff({ ...this.state, tags: next });
    }
    /** 名前を変更した新しい Staff を返す。変わらなければ自分自身。 */
    rename(name) {
      if (name === this.state.name)
        return this;
      return new Staff({ ...this.state, name });
    }
    /** 部署を変更した新しい Staff を返す。変わらなければ自分自身。 */
    changeDepartment(department) {
      if (department === this.department)
        return this;
      return new Staff({ ...this.state, department });
    }
    /** 休みの形を変えた新しい Staff を返す。変わらなければ自分自身。 */
    changeDayOffStyle(style) {
      if (this.hasDayOffStyle && style.equals(this.dayOffStyle))
        return this;
      return new Staff({ ...this.state, dayOffStyle: style });
    }
    toPlain() {
      const plain = { id: this.state.id, name: this.state.name };
      if (this.state.department !== void 0)
        plain.department = this.state.department;
      if (this.state.dayOffStyle)
        plain.dayOffStyle = this.state.dayOffStyle.toPlain();
      if (this.state.tags && this.state.tags.length > 0) {
        plain.tags = EmojiTags.toPlain(this.state.tags);
      }
      return plain;
    }
    static fromPlain(plain) {
      return new Staff({
        id: plain.id,
        name: plain.name,
        department: plain.department,
        dayOffStyle: plain.dayOffStyle ? DayOffStyle.fromPlain(plain.dayOffStyle) : void 0,
        tags: plain.tags?.length ? EmojiTags.fromPlain(plain.tags) : void 0
      });
    }
  }
  class WorkingStaffMember {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 名簿の人をメンバーにする（実体は名簿側にある） */
    static ofRoster(staffId) {
      return new WorkingStaffMember({ staffId });
    }
    /** この勤務表の中だけの臨時の人をメンバーにする（実体を抱える） */
    static temporary(staff) {
      return new WorkingStaffMember({ staffId: staff.id, staff });
    }
    // ========== 可能勤務帯 ==========
    /** この勤務表で入れる勤務帯を絞っているか（絞っていなければ全部入れる） */
    get hasShiftLimit() {
      return this.state.allowedShiftIds !== void 0;
    }
    /** 絞っている勤務帯ID（絞っていなければ undefined＝全部入れる） */
    get allowedShiftIds() {
      return this.state.allowedShiftIds;
    }
    /** その勤務帯に入れるか。絞っていなければ何にでも入れる */
    isAllowed(shiftId) {
      return this.state.allowedShiftIds?.includes(shiftId) ?? true;
    }
    /**
     * その勤務帯の可否を反転した新しいメンバーを返す。不変。
     *
     * まだ絞っていない人を1つ外すときのために、勤務帯の全体集合を受け取る
     * （「全部入れる」から「これ以外」へ書き下すのに要る）。
     */
    toggleShift(shiftId, allShiftIds) {
      const current = this.state.allowedShiftIds ?? [...allShiftIds];
      const next = current.includes(shiftId) ? current.filter((id) => id !== shiftId) : [...current, shiftId];
      return new WorkingStaffMember({ ...this.state, allowedShiftIds: next });
    }
    /**
     * その勤務帯を入れるようにした新しいメンバーを返す。不変。
     * 絞っていない人（＝全部入れる）はそのまま返す。勤務帯が増えたときに使う。
     */
    allowShift(shiftId) {
      const current = this.state.allowedShiftIds;
      if (current === void 0 || current.includes(shiftId))
        return this;
      return new WorkingStaffMember({
        ...this.state,
        allowedShiftIds: [...current, shiftId]
      });
    }
    /** 絞りを外して「どの勤務帯にも入れる」に戻した新しいメンバーを返す。不変。 */
    allowAllShifts() {
      if (!this.hasShiftLimit)
        return this;
      return new WorkingStaffMember({ ...this.state, allowedShiftIds: void 0 });
    }
    // ========== 休みの形 ==========
    /** この勤務表で休みの形を上書きしているか */
    get hasDayOffStyleOverride() {
      return this.state.dayOffStyle !== void 0;
    }
    /** 上書きしている休みの形（していなければ undefined） */
    get dayOffStyleOverride() {
      return this.state.dayOffStyle;
    }
    /**
     * この勤務表で使う休みの形。上書きがあればそれ、無ければその人の既定値。
     * 実体が引けない人（staff が undefined）は分散型。
     */
    dayOffStyleOf(staff) {
      return this.state.dayOffStyle ?? staff?.dayOffStyle ?? DayOffStyle.DEFAULT;
    }
    /**
     * 休みの形を上書きした新しいメンバーを返す。undefined で上書きを外す（既定値に戻す）。不変。
     */
    overrideDayOffStyle(style) {
      const current = this.state.dayOffStyle;
      if (style === void 0) {
        if (current === void 0)
          return this;
        return new WorkingStaffMember({ ...this.state, dayOffStyle: void 0 });
      }
      if (current && current.equals(style))
        return this;
      return new WorkingStaffMember({ ...this.state, dayOffStyle: style });
    }
    // ========== サブ番号 ==========
    get subNumber() {
      return this.state.subNumber;
    }
    withSubNumber(subNumber) {
      if (this.state.subNumber === subNumber)
        return this;
      return new WorkingStaffMember({ ...this.state, subNumber });
    }
    get staffId() {
      return this.state.staffId;
    }
    /** この勤務表の中だけで足した人か（＝実体を抱えているか） */
    get isTemporary() {
      return this.state.staff !== void 0;
    }
    /**
     * 抱えている実体（名簿の人は undefined）。
     * id は staffId を正として被せ直す（同一性の出所を1つにする）。
     */
    get staff() {
      const staff = this.state.staff;
      return staff && staff.id !== this.state.staffId ? new Staff({ ...staff.state, id: this.state.staffId }) : staff;
    }
    /**
     * このメンバーの実体を解く。臨時の人は自分が抱えているもの、名簿の人は名簿から。
     * 名簿から引けなければ undefined（行にできないので、呼び出し側が落とす）。
     */
    resolve(fromRoster) {
      return this.staff ?? fromRoster(this.state.staffId);
    }
    /**
     * 抱えている実体を変換した新しいメンバーを返す。不変。
     * 名簿の人には効かない（実体が名簿側にあるので、ここからは触れない）。
     */
    mapStaff(fn) {
      const staff = this.staff;
      if (!staff)
        return this;
      const next = fn(staff);
      if (next === staff)
        return this;
      return new WorkingStaffMember({ ...this.state, staff: next });
    }
    toPlain() {
      const plain = { staffId: this.state.staffId };
      if (this.state.staff)
        plain.staff = this.state.staff.toPlain();
      if (this.state.allowedShiftIds) {
        plain.allowedShiftIds = [...this.state.allowedShiftIds];
      }
      if (this.state.dayOffStyle)
        plain.dayOffStyle = this.state.dayOffStyle.toPlain();
      if (this.state.subNumber !== void 0)
        plain.subNumber = this.state.subNumber;
      return plain;
    }
    static fromPlain(plain) {
      return new WorkingStaffMember({
        staffId: plain.staffId,
        staff: plain.staff ? Staff.fromPlain(plain.staff) : void 0,
        allowedShiftIds: plain.allowedShiftIds ? [...plain.allowedShiftIds] : void 0,
        dayOffStyle: plain.dayOffStyle ? DayOffStyle.fromPlain(plain.dayOffStyle) : void 0,
        subNumber: plain.subNumber
      });
    }
  }
  class WorkingStaffGroup {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 名簿から来た人だけで群を作る（勤務表が生まれるとき＝焼き付けたメンバーそのまま） */
    static ofRoster(id, staffIds) {
      return new WorkingStaffGroup({
        id,
        members: staffIds.map((staffId) => WorkingStaffMember.ofRoster(staffId))
      });
    }
    get id() {
      return this.state.id;
    }
    /** 働く人たち（並び順のまま） */
    get members() {
      return this.state.members;
    }
    /** 働く人のID一覧（並び順のまま） */
    staffIds() {
      return this.state.members.map((m) => m.staffId);
    }
    /** その人がこの勤務表で働くか */
    has(staffId) {
      return this.state.members.some((m) => m.staffId === staffId);
    }
    /** その人がこの勤務表の中だけで足した臨時の人か */
    isTemporary(staffId) {
      return this.memberOf(staffId)?.isTemporary ?? false;
    }
    // ========== 可能勤務帯 ==========
    /**
     * その人がこの勤務表で入れる勤務帯ID（絞っていなければ undefined＝全部入れる）。
     * メンバーでない人も undefined を返すので、可否は {@link isAllowed} で聞くこと。
     */
    allowedShiftIdsOf(staffId) {
      return this.memberOf(staffId)?.allowedShiftIds;
    }
    /** その人がその勤務帯に入れるか。メンバーでなければ入れない */
    isAllowed(staffId, shiftId) {
      return this.memberOf(staffId)?.isAllowed(shiftId) ?? false;
    }
    /**
     * その人のその勤務帯の可否を反転した新しい群を返す。不変。
     * 勤務帯の全体集合が要るのは、まだ絞っていない人から1つ外すとき
     * （「全部入れる」を「これ以外」に書き下すため）。
     */
    toggleShift(staffId, shiftId, allShiftIds) {
      return this.mapMember(staffId, (m) => m.toggleShift(shiftId, allShiftIds));
    }
    /**
     * 全員がその勤務帯に入れるようにした新しい群を返す。不変。
     * 勤務帯を1つ増やしたときに使う（絞っていない人は元から入れるので変わらない）。
     */
    allowShiftForAll(shiftId) {
      const members = this.state.members.map((m) => m.allowShift(shiftId));
      if (members.every((m, i) => m === this.state.members[i]))
        return this;
      return new WorkingStaffGroup({ ...this.state, members });
    }
    /**
     * その人がこの勤務表で使う休みの形（上書きがあればそれ、無ければその人の既定値）。
     * メンバーでなければその人の既定値。
     */
    dayOffStyleOf(staffId, staff) {
      const member = this.memberOf(staffId);
      return member ? member.dayOffStyleOf(staff) : staff?.dayOffStyle ?? DayOffStyle.DEFAULT;
    }
    /** その人がこの勤務表で休みの形を上書きしているか */
    hasDayOffStyleOverride(staffId) {
      return this.memberOf(staffId)?.hasDayOffStyleOverride ?? false;
    }
    /** その人の休みの形をこの勤務表だけ上書きした新しい群を返す。undefined で既定値に戻す。不変。 */
    overrideDayOffStyle(staffId, style) {
      return this.mapMember(staffId, (m) => m.overrideDayOffStyle(style));
    }
    /** 臨時の人たち（実体はメンバーが抱えている） */
    temporaryStaff() {
      return this.state.members.map((m) => m.staff).filter((staff) => staff !== void 0);
    }
    /**
     * 勤務表の行（並び順つきのスタッフ）を解く。
     *
     * 名簿メンバーの実体はこの群には無いので、世界に焼き付いた名簿（roster）から引く。
     * 引けなかった名簿メンバーは行に出せないので落とす（この群を後から作った勤務表など、
     * 焼き付けと群がずれている場合にだけ起こる）。臨時メンバーは実体を抱えているので常に出る。
     */
    resolve(roster) {
      const byId = new Map(roster.map((s) => [s.id, s]));
      return this.state.members.map((m) => m.resolve((staffId) => byId.get(staffId))).filter((staff) => staff !== void 0);
    }
    /** 名簿の人を末尾に加えた新しい群を返す。既に居れば何もしない。不変。 */
    addRoster(staffId) {
      return this.withMember(staffId, WorkingStaffMember.ofRoster(staffId));
    }
    /** 臨時の人を末尾に加えた新しい群を返す。ID が衝突する人が居れば何もしない。不変。 */
    addTemporary(staff) {
      return this.withMember(staff.id, WorkingStaffMember.temporary(staff));
    }
    /**
     * その人をこの勤務表から外した新しい群を返す。不変。
     *
     * 名簿の人を外しても名簿は動かない（この勤務表で働かないだけ）。
     * 臨時の人を外すと、実体ごと消える（名簿には元から載っていない）。
     */
    remove(staffId) {
      return new WorkingStaffGroup({
        ...this.state,
        members: this.state.members.filter((m) => m.staffId !== staffId)
      });
    }
    /** その人を指定位置へ動かした新しい群を返す（＝行の並び替え）。不変。 */
    move(staffId, toIndex) {
      const from = this.state.members.findIndex((m) => m.staffId === staffId);
      if (from < 0)
        return this;
      const to = Math.max(0, Math.min(this.state.members.length - 1, toIndex));
      if (to === from)
        return this;
      const members = [...this.state.members];
      const [moved] = members.splice(from, 1);
      members.splice(to, 0, moved);
      return new WorkingStaffGroup({ ...this.state, members });
    }
    /** 臨時の人の名前を変えた新しい群を返す。名簿の人には効かない。不変。 */
    renameTemporary(staffId, name) {
      return this.mapMember(staffId, (m) => m.mapStaff((staff) => staff.rename(name)));
    }
    /** 臨時の人の部署を変えた新しい群を返す。名簿の人には効かない。不変。 */
    changeTemporaryDepartment(staffId, department) {
      return this.mapMember(staffId, (m) => m.mapStaff((staff) => staff.changeDepartment(department)));
    }
    /** その人のメンバー（この勤務表で働かない人は undefined） */
    memberOf(staffId) {
      return this.state.members.find((m) => m.staffId === staffId);
    }
    setSubNumber(staffId, subNumber) {
      return this.mapMember(staffId, (m) => m.withSubNumber(subNumber));
    }
    setAllowedShifts(staffId, shiftIds) {
      return this.mapMember(staffId, (m) => new WorkingStaffMember({ ...m.state, allowedShiftIds: [...shiftIds] }));
    }
    withMember(staffId, member) {
      if (this.has(staffId))
        return this;
      return new WorkingStaffGroup({
        ...this.state,
        members: [...this.state.members, member]
      });
    }
    mapMember(staffId, fn) {
      const current = this.memberOf(staffId);
      if (!current)
        return this;
      const next = fn(current);
      if (next === current)
        return this;
      return new WorkingStaffGroup({
        ...this.state,
        members: this.state.members.map((m) => m.staffId === staffId ? next : m)
      });
    }
    // ========== シリアライズ ==========
    toPlain() {
      return {
        id: this.state.id,
        members: this.state.members.map((m) => m.toPlain())
      };
    }
    static fromPlain(plain) {
      return new WorkingStaffGroup({
        id: plain.id,
        members: plain.members.map((m) => WorkingStaffMember.fromPlain(m))
      });
    }
  }
  class WorkShift {
    state;
    constructor(state) {
      this.state = state;
    }
    /**
     * 勤務帯を作る。開始時刻は時・分で指定する（分は省略可・デフォルト0）。
     * 例: WorkShift.of("early", "早番", { hour: 7 })                          // 7:00
     *     WorkShift.of("mid",   "中番", { hour: 9, minute: 30 })              // 9:30
     *     WorkShift.of("early", "早番", { hour: 7 }, { aliases: ["hayaban"] }) // 別名つき
     */
    static of(id, name, start, opts) {
      return new WorkShift({
        id,
        name,
        startMinute: start.hour * 60 + (start.minute ?? 0),
        shortName: opts?.shortName,
        aliases: opts?.aliases
      });
    }
    get id() {
      return this.state.id;
    }
    get name() {
      return this.state.name;
    }
    /** セルに表示する短縮名。未設定なら undefined（開始時刻の「時」で表示する） */
    get shortName() {
      return this.state.shortName;
    }
    /** 入力用の別名（ローマ字読みなど）。未設定なら空配列。 */
    get aliases() {
      return this.state.aliases ?? [];
    }
    /** 開始時刻（0:00 からの通算分） */
    get startMinute() {
      return this.state.startMinute;
    }
    get startHour() {
      return Math.floor(this.state.startMinute / 60);
    }
    get startMinuteOfHour() {
      return this.state.startMinute % 60;
    }
    /** 開始時刻を時・分で返す */
    get start() {
      return { hour: this.startHour, minute: this.startMinuteOfHour };
    }
    /** "7:00" / "9:30" のような開始時刻表示 */
    get startTimeLabel() {
      return `${this.startHour}:${String(this.startMinuteOfHour).padStart(2, "0")}`;
    }
    /** 名前を変更した新しい WorkShift を返す */
    rename(name) {
      return new WorkShift({ ...this.state, name });
    }
    /** 開始時刻を変更した新しい WorkShift を返す（時・分指定、分は省略可） */
    changeStart(start) {
      return new WorkShift({
        ...this.state,
        startMinute: start.hour * 60 + (start.minute ?? 0)
      });
    }
  }
  class DutyType {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(id, name, shortName, opts) {
      return new DutyType({
        id,
        name,
        shortName,
        startMinute: opts.start != null ? opts.start.hour * 60 + (opts.start.minute ?? 0) : void 0,
        endMinute: opts.end != null ? opts.end.hour * 60 + (opts.end.minute ?? 0) : void 0,
        present: opts.present,
        tallyContributions: opts.tallyContributions ?? [],
        aliases: opts.aliases
      });
    }
    get id() {
      return this.state.id;
    }
    get name() {
      return this.state.name;
    }
    get shortName() {
      return this.state.shortName;
    }
    // ── 時間帯 ──
    get startMinute() {
      return this.state.startMinute;
    }
    get startHour() {
      return this.state.startMinute != null ? Math.floor(this.state.startMinute / 60) : void 0;
    }
    get startMinuteOfHour() {
      return this.state.startMinute != null ? this.state.startMinute % 60 : void 0;
    }
    get endMinute() {
      return this.state.endMinute;
    }
    get endHour() {
      return this.state.endMinute != null ? Math.floor(this.state.endMinute / 60) : void 0;
    }
    get endMinuteOfHour() {
      return this.state.endMinute != null ? this.state.endMinute % 60 : void 0;
    }
    /** "8:30" のような開始時刻表示。未設定なら undefined */
    get startTimeLabel() {
      return this.startHour != null && this.startMinuteOfHour != null ? `${this.startHour}:${String(this.startMinuteOfHour).padStart(2, "0")}` : void 0;
    }
    /** "16:45" のような終了時刻表示。未設定なら undefined */
    get endTimeLabel() {
      return this.endHour != null && this.endMinuteOfHour != null ? `${this.endHour}:${String(this.endMinuteOfHour).padStart(2, "0")}` : void 0;
    }
    /** "8:30〜16:45" のような時間帯表示 */
    get timeRangeLabel() {
      if (this.startTimeLabel == null)
        return void 0;
      return this.endTimeLabel != null ? `${this.startTimeLabel}〜${this.endTimeLabel}` : `${this.startTimeLabel}〜`;
    }
    // ── 在席性 ──
    get present() {
      return this.state.present;
    }
    // ── 集計 ──
    get tallyContributions() {
      return this.state.tallyContributions;
    }
    /** 1日分の勤務区分か（半日型＝寄与量が 1 未満のものを含む場合は false） */
    get isFullDay() {
      return this.state.tallyContributions.every((c) => c.weight >= 1);
    }
    /** 入力用の別名 */
    get aliases() {
      return this.state.aliases ?? [];
    }
    // ── 更新 ──
    rename(name) {
      return new DutyType({ ...this.state, name });
    }
    changeShortName(shortName) {
      return new DutyType({ ...this.state, shortName });
    }
    changeStart(start) {
      return new DutyType({
        ...this.state,
        startMinute: start != null ? start.hour * 60 + (start.minute ?? 0) : void 0
      });
    }
    changeEnd(end) {
      return new DutyType({
        ...this.state,
        endMinute: end != null ? end.hour * 60 + (end.minute ?? 0) : void 0
      });
    }
    changePresent(present) {
      return new DutyType({ ...this.state, present });
    }
    changeTallyContributions(tallyContributions) {
      return new DutyType({ ...this.state, tallyContributions });
    }
  }
  class DutyTypeSet {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(id, types) {
      return new DutyTypeSet({ id, types: [...types] });
    }
    get id() {
      return this.state.id;
    }
    get types() {
      return this.state.types;
    }
    findById(id) {
      return this.state.types.find((t) => t.id === id);
    }
    /** shortName で検索（Excel 記号の解決に使う） */
    findByShortName(shortName) {
      return this.state.types.find((t) => t.shortName === shortName);
    }
    /** 在席する勤務区分だけ返す（勤務帯の選択肢に使う） */
    presentTypes() {
      return this.state.types.filter((t) => t.present);
    }
    /** 不在の勤務区分だけ返す（休暇・不在勤務の選択肢に使う） */
    absentTypes() {
      return this.state.types.filter((t) => !t.present);
    }
    // ── 更新 ──
    addType(type) {
      return new DutyTypeSet({ ...this.state, types: [...this.state.types, type] });
    }
    remove(typeId) {
      return new DutyTypeSet({
        ...this.state,
        types: this.state.types.filter((t) => t.id !== typeId)
      });
    }
    /** id を差し替えた新しいセットを返す。グローバル→勤務表コピー用 */
    withId(newId) {
      return new DutyTypeSet({ id: newId, types: [...this.state.types] });
    }
    mapType(id, fn) {
      return new DutyTypeSet({
        ...this.state,
        types: this.state.types.map((t) => t.id === id ? fn(t) : t)
      });
    }
    rename(typeId, name) {
      return this.mapType(typeId, (t) => t.rename(name));
    }
    changeShortName(typeId, shortName) {
      return this.mapType(typeId, (t) => t.changeShortName(shortName));
    }
    changeStart(typeId, start) {
      return this.mapType(typeId, (t) => t.changeStart(start));
    }
    changeEnd(typeId, end) {
      return this.mapType(typeId, (t) => t.changeEnd(end));
    }
    changePresent(typeId, present) {
      return this.mapType(typeId, (t) => t.changePresent(present));
    }
    changeTallyContributions(typeId, contributions) {
      return this.mapType(typeId, (t) => t.changeTallyContributions(contributions));
    }
    // ── シリアライズ ──
    toPlain() {
      return {
        id: this.state.id,
        types: this.state.types.map((t) => t.state)
      };
    }
    static fromPlain(plain) {
      return new DutyTypeSet({
        id: plain.id,
        types: plain.types.map((t) => new DutyType(t))
      });
    }
  }
  const GOV_TALLY = {
    WEEKLY_REST: "週",
    HOLIDAY_SUBSTITUTE: "祝・代",
    ANNUAL_LEAVE: "年休"
  };
  function tally(category, weight = 1, countsTowardTotal = true) {
    return countsTowardTotal ? { category, weight } : { category, weight, countsTowardTotal: false };
  }
  function createGovernmentDutyTypeSet(id) {
    return DutyTypeSet.of(id, [
      // ── 勤務系（職場にいる） ──
      DutyType.of("shift-A", "A勤務", "A", {
        present: true,
        start: { hour: 8, minute: 0 },
        end: { hour: 16, minute: 45 }
      }),
      DutyType.of("shift-B", "B勤務", "B", {
        present: true,
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 }
      }),
      DutyType.of("shift-E", "E勤務", "E", {
        present: true,
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 }
      }),
      DutyType.of("shift-H", "H勤務", "H", {
        present: true,
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 },
        tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)]
      }),
      DutyType.of("shift-h", "h勤務", "h", {
        present: true,
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 },
        tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)]
      }),
      // 会計年度任用（時短勤務帯）
      DutyType.of("shift-①", "①勤務", "①", {
        present: true,
        start: { hour: 8, minute: 30 },
        end: { hour: 15, minute: 30 }
      }),
      DutyType.of("shift-②", "②勤務", "②", {
        present: true,
        start: { hour: 9, minute: 0 },
        end: { hour: 16, minute: 0 }
      }),
      DutyType.of("shift-③", "③勤務", "③", {
        present: true,
        start: { hour: 10, minute: 15 },
        end: { hour: 17, minute: 15 }
      }),
      DutyType.of("shift-④", "④勤務", "④", {
        present: true,
        start: { hour: 10, minute: 0 }
      }),
      DutyType.of("shift-⑤", "⑤勤務", "⑤", {
        present: true,
        start: { hour: 10, minute: 30 }
      }),
      DutyType.of("shift-⑥", "⑥勤務", "⑥", {
        present: true,
        start: { hour: 9, minute: 0 },
        end: { hour: 16, minute: 0 }
      }),
      DutyType.of("shift-⑦", "⑦勤務", "⑦", {
        present: true,
        start: { hour: 10, minute: 0 },
        end: { hour: 17, minute: 0 }
      }),
      // ── 不在勤務系（業務だが職場にいない） ──
      DutyType.of("training", "研修", "研", { present: false }),
      DutyType.of("business-trip", "出張", "出", { present: false }),
      // ── 休暇系（全日） ──
      DutyType.of("weekly", "週休", "週", {
        present: false,
        tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)]
      }),
      DutyType.of("holiday", "祝日", "祝", {
        present: false,
        tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)]
      }),
      DutyType.of("annual-leave", "年次有給休暇", "年", {
        present: false,
        tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 1, false)]
      }),
      DutyType.of("substitute", "代休", "代", {
        present: false,
        tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)]
      }),
      DutyType.of("exchange", "振替休日", "振", {
        present: false
      }),
      DutyType.of("summer-leave", "夏季休暇", "夏", {
        present: false
      }),
      DutyType.of("care-leave", "介護休暇", "介護", {
        present: false
      }),
      DutyType.of("special-leave", "特別休暇", "特休", {
        present: false
      }),
      // ── 休暇系（半日） ──
      DutyType.of("am-annual-leave", "AM年休", "AM年", {
        present: false,
        tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)]
      }),
      DutyType.of("pm-annual-leave", "PM年休", "PM年", {
        present: false,
        tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)]
      }),
      DutyType.of("am-exchange", "AM振替", "AM振", {
        present: false
      }),
      DutyType.of("pm-exchange", "PM振替", "PM振", {
        present: false
      })
    ]);
  }
  function tallyCategories(dutyTypes) {
    const seen = /* @__PURE__ */ new Map();
    const categories = [];
    for (const dt of dutyTypes) {
      for (const c of dt.tallyContributions) {
        if (!seen.has(c.category)) {
          const cat = {
            name: c.category,
            countsTowardTotal: c.countsTowardTotal !== false
          };
          seen.set(c.category, cat);
          categories.push(cat);
        }
      }
    }
    return categories;
  }
  function hasTotalColumn(categories) {
    return categories.some((c) => c.countsTowardTotal);
  }
  function buildLookup(dutyTypes) {
    const byId = /* @__PURE__ */ new Map();
    const byShortName = /* @__PURE__ */ new Map();
    for (const dt of dutyTypes) {
      byId.set(dt.id, dt);
      byShortName.set(dt.shortName, dt);
    }
    return { byId, byShortName };
  }
  function resolveDutyType(shiftId, dayOffReason, isDayOff, lookup) {
    if (shiftId)
      return lookup.byId.get(shiftId);
    if (isDayOff && dayOffReason)
      return lookup.byShortName.get(dayOffReason);
    return void 0;
  }
  function tallyForStaff(schedule, staffId, lookup, totalCategories) {
    const totals = /* @__PURE__ */ new Map();
    for (const a of schedule.assignmentsForStaff(staffId)) {
      const dt = resolveDutyType(a.shiftId, a.dayOffReason, a.isDayOff, lookup);
      if (!dt)
        continue;
      for (const c of dt.tallyContributions) {
        totals.set(c.category, (totals.get(c.category) ?? 0) + c.weight);
      }
    }
    let total = 0;
    for (const [cat, val] of totals) {
      if (totalCategories.has(cat))
        total += val;
    }
    return { staffId, byCategory: totals, total };
  }
  function computeDutyTally(schedule, staffIds, dutyTypes, categories) {
    const lookup = buildLookup(dutyTypes);
    const cats = tallyCategories(dutyTypes);
    const totalCats = new Set(cats.filter((c) => c.countsTowardTotal).map((c) => c.name));
    return staffIds.map((staffId) => tallyForStaff(schedule, staffId, lookup, totalCats));
  }
  const DAY_OFF = "day-off";
  class ShiftAssignment {
    state;
    constructor(state) {
      this.state = state;
    }
    get staffId() {
      return this.state.staffId;
    }
    get day() {
      return this.state.day;
    }
    /** 勤務帯ID | DAY_OFF(休み) | null(未定) */
    get shift() {
      return this.state.shift;
    }
    /** 休みかどうか */
    get isDayOff() {
      return this.state.shift === DAY_OFF;
    }
    /** 休みの種別（shift が DAY_OFF のときだけ意味を持つ） */
    get dayOffReason() {
      return this.state.dayOffReason;
    }
    /** 未定（まだ決まっていない）かどうか */
    get isUndecided() {
      return this.state.shift === null;
    }
    /** いずれかの勤務帯で出勤予定かどうか */
    get isWorking() {
      return typeof this.state.shift === "string" && this.state.shift !== DAY_OFF;
    }
    /** 出勤のときの勤務帯ID（休み・未定なら undefined） */
    get shiftId() {
      return this.isWorking ? this.state.shift : void 0;
    }
    toPlain() {
      return {
        staffId: this.state.staffId,
        day: this.state.day.state,
        shift: this.state.shift,
        ...this.state.dayOffReason ? { dayOffReason: this.state.dayOffReason } : {}
      };
    }
    static fromPlain(plain) {
      return new ShiftAssignment({
        staffId: plain.staffId,
        day: new WorkingDay(plain.day),
        shift: plain.shift,
        ...plain.dayOffReason ? { dayOffReason: plain.dayOffReason } : {}
      });
    }
  }
  const cloneByDay$1 = (byDay) => {
    const out = {};
    for (const [dayKey, byName] of Object.entries(byDay))
      out[dayKey] = { ...byName };
    return out;
  };
  class RequiredStaffing {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 何も設定されていない必要スタッフ数 */
    static empty() {
      return new RequiredStaffing({ byDay: {} });
    }
    /** 指定の稼働日すべてに、同じ必要人数（勤務帯名→人数）を設定する */
    static uniform(days, byName) {
      const byDay = {};
      for (const day of days)
        byDay[day.key] = { ...byName };
      return new RequiredStaffing({ byDay });
    }
    /** その稼働日・その勤務帯名の必要人数（未設定は0） */
    requiredFor(day, shiftName) {
      return this.state.byDay[day.key]?.[shiftName] ?? 0;
    }
    /** その稼働日の必要人数（勤務帯名→人数）。未設定は空 */
    requiredOn(day) {
      return this.state.byDay[day.key] ?? {};
    }
    /**
     * その稼働日・その勤務帯名の必要人数を設定した新インスタンスを返す。不変。
     * count <= 0 ならその設定を取り除く。
     */
    setRequired(day, shiftName, count) {
      return this.setRequiredForDays([day], shiftName, count);
    }
    /**
     * 複数の稼働日に、その勤務帯名の必要人数をまとめて設定した新インスタンスを返す。不変。
     * count <= 0 ならその設定を取り除く。「全日に一括設定」などに使う。
     */
    setRequiredForDays(days, shiftName, count) {
      const byDay = cloneByDay$1(this.state.byDay);
      for (const day of days) {
        const dayMap = { ...byDay[day.key] ?? {} };
        if (count > 0)
          dayMap[shiftName] = count;
        else
          delete dayMap[shiftName];
        if (Object.keys(dayMap).length > 0)
          byDay[day.key] = dayMap;
        else
          delete byDay[day.key];
      }
      return new RequiredStaffing({ byDay });
    }
    toPlain() {
      return { byDay: cloneByDay$1(this.state.byDay) };
    }
    static fromPlain(plain) {
      if (!plain)
        return RequiredStaffing.empty();
      return new RequiredStaffing({ byDay: cloneByDay$1(plain.byDay ?? {}) });
    }
  }
  const cloneByDay = (byDay) => {
    const out = {};
    for (const [dayKey, byOption] of Object.entries(byDay))
      out[dayKey] = { ...byOption };
    return out;
  };
  class StaffMonthlyShiftWish {
    state;
    constructor(state) {
      this.state = state;
    }
    /**
     * スタッフ×期で一意な ID（"staff-A:2026-06" / "staff-A:four-week:2026-06-07"）。
     * 暦月の期のキーは "2026-06" なので、期を入れる前と同じ ID になる。
     */
    static idOf(staffId, period) {
      return `${staffId}:${period.key}`;
    }
    /** 空の希望（全日どうでもいい）を作る */
    static create(params) {
      return new StaffMonthlyShiftWish({
        staffId: params.staffId,
        period: params.period,
        byDay: {},
        submittedAt: null
      });
    }
    get id() {
      return StaffMonthlyShiftWish.idOf(this.state.staffId, this.state.period);
    }
    get staffId() {
      return this.state.staffId;
    }
    /** 希望を出す期。勤務表はこれと自分の期を比べて希望を引く */
    get period() {
      return this.state.period;
    }
    /** その期の全稼働日 */
    workingDays() {
      return this.period.days();
    }
    /** その稼働日・そのオプションの希望（neutral は undefined） */
    preferenceFor(day, optionKey) {
      return this.state.byDay[day.key]?.[optionKey];
    }
    /** その稼働日の希望（オプション→希望）。未設定は空 */
    wishesOn(day) {
      return this.state.byDay[day.key] ?? {};
    }
    /** その稼働日に何も希望が無い（どうでもいい）か */
    isEmptyOn(day) {
      return Object.keys(this.wishesOn(day)).length === 0;
    }
    /** 何日ぶん希望を入れたか（希望のある稼働日の数） */
    get filledDayCount() {
      return Object.keys(this.state.byDay).length;
    }
    /** 1日も希望を入れていない（まだ手を付けていない）か */
    get isEmpty() {
      return this.filledDayCount === 0;
    }
    /** 確定済みか（確定した希望は取り消すまで書き換えられない） */
    get isSubmitted() {
      return this.state.submittedAt !== null;
    }
    /** 確定した時刻（ISO文字列）。未確定は null */
    get submittedAt() {
      return this.state.submittedAt;
    }
    /**
     * 確定した新インスタンスを返す。時刻は上位層から渡す（ドメインは now を知らない）。
     * 既に確定済みなら何も変わらない。
     */
    submit(at) {
      if (this.isSubmitted)
        return this;
      return new StaffMonthlyShiftWish({ ...this.state, submittedAt: at });
    }
    /** 確定を取り消して、書き換えられる状態に戻した新インスタンスを返す */
    withdraw() {
      if (!this.isSubmitted)
        return this;
      return new StaffMonthlyShiftWish({ ...this.state, submittedAt: null });
    }
    /**
     * その稼働日・そのオプションの希望を設定した新インスタンスを返す。不変。
     * pref=null で neutral（どうでもいい）に戻す。
     */
    setPreference(day, optionKey, pref) {
      if (this.isSubmitted) {
        throw new Error("確定済みのシフト希望は編集できません（withdraw() で確定を取り消してから編集する）");
      }
      const byDay = cloneByDay(this.state.byDay);
      const dayMap = { ...byDay[day.key] ?? {} };
      if (pref)
        dayMap[optionKey] = pref;
      else
        delete dayMap[optionKey];
      if (Object.keys(dayMap).length > 0)
        byDay[day.key] = dayMap;
      else
        delete byDay[day.key];
      return new StaffMonthlyShiftWish({ ...this.state, byDay });
    }
    toPlain() {
      return {
        staffId: this.state.staffId,
        // 暦月の期は期を入れる前と同じ year/month で書く（ID・保存形・内容ハッシュを変えない）
        ...periodFieldsOf(this.state.period),
        byDay: cloneByDay(this.state.byDay),
        submittedAt: this.state.submittedAt
      };
    }
    static fromPlain(plain) {
      return new StaffMonthlyShiftWish({
        staffId: plain.staffId,
        period: periodFromFields(plain),
        byDay: cloneByDay(plain.byDay ?? {}),
        // 確定のしくみより前に保存されたデータは未確定として読む
        submittedAt: plain.submittedAt ?? null
      });
    }
  }
  class PrecedingCell {
    state;
    constructor(state) {
      this.state = state;
    }
    get staffId() {
      return this.state.staffId;
    }
    get day() {
      return this.state.day;
    }
    get value() {
      return this.state.value;
    }
    get isWorking() {
      return this.state.value.kind === "work";
    }
    /** 出勤なら勤務帯名（休みなら undefined） */
    get shiftName() {
      return this.state.value.kind === "work" ? this.state.value.shiftName : void 0;
    }
    toPlain() {
      return {
        staffId: this.state.staffId,
        day: { ...this.state.day.state },
        value: { ...this.state.value }
      };
    }
    static fromPlain(plain) {
      return new PrecedingCell({
        staffId: plain.staffId,
        day: new WorkingDay({ ...plain.day }),
        value: { ...plain.value }
      });
    }
  }
  const versionFromLegacyReportId = (reportId) => {
    const i = reportId.indexOf(":");
    return i < 0 ? { scheduleId: reportId, worldLineNodeId: "" } : { scheduleId: reportId.slice(0, i), worldLineNodeId: reportId.slice(i + 1) };
  };
  class PrecedingMonthTail {
    state;
    constructor(state) {
      this.state = state;
    }
    /**
     * 前月の勤務表（確定時点）から、末尾 length 日を写し取る。
     *
     * @param shiftNameOf 前月の勤務帯ID → 勤務帯名（前月の勤務帯セットで引く）。
     *   引けない ID（定義から消えた勤務帯）は ID をそのまま名前として残す
     *   （出勤だったという事実は連勤に効くので落とさない）。
     */
    static capture(params) {
      const all = params.schedule.workingDays();
      const days = all.slice(Math.max(0, all.length - params.length));
      const cells = [];
      for (const day of days) {
        for (const { staffId } of params.schedule.assignmentsOn(day)) {
          const a = params.schedule.getAssignment(staffId, day);
          if (a?.isWorking && a.shiftId !== void 0) {
            const shiftName = params.shiftNameOf(a.shiftId) ?? a.shiftId;
            cells.push(new PrecedingCell({ staffId, day, value: { kind: "work", shiftName } }));
          } else if (a?.isDayOff) {
            cells.push(new PrecedingCell({ staffId, day, value: { kind: "day-off" } }));
          }
        }
      }
      return new PrecedingMonthTail({
        source: { ...params.source },
        confirmedAt: params.confirmedAt,
        days,
        cells,
        stars: params.stars.map((s) => ({ ...s }))
      });
    }
    /** 写し元：前月の確定版の版 */
    get source() {
      return this.state.source;
    }
    /** 写し取った★。★を写す前の古い形なら undefined */
    get stars() {
      return this.state.stars;
    }
    /** そのスタッフの写し取った★。行が無ければ 0 */
    starsOf(staffId) {
      return this.state.stars?.find((s) => s.staffId === staffId)?.score ?? 0;
    }
    get confirmedAt() {
      return this.state.confirmedAt;
    }
    /** 写し取った前月の日（暦順） */
    get days() {
      return this.state.days;
    }
    /** 前月の末日（今月1日の前日）。日が無ければ undefined */
    get lastDay() {
      return this.state.days[this.state.days.length - 1];
    }
    /**
     * この末尾が period の**直前**で終わっているか（＝末日の翌日が期の起点日）。
     * 前の期の最終日まで写し取っていないと、間に空白がある＝ひと続きとは言えない。
     * 写し元がどの期だったかは持たない。直前で終わっていれば、それは引き継ぐ側の前の期
     * （`period.previous()`）。
     */
    directlyPrecedes(period) {
      const last = this.lastDay;
      return last !== void 0 && period.startsRightAfter(last);
    }
    cellIndex;
    /** そのスタッフ×前月の日のセル（未定・写していない日は undefined） */
    cellOf(staffId, day) {
      if (!this.cellIndex) {
        this.cellIndex = new Map(this.state.cells.map((c) => [`${c.staffId}:${c.day.key}`, c]));
      }
      return this.cellIndex.get(`${staffId}:${day.key}`);
    }
    /** その日出勤だったか */
    isWorking(staffId, day) {
      return this.cellOf(staffId, day)?.isWorking === true;
    }
    /** その日の勤務帯名（休み・未定なら undefined） */
    shiftNameOn(staffId, day) {
      return this.cellOf(staffId, day)?.shiftName;
    }
    /** 前月末日から遡って、何日続けて出勤していたか（今月へ持ち越す連勤日数） */
    trailingWorkdays(staffId) {
      let count = 0;
      for (let i = this.state.days.length - 1; i >= 0; i--) {
        if (!this.isWorking(staffId, this.state.days[i]))
          break;
        count++;
      }
      return count;
    }
    /** 末尾にセルを持っている人（前月に居た人） */
    staffIds() {
      return [...new Set(this.state.cells.map((c) => c.staffId))];
    }
    cachedSignature;
    /** 中身の同一性キー（判定のキャッシュを末尾ごとに分けるため） */
    get signature() {
      if (this.cachedSignature === void 0) {
        const { scheduleId, worldLineNodeId } = this.state.source;
        const parts = [`${scheduleId}:${worldLineNodeId}`, ...this.state.days.map((d) => d.key)];
        for (const c of this.state.cells) {
          parts.push(`${c.staffId}@${c.day.key}=${c.shiftName ?? "off"}`);
        }
        this.cachedSignature = parts.join("|");
      }
      return this.cachedSignature;
    }
    toPlain() {
      const plain = {
        source: { ...this.state.source },
        days: this.state.days.map((d) => ({ ...d.state })),
        cells: this.state.cells.map((c) => c.toPlain())
      };
      if (this.state.confirmedAt !== void 0)
        plain.confirmedAt = this.state.confirmedAt;
      if (this.state.stars !== void 0) {
        plain.stars = this.state.stars.map((s) => ({ ...s }));
      }
      return plain;
    }
    /**
     * 世界線の過去のノードには #231 より前の形（sourceReportId・★なし）が残っているので、
     * 読み替えて受け付ける。
     */
    static fromPlain(plain) {
      const source = plain.source ? { ...plain.source } : versionFromLegacyReportId(plain.sourceReportId ?? "");
      return new PrecedingMonthTail({
        source,
        confirmedAt: plain.confirmedAt,
        days: plain.days.map((d) => new WorkingDay({ ...d })),
        cells: plain.cells.map((c) => PrecedingCell.fromPlain(c)),
        ...plain.stars ?? plain.contributionScores ? { stars: (plain.stars ?? plain.contributionScores ?? []).map((s) => ({ ...s })) } : {}
      });
    }
  }
  function shiftCellKey(cell) {
    if (cell.kind === "work")
      return `work:${cell.shiftId}`;
    if (cell.kind === "day-off" && cell.reason)
      return `day-off:${cell.reason}`;
    return cell.kind;
  }
  function shiftCellsEqual(a, b) {
    return shiftCellKey(a) === shiftCellKey(b);
  }
  class MonthlyStaffSchedule {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 空の勤務表（全セル未定）を作る。必要スタッフ数は省略時は未設定。 */
    static create(params) {
      return new MonthlyStaffSchedule({
        id: params.id,
        storeId: params.storeId,
        period: params.period,
        workingStaffGroupId: params.workingStaffGroupId ?? params.id,
        constraintSetId: params.constraintSetId ?? params.id,
        assignments: [],
        requiredStaffing: params.requiredStaffing ?? RequiredStaffing.empty()
      });
    }
    get id() {
      return this.state.id;
    }
    get storeId() {
      return this.state.storeId;
    }
    /** 対象の期 */
    get period() {
      return this.state.period;
    }
    /**
     * この勤務表で働く人たち（勤務スタッフ群）のID。
     *
     * 行が誰なのかは、世界に居るスタッフ全員ではなく**この群**が決める。
     * 群の解決（ID → WorkingStaffGroup）は上位層の仕事。勤務帯を ID で参照するのと同じ形。
     */
    get workingStaffGroupId() {
      return this.state.workingStaffGroupId;
    }
    /**
     * この勤務表が満たすべき制約セットのID。
     *
     * 制約セットの解決（ID → ConstraintSet）は上位層の仕事。勤務帯・勤務スタッフ群と同じ形で、
     * 勤務表は中身を持たずに ID で指す。
     */
    get constraintSetId() {
      return this.state.constraintSetId;
    }
    // ========== 前月とのつなぎ ==========
    /** 前月の確定版から写し取った末尾（つないでいなければ undefined） */
    get precedingTail() {
      return this.state.precedingTail;
    }
    /**
     * 前月の末尾をつなぎ替えた新しい勤務表を返す。不変。undefined ならつなぎを外す。
     * 末尾はこの期の起点日の前日で終わっていなければならない（間が空いたらひと続きと言えない）。
     */
    withPrecedingTail(tail) {
      if (tail && !tail.directlyPrecedes(this.state.period)) {
        throw new Error(`前の末尾が ${this.state.period.label} の直前で終わっていません`);
      }
      const next = { ...this.state };
      if (tail)
        next.precedingTail = tail;
      else
        delete next.precedingTail;
      return new MonthlyStaffSchedule(next);
    }
    // ========== 稼働日 ==========
    /** この期の全稼働日（起点日から順に）。呼び出し側が触れるよう毎回複製を返す */
    workingDays() {
      return this.state.period.days();
    }
    // ========== 割当 ==========
    get assignments() {
      return this.state.assignments;
    }
    /**
     * 割当の索引（セル／日／スタッフ）。初回の問い合わせで作って以後使い回す。
     *
     * 勤務表は不変なので、一度作った索引が古くなることはない。制約チェックは
     * 「全スタッフ×全稼働日」でセルを引くため、線形探索のままだと1回のチェックが
     * O(セル数 × 割当数) になり、候補集合の計算（セルごと・候補ごとにチェックする）で
     * 現実的な速度が出ない。
     */
    assignmentIndex;
    get index() {
      if (!this.assignmentIndex) {
        const byCell = /* @__PURE__ */ new Map();
        const byDay = /* @__PURE__ */ new Map();
        const byStaff = /* @__PURE__ */ new Map();
        for (const assignment of this.state.assignments) {
          const dayKey = assignment.day.key;
          byCell.set(`${assignment.staffId}:${dayKey}`, assignment);
          const dayBucket = byDay.get(dayKey);
          if (dayBucket)
            dayBucket.push(assignment);
          else
            byDay.set(dayKey, [assignment]);
          const staffBucket = byStaff.get(assignment.staffId);
          if (staffBucket)
            staffBucket.push(assignment);
          else
            byStaff.set(assignment.staffId, [assignment]);
        }
        this.assignmentIndex = { byCell, byDay, byStaff };
      }
      return this.assignmentIndex;
    }
    getAssignment(staffId, day) {
      return this.index.byCell.get(`${staffId}:${day.key}`);
    }
    /** 勤務帯を割り当てる（既存割当は上書き）。不変。
     *  勤務帯の妥当性（この勤務表の WorkShiftSet に含まれるか）は上位層の関心事。 */
    assignShift(staffId, day, shiftId) {
      return this.withAssignment(staffId, day, shiftId);
    }
    /** 休みを割り当てる（既存割当は上書き）。不変。 */
    assignDayOff(staffId, day, reason) {
      return this.withAssignment(staffId, day, DAY_OFF, reason);
    }
    /** 未定にする（明示的に null を立てる）。不変。 */
    markUndecided(staffId, day) {
      return this.withAssignment(staffId, day, null);
    }
    /** 割当レコードを取り除く（未定に戻る）。不変。 */
    clearAssignment(staffId, day) {
      const assignments = this.state.assignments.filter((a) => !(a.staffId === staffId && a.day.equals(day)));
      return new MonthlyStaffSchedule({ ...this.state, assignments });
    }
    /**
     * そのスタッフの割当を月内すべて取り除いた新しい勤務表を返す。不変。
     * 変わらなければ自分自身を返す。
     *
     * その人がこの勤務表で働かなくなったときに使う。行が消えても割当が残っていると、
     * フッターの人数集計（{@link countWorkingByShift} / {@link countDayOffOn}）だけが
     * その人を数え続け、表に居ない人が必要人数を満たしているように見える。
     */
    clearStaff(staffId) {
      const assignments = this.state.assignments.filter((a) => a.staffId !== staffId);
      if (assignments.length === this.state.assignments.length)
        return this;
      return new MonthlyStaffSchedule({ ...this.state, assignments });
    }
    /**
     * 1セル（スタッフ×稼働日）の勤務割当を、指定の状態へ変更する。不変。
     * - work      : その勤務帯で出勤
     * - day-off   : 休み
     * - undecided : 未定（割当を取り除く）
     */
    setCell(staffId, day, to) {
      if (to.kind === "work")
        return this.assignShift(staffId, day, to.shiftId);
      if (to.kind === "day-off")
        return this.assignDayOff(staffId, day, to.reason);
      return this.clearAssignment(staffId, day);
    }
    withAssignment(staffId, day, shift, dayOffReason) {
      const filtered = this.state.assignments.filter((a) => !(a.staffId === staffId && a.day.equals(day)));
      const next = new ShiftAssignment({
        staffId,
        day,
        shift,
        ...dayOffReason ? { dayOffReason } : {}
      });
      return new MonthlyStaffSchedule({
        ...this.state,
        assignments: [...filtered, next]
      });
    }
    // ========== 問い合わせ ==========
    /**
     * そのセルの状態を返す。
     * 割当レコードが無い場合・null の場合はどちらも "undecided"（未定）。
     * 出勤の場合は勤務帯ID を返す（WorkShift の解決は上位層で行う）。
     */
    statusOf(staffId, day) {
      const assignment = this.getAssignment(staffId, day);
      if (assignment?.isWorking) {
        return { kind: "work", shiftId: assignment.shiftId };
      }
      if (assignment?.isDayOff) {
        return assignment.dayOffReason ? { kind: "day-off", reason: assignment.dayOffReason } : { kind: "day-off" };
      }
      return { kind: "undecided" };
    }
    /** 出勤のときの勤務帯ID を返す（休み・未定なら undefined） */
    getShiftIdFor(staffId, day) {
      return this.getAssignment(staffId, day)?.shiftId;
    }
    /** 出勤（いずれかの勤務帯）かどうか */
    isWorking(staffId, day) {
      return this.getAssignment(staffId, day)?.isWorking === true;
    }
    /** 休みかどうか */
    isDayOff(staffId, day) {
      return this.getAssignment(staffId, day)?.isDayOff === true;
    }
    /** 未定（レコード無し or null）かどうか */
    isUndecided(staffId, day) {
      const assignment = this.getAssignment(staffId, day);
      return !assignment || assignment.isUndecided;
    }
    /** その稼働日の全割当 */
    assignmentsOn(day) {
      return this.index.byDay.get(day.key) ?? [];
    }
    /** そのスタッフの全割当 */
    assignmentsForStaff(staffId) {
      return this.index.byStaff.get(staffId) ?? [];
    }
    /**
     * その稼働日に、各勤務帯ID で何人が出勤予定かを数える（休み・未定は除く）。
     * 勤務帯の「名前でのグルーピング（早番が同じ名前なら同一とみなす）」は WorkShift の
     * 解決が要るので上位層で行う。ここは勤務帯ID 単位の素の集計に徹する。
     */
    countWorkingByShift(day) {
      const counts = /* @__PURE__ */ new Map();
      for (const a of this.assignmentsOn(day)) {
        const shiftId = a.shiftId;
        if (shiftId)
          counts.set(shiftId, (counts.get(shiftId) ?? 0) + 1);
      }
      return counts;
    }
    /** その稼働日に休みの人数を数える（出勤・未定は除く） */
    countDayOffOn(day) {
      return this.assignmentsOn(day).filter((a) => a.isDayOff).length;
    }
    /** そのスタッフの月内の休み日数を数える（出勤・未定は除く） */
    countDayOffForStaff(staffId) {
      return this.assignmentsForStaff(staffId).filter((a) => a.isDayOff).length;
    }
    /**
     * そのスタッフの月内で、指定勤務帯IDのいずれかに入った日数を数える（休み・未定は除く）。
     * 「早番」など名前単位の合算は、呼び出し側で同名の ID 集合を渡して行う。
     */
    countWorkingForStaff(staffId, shiftIds) {
      if (shiftIds.size === 0)
        return 0;
      return this.assignmentsForStaff(staffId).filter((a) => {
        const id = a.shiftId;
        return id !== void 0 && shiftIds.has(id);
      }).length;
    }
    // ========== 必要スタッフ数 ==========
    /** 必要スタッフ数（稼働日×勤務帯名） */
    get requiredStaffing() {
      return this.state.requiredStaffing;
    }
    /** その稼働日・その勤務帯名の必要人数（未設定は0） */
    requiredFor(day, shiftName) {
      return this.state.requiredStaffing.requiredFor(day, shiftName);
    }
    /**
     * その稼働日・その勤務帯名の必要人数を設定した新しい勤務表を返す。不変。
     * count <= 0 ならその設定を取り除く。
     */
    setRequired(day, shiftName, count) {
      return new MonthlyStaffSchedule({
        ...this.state,
        requiredStaffing: this.state.requiredStaffing.setRequired(day, shiftName, count)
      });
    }
    /**
     * その勤務帯名の必要人数を、この勤務表の全稼働日にまとめて設定した
     * 新しい勤務表を返す。不変。count <= 0 なら取り除く。
     */
    setRequiredForAllDays(shiftName, count) {
      return new MonthlyStaffSchedule({
        ...this.state,
        requiredStaffing: this.state.requiredStaffing.setRequiredForDays(this.workingDays(), shiftName, count)
      });
    }
    // ========== 制約チェック ==========
    /**
     * 与えられた制約すべてでこの勤務表をチェックし、違反箇所を返す。
     * 純粋・不変（state は変えない）。変更のたびに呼び直して再計算する想定。
     * 制約は勤務表に保存せず、呼び出し側（feature 層）が注入する。
     */
    checkConstraints(constraints) {
      return constraints.flatMap((c) => c.check(this));
    }
    // ========== シリアライズ ==========
    toPlain() {
      return {
        id: this.state.id,
        storeId: this.state.storeId,
        // 暦月の期は前と同じ year/month で書く（ホテルの勤務表の内容ハッシュを変えない）
        ...periodFieldsOf(this.state.period),
        workingStaffGroupId: this.state.workingStaffGroupId,
        constraintSetId: this.state.constraintSetId,
        assignments: this.state.assignments.map((a) => a.toPlain()),
        requiredStaffing: this.state.requiredStaffing.toPlain(),
        // つないでいない勤務表にキーを足さない（足すと既存の世界の内容ハッシュが変わり、
        // 同じ状態へ戻ったときに元のノードへ戻れなくなる）
        ...this.state.precedingTail ? { precedingTail: this.state.precedingTail.toPlain() } : {}
      };
    }
    static fromPlain(plain) {
      return new MonthlyStaffSchedule({
        id: plain.id,
        storeId: plain.storeId,
        period: periodFromFields(plain),
        // 勤務スタッフ群／制約セットより前に保存された勤務表は、自分と同じIDのものを指す
        // （作成時の既定と同じ）
        workingStaffGroupId: plain.workingStaffGroupId ?? plain.id,
        constraintSetId: plain.constraintSetId ?? plain.id,
        assignments: plain.assignments.map((a) => ShiftAssignment.fromPlain(a)),
        requiredStaffing: RequiredStaffing.fromPlain(plain.requiredStaffing),
        ...plain.precedingTail ? { precedingTail: PrecedingMonthTail.fromPlain(plain.precedingTail) } : {}
      });
    }
  }
  function violationIdentityKey(violation) {
    const dayKeys = violation.days.map((d) => d.key);
    const first = dayKeys[0] ?? "";
    const last = dayKeys[dayKeys.length - 1] ?? "";
    return `${violation.constraintType}:${violation.staffId ?? "-"}:${first}_${last}`;
  }
  class ConstraintDelta {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 手を打つ前後の違反リストから差分を作る */
    static between(before, after) {
      const beforeKeys = new Set(before.map(violationIdentityKey));
      const afterKeys = new Set(after.map(violationIdentityKey));
      return new ConstraintDelta({
        newlyViolated: after.filter((v) => !beforeKeys.has(violationIdentityKey(v))),
        newlyResolved: before.filter((v) => !afterKeys.has(violationIdentityKey(v)))
      });
    }
    get newlyViolated() {
      return this.state.newlyViolated;
    }
    get newlyResolved() {
      return this.state.newlyResolved;
    }
  }
  function computeConstraintDelta(before, after) {
    return ConstraintDelta.between(before, after);
  }
  class ShiftLeaderRule {
    state;
    constructor(state) {
      this.state = state;
    }
    get key() {
      return this.state.key;
    }
    get label() {
      return this.state.label;
    }
    get shiftName() {
      return this.state.shiftName;
    }
    get leaderStaffIds() {
      return this.state.leaderStaffIds;
    }
    /** 充足に必要な最低人数（既定 1） */
    get minCount() {
      return this.state.minCount ?? 1;
    }
    /**
     * その稼働日に、責任者のうち何人が担当勤務帯（shiftIds のいずれか）に入っているか。
     * shiftIds は解決済みの勤務帯ID集合（呼び出し側が name→id を解決して渡す）。
     */
    countOnShift(schedule, day, shiftIds) {
      const set = shiftIds instanceof Set ? shiftIds : new Set(shiftIds);
      let count = 0;
      for (const staffId of this.state.leaderStaffIds) {
        const shiftId = schedule.getShiftIdFor(staffId, day);
        if (shiftId !== void 0 && set.has(shiftId))
          count++;
      }
      return count;
    }
    /** その稼働日にルールが充足しているか（担当勤務帯に最低 minCount 人いるか） */
    isSatisfiedOn(schedule, day, shiftIds) {
      return this.countOnShift(schedule, day, shiftIds) >= this.minCount;
    }
    // ========== 更新（ルールに属する変更はここに置く） ==========
    /** 表示ラベルを変えた新しいルールを返す。不変。 */
    withLabel(label) {
      return new ShiftLeaderRule({ ...this.state, label });
    }
    /** 担当勤務帯（名前）を変えた新しいルールを返す。不変。 */
    withShiftName(shiftName) {
      return new ShiftLeaderRule({ ...this.state, shiftName });
    }
    /** 最低必要人数を変えた新しいルールを返す（1 以上に丸める）。不変。 */
    withMinCount(minCount) {
      return new ShiftLeaderRule({
        ...this.state,
        minCount: Math.max(1, Math.floor(minCount))
      });
    }
    /** 候補者を1人加えた新しいルールを返す。既に居れば自分自身。不変。 */
    withLeader(staffId) {
      if (this.state.leaderStaffIds.includes(staffId))
        return this;
      return new ShiftLeaderRule({
        ...this.state,
        leaderStaffIds: [...this.state.leaderStaffIds, staffId]
      });
    }
    /** 候補者を1人外した新しいルールを返す。居なければ自分自身。不変。 */
    withoutLeader(staffId) {
      if (!this.state.leaderStaffIds.includes(staffId))
        return this;
      return new ShiftLeaderRule({
        ...this.state,
        leaderStaffIds: this.state.leaderStaffIds.filter((id) => id !== staffId)
      });
    }
  }
  class ConstraintViolation {
    state;
    constructor(state) {
      this.state = state;
    }
    get constraintType() {
      return this.state.constraintType;
    }
    /** 違反しているスタッフ（日単位の違反では undefined）。 */
    get staffId() {
      return this.state.staffId;
    }
    /** スタッフに紐づかない日単位の違反か（列の警告として扱う）。 */
    get isDayScoped() {
      return this.state.staffId === void 0;
    }
    /** 違反している稼働日範囲（昇順） */
    get days() {
      return this.state.days;
    }
    get message() {
      return this.state.message;
    }
    /** 一目で分かる短い要約（省略時は message） */
    get summary() {
      return this.state.summary ?? this.state.message;
    }
    /** 一意キー（バブルのパラメータ等に使える）。範囲の先頭・末尾で表す */
    get key() {
      const first = this.state.days[0]?.key ?? "";
      const last = this.state.days[this.state.days.length - 1]?.key ?? "";
      return `${this.state.constraintType}:${this.state.staffId ?? "-"}:${first}_${last}`;
    }
    /** その稼働日が違反範囲に含まれるか */
    coversDay(day) {
      return this.state.days.some((d) => d.equals(day));
    }
    /** そのセル（スタッフ×稼働日）が違反範囲に含まれるか */
    coversCell(staffId, day) {
      return this.state.staffId === staffId && this.coversDay(day);
    }
    toPlain() {
      return {
        constraintType: this.state.constraintType,
        staffId: this.state.staffId,
        dayKeys: this.state.days.map((d) => d.key),
        message: this.state.message,
        ...this.state.summary !== void 0 ? { summary: this.state.summary } : {}
      };
    }
    static fromPlain(plain) {
      return new ConstraintViolation({
        constraintType: plain.constraintType,
        staffId: plain.staffId,
        days: plain.dayKeys.map((k) => WorkingDay.fromKey(k)),
        message: plain.message,
        summary: plain.summary
      });
    }
  }
  const SHIFT_LEADER_CONSTRAINT = "shift-leader";
  class ShiftLeaderConstraint {
    rule;
    shiftIds;
    type;
    label;
    /**
     * @param rule     解決済みの責任者ルール（leaderStaffIds 入り）
     * @param shiftIds ルールの担当勤務帯（shiftName）に対応する勤務帯ID集合（呼び出し側で解決）
     */
    constructor(rule, shiftIds) {
      this.rule = rule;
      this.shiftIds = shiftIds;
      this.type = `${SHIFT_LEADER_CONSTRAINT}:${rule.key}`;
      this.label = rule.label;
    }
    /** 対象日の責任者ロースターだけを見る（他日には影響しない） */
    scope = "day";
    describe() {
      const who = this.rule.minCount <= 1 ? "誰か一人" : `最低${this.rule.minCount}人`;
      return `${this.rule.shiftName}に${who}（${this.rule.label}）`;
    }
    check(schedule) {
      const violations = [];
      for (const day of schedule.workingDays()) {
        const count = this.rule.countOnShift(schedule, day, this.shiftIds);
        if (count < this.rule.minCount) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            // スタッフに紐づかない「その日に責任者が不在」＝日単位の違反
            staffId: void 0,
            days: [day],
            message: this.rule.minCount <= 1 ? `${this.rule.label}が${this.rule.shiftName}に不在` : `${this.rule.label}が${this.rule.shiftName}に不足（${count}/${this.rule.minCount}人）`,
            // 狭い場所向けの要約。ルール名と「どうなっているか」だけを言う（勤務帯はホバーの文で読む）
            summary: this.rule.minCount <= 1 ? `${this.rule.label}が不在` : `${this.rule.label}が${count}/${this.rule.minCount}人`
          }));
        }
      }
      return violations;
    }
  }
  const DEFAULT_MIN_REST_HOURS = 8;
  class ShiftIntervalRule {
    state;
    constructor(state) {
      this.state = state;
    }
    get key() {
      return this.state.key;
    }
    get fromShiftName() {
      return this.state.fromShiftName;
    }
    get forbiddenNextShiftNames() {
      return this.state.forbiddenNextShiftNames;
    }
    /** 根拠となる勤務間インターバル（時間）。既定 8。 */
    get minRestHours() {
      return this.state.minRestHours ?? DEFAULT_MIN_REST_HOURS;
    }
    /** 表示ラベル（例: "遅番明け"）。制約バーのキャプションに使う。 */
    get label() {
      return `${this.fromShiftName}明け`;
    }
    /**
     * 前日が prevShiftName の人を、翌日 nextShiftName に入れてよいか（このルールに照らして）。
     *
     * 判定の単一の置き場。制約（違反を出す）もサンプル生成器（違反を作らない）もここを呼ぶ。
     * 休み・未定・このルールと関係ない勤務帯は名前が引けないので undefined を渡す＝常に許可。
     */
    allowsNextDay(prevShiftName, nextShiftName) {
      if (prevShiftName !== this.fromShiftName)
        return true;
      if (nextShiftName === void 0)
        return true;
      return !this.state.forbiddenNextShiftNames.includes(nextShiftName);
    }
    /** 根拠の1文（例: "帰宅から次の勤務まで8時間あける"）。 */
    get restReason() {
      return `帰宅から次の勤務まで${this.minRestHours}時間あける`;
    }
    /** 人が読める1文（制約バーのツールチップ・違反バブルで使う）。 */
    describe() {
      return `${this.fromShiftName}の翌日は${this.forbiddenNextShiftNames.join("・")}に入れない（${this.restReason}）`;
    }
  }
  const SHIFT_INTERVAL_CONSTRAINT = "shift-interval";
  class ShiftIntervalConstraint {
    rule;
    type;
    label;
    /** 対象スタッフの前後の日だけを見る（他スタッフには影響しない） */
    scope = "staff";
    /**
     * このルールが名指ししている勤務帯の ID → 勤務帯名。
     * ルールは勤務帯を名前で語り、勤務表はIDで持つので、その間を埋めるためだけの表。
     * ここに載っていないID（このルールと関係ない勤務帯）は undefined ＝ルールの対象外になる。
     */
    shiftNameById;
    /**
     * @param rule       勤務間インターバルのルール
     * @param shiftIdsOf 勤務帯名 → この勤務表で使う勤務帯ID群（同名の複数IDをまとめて扱う）
     */
    constructor(rule, shiftIdsOf) {
      this.rule = rule;
      this.type = `${SHIFT_INTERVAL_CONSTRAINT}:${rule.key}`;
      this.label = rule.label;
      this.shiftNameById = /* @__PURE__ */ new Map();
      for (const name of [rule.fromShiftName, ...rule.forbiddenNextShiftNames]) {
        for (const id of shiftIdsOf(name))
          this.shiftNameById.set(id, name);
      }
    }
    describe() {
      return this.rule.describe();
    }
    check(schedule) {
      const violations = [];
      if (this.shiftNameById.size === 0)
        return violations;
      const days = schedule.workingDays();
      const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
      const tail = schedule.precedingTail;
      const lastOfPrev = tail?.lastDay;
      for (const staffId of staffIds) {
        if (tail && lastOfPrev && days.length > 0) {
          const prevShiftName = tail.shiftNameOn(staffId, lastOfPrev);
          const nextShiftName = this.shiftNameOn(schedule, staffId, days[0]);
          if (prevShiftName !== void 0 && nextShiftName !== void 0 && !this.rule.allowsNextDay(prevShiftName, nextShiftName)) {
            violations.push(this.toViolation(staffId, lastOfPrev, days[0], prevShiftName, nextShiftName));
          }
        }
        for (let i = 0; i + 1 < days.length; i++) {
          const prevDay = days[i];
          const nextDay = days[i + 1];
          const prevShiftName = this.shiftNameOn(schedule, staffId, prevDay);
          const nextShiftName = this.shiftNameOn(schedule, staffId, nextDay);
          if (prevShiftName === void 0 || nextShiftName === void 0)
            continue;
          if (this.rule.allowsNextDay(prevShiftName, nextShiftName))
            continue;
          violations.push(this.toViolation(staffId, prevDay, nextDay, prevShiftName, nextShiftName));
        }
      }
      return violations;
    }
    toViolation(staffId, prevDay, nextDay, prevShiftName, nextShiftName) {
      return new ConstraintViolation({
        constraintType: this.type,
        staffId,
        // 違反しているのは「この2日のつなぎ目」なので、範囲は前日と翌日の2日。
        days: [prevDay, nextDay],
        message: `${prevShiftName}の翌日に${nextShiftName}（${this.rule.restReason}）`,
        summary: `${prevShiftName}の翌日に${nextShiftName}`
      });
    }
    /** そのセルの勤務帯名（休み・未定・ルールが名指ししていない勤務帯なら undefined） */
    shiftNameOn(schedule, staffId, day) {
      const shiftId = schedule.getShiftIdFor(staffId, day);
      return shiftId === void 0 ? void 0 : this.shiftNameById.get(shiftId);
    }
  }
  const MAX_CONSECUTIVE_WORKDAYS = "max-consecutive-workdays";
  class MaxConsecutiveWorkdaysConstraint {
    maxConsecutive;
    type = MAX_CONSECUTIVE_WORKDAYS;
    label = "連勤";
    /** 対象スタッフの日列だけを見る（他スタッフには影響しない） */
    scope = "staff";
    /** @param maxConsecutive 許容する連勤日数の上限（既定 5） */
    constructor(maxConsecutive = 5) {
      this.maxConsecutive = maxConsecutive;
    }
    describe() {
      return `連勤は最大${this.maxConsecutive}日まで`;
    }
    check(schedule) {
      const violations = [];
      const days = schedule.workingDays();
      const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
      const tail = schedule.precedingTail;
      for (const staffId of staffIds) {
        let carried = tail?.trailingWorkdays(staffId) ?? 0;
        let run = [];
        const flush = () => {
          if (run.length > 0 && carried + run.length > this.maxConsecutive) {
            violations.push(this.toViolation(staffId, run, carried, schedule.period.words.previous));
          }
          run = [];
          carried = 0;
        };
        for (const day of days) {
          if (schedule.isWorking(staffId, day)) {
            run.push(day);
          } else {
            flush();
          }
        }
        flush();
      }
      return violations;
    }
    toViolation(staffId, run, carried, previous) {
      const total = carried + run.length;
      return new ConstraintViolation({
        constraintType: this.type,
        staffId,
        days: run,
        message: carried > 0 ? `${previous}から続いて${total}連勤（上限${this.maxConsecutive}連勤）` : `${total}連勤（上限${this.maxConsecutive}連勤）`,
        summary: carried > 0 ? `${previous}から${total}連勤（上限${this.maxConsecutive}）` : `${total}連勤（上限${this.maxConsecutive}）`
      });
    }
  }
  const MIN_MONTHLY_DAY_OFF_CONSTRAINT = "min-monthly-day-off";
  function maxTotalContributionPerCell(dutyTypes) {
    let max = 0;
    for (const dt of dutyTypes) {
      let sum = 0;
      for (const c of dt.tallyContributions) {
        if (c.countsTowardTotal !== false)
          sum += c.weight;
      }
      if (sum > max)
        max = sum;
    }
    return max;
  }
  class MinMonthlyDayOffConstraint {
    minDays;
    dutyTypes;
    type = MIN_MONTHLY_DAY_OFF_CONSTRAINT;
    label = "休日";
    /** 対象スタッフの月間休み日数だけを見る（他スタッフには影響しない） */
    scope = "staff";
    /**
     * @param minDays 月の最低休日数（既定 8）
     * @param dutyTypes 行政版: DutyType 配列を渡すと「計」で判定する
     */
    constructor(minDays = 8, dutyTypes) {
      this.minDays = minDays;
      this.dutyTypes = dutyTypes;
    }
    describe() {
      return `月に${this.minDays}日以上休む`;
    }
    check(schedule) {
      const useTally = this.dutyTypes && this.dutyTypes.length > 0 && hasTotalColumn(tallyCategories(this.dutyTypes));
      return useTally ? this.checkByTally(schedule, this.dutyTypes) : this.checkByDayOff(schedule);
    }
    /** ホテル版: 生の休み日数で判定 */
    checkByDayOff(schedule) {
      const violations = [];
      const days = schedule.workingDays();
      const unit = schedule.period.words.unit;
      const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
      for (const staffId of staffIds) {
        const off = days.filter((d) => schedule.statusOf(staffId, d).kind === "day-off").length;
        const undecided = days.filter((d) => schedule.statusOf(staffId, d).kind === "undecided").length;
        if (off + undecided < this.minDays) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [],
            message: `休みが${unit}${off}日（最低${this.minDays}日必要、残り${undecided}日では届きません）`,
            summary: `${unit}の休みが最低${this.minDays}日に届かない`
          }));
        }
      }
      return violations;
    }
    /** 行政版: DutyType の集計「計」で判定 */
    checkByTally(schedule, dutyTypes) {
      const violations = [];
      const days = schedule.workingDays();
      const unit = schedule.period.words.unit;
      const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
      const tallies = computeDutyTally(schedule, staffIds, dutyTypes);
      const maxPerCell = maxTotalContributionPerCell(dutyTypes);
      const tallyByStaff = new Map(tallies.map((t) => [t.staffId, t]));
      for (const staffId of staffIds) {
        const tally2 = tallyByStaff.get(staffId);
        const total = tally2?.total ?? 0;
        const undecided = days.filter((d) => schedule.statusOf(staffId, d).kind === "undecided").length;
        if (total + undecided * maxPerCell < this.minDays) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [],
            message: `休みの計が${unit}${total}日（最低${this.minDays}日必要、残り${undecided}日では届きません）`,
            summary: `${unit}の休みが最低${this.minDays}日に届かない`
          }));
        }
      }
      return violations;
    }
  }
  const MAX_DAY_OFF_PER_DAY_CONSTRAINT = "max-day-off-per-day";
  class MaxDayOffPerDayConstraint {
    maxPerDay;
    type = MAX_DAY_OFF_PER_DAY_CONSTRAINT;
    label = "休み上限";
    /** 対象日の全スタッフの休み人数だけを見る（他日には影響しない） */
    scope = "day";
    /** @param maxPerDay 1日に休んでよい人数の上限（既定 8） */
    constructor(maxPerDay = 8) {
      this.maxPerDay = maxPerDay;
    }
    describe() {
      return `1日に休めるのは${this.maxPerDay}人まで`;
    }
    check(schedule) {
      const violations = [];
      for (const day of schedule.workingDays()) {
        const n = schedule.countDayOffOn(day);
        if (n > this.maxPerDay) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            staffId: void 0,
            // 日単位（その日に休みが多すぎる）
            days: [day],
            message: `休みが${n}人（上限${this.maxPerDay}人）`,
            summary: `休みが${n}人（上限${this.maxPerDay}）`
          }));
        }
      }
      return violations;
    }
  }
  const DEFAULT_MAX_CONSECUTIVE_WORKDAYS = 5;
  const DEFAULT_MIN_MONTHLY_DAY_OFF = 8;
  const DEFAULT_MAX_DAY_OFF_PER_DAY = 8;
  const DEFAULT_SHIFT_INTERVAL_RULES = [
    {
      key: "late",
      fromShiftName: "遅番",
      forbiddenNextShiftNames: ["早番", "中番"],
      minRestHours: 8
    }
  ];
  class ConstraintSet {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 既定値だけの制約セット（責任者ルールは無し） */
    static empty(id) {
      return new ConstraintSet({ id, leaderRules: [] });
    }
    /** リポジトリのキー。"global" か scheduleId。 */
    get id() {
      return this.state.id;
    }
    /**
     * id を差し替えた新しいセットを返す（ルールはそのまま）。
     * グローバルのテンプレート → 勤務表ごとの独自セット を作るのに使う。不変。
     */
    withId(newId) {
      return new ConstraintSet({ ...this.state, id: newId });
    }
    /** 連勤上限（日数）。既定 5。 */
    get maxConsecutiveWorkdays() {
      return this.state.maxConsecutiveWorkdays ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS;
    }
    /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うか。既定 false。 */
    get useStarPriority() {
      return this.state.useReportPriority ?? false;
    }
    /** シフト希望との食い違いを違反として見るか。既定 true。 */
    get checkShiftWish() {
      return this.state.checkShiftWish ?? true;
    }
    /** 可能勤務帯の外に入れたら違反として見るか。既定 true。 */
    get checkAllowedShift() {
      return this.state.checkAllowedShift ?? true;
    }
    /** 月の最低休日数。既定 8。 */
    get minMonthlyDayOff() {
      return this.state.minMonthlyDayOff ?? DEFAULT_MIN_MONTHLY_DAY_OFF;
    }
    /** 1日に休んでよい人数の上限。既定 8。 */
    get maxDayOffPerDay() {
      return this.state.maxDayOffPerDay ?? DEFAULT_MAX_DAY_OFF_PER_DAY;
    }
    /** 勤務間インターバルのルール。既定は DEFAULT_SHIFT_INTERVAL_RULES。 */
    get shiftIntervalRules() {
      return this.state.shiftIntervalRules ?? DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r));
    }
    /** ルールキーで勤務間インターバルのルールを取得（ルールバブルが URL のキーから引く）。 */
    shiftIntervalRule(key) {
      return this.shiftIntervalRules.find((r) => r.key === key);
    }
    /**
     * 勤務間インターバルのルールを「違反を出す制約」に変換して返す。
     * 勤務帯名 → 勤務帯ID集合の解決は勤務表側の事情なので shiftIdsOf で受ける。
     */
    intervalConstraints(shiftIdsOf) {
      return this.shiftIntervalRules.map((rule) => new ShiftIntervalConstraint(rule, shiftIdsOf));
    }
    // ========== 上限・スイッチの変更 ==========
    /** 連勤上限を変えた新しいセットを返す（1 以上に丸める）。変わらなければ自分自身。不変。 */
    withMaxConsecutiveWorkdays(days) {
      return this.withNumber("maxConsecutiveWorkdays", days, this.maxConsecutiveWorkdays);
    }
    /** 月の最低休日数を変えた新しいセットを返す（1 以上に丸める）。不変。 */
    withMinMonthlyDayOff(days) {
      return this.withNumber("minMonthlyDayOff", days, this.minMonthlyDayOff);
    }
    /** 1日に休んでよい人数の上限を変えた新しいセットを返す（1 以上に丸める）。不変。 */
    withMaxDayOffPerDay(count) {
      return this.withNumber("maxDayOffPerDay", count, this.maxDayOffPerDay);
    }
    /** シフト希望との食い違いを違反として見るかを変えた新しいセットを返す。不変。 */
    withCheckShiftWish(check) {
      if (check === this.checkShiftWish)
        return this;
      return new ConstraintSet({ ...this.state, checkShiftWish: check });
    }
    /** 可能勤務帯の外に入れたら違反として見るかを変えた新しいセットを返す。不変。 */
    withCheckAllowedShift(check) {
      if (check === this.checkAllowedShift)
        return this;
      return new ConstraintSet({ ...this.state, checkAllowedShift: check });
    }
    /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うかを変えた新しいセットを返す。不変。 */
    withUseStarPriority(use) {
      if (use === this.useStarPriority)
        return this;
      return new ConstraintSet({ ...this.state, useReportPriority: use });
    }
    withNumber(field, value, current) {
      const next = Math.max(1, Math.floor(value));
      if (next === current)
        return this;
      return new ConstraintSet({ ...this.state, [field]: next });
    }
    /**
     * この集約が持つ「モデル層で完結する制約」をすべて ScheduleConstraint として返す。
     * （責任者・連勤上限・勤務間インターバル・月最低休日・1日の休み上限。希望違反と
     *  可能勤務帯は、勤務表の外のデータ（希望・勤務スタッフ群）が要るので含まない——feature 側で足す。）
     * 必要人数は制約ではない（制約バーに出ない＝制約として明記していないので、違反にも数えない）。
     * 集計行の目標として見せ、自動シフトの「必要人数を埋める」が勤務表の必要人数を直接読む。
     * 担当勤務帯名 → 勤務帯ID群の解決は勤務表側の事情なので shiftIdsOf で受ける。
     */
    modelConstraints(shiftIdsOf, dutyTypes) {
      return [
        new MaxConsecutiveWorkdaysConstraint(this.maxConsecutiveWorkdays),
        ...this.leaderConstraints(shiftIdsOf),
        ...this.intervalConstraints(shiftIdsOf),
        new MinMonthlyDayOffConstraint(this.minMonthlyDayOff, dutyTypes),
        new MaxDayOffPerDayConstraint(this.maxDayOffPerDay)
      ];
    }
    /** 責任者ルール（並び順のまま）。 */
    get leaderRules() {
      return this.state.leaderRules;
    }
    /** ロールキーでルールを取得。 */
    leaderRule(key) {
      return this.state.leaderRules.find((r) => r.key === key);
    }
    /**
     * 責任者ルールを「違反を出す制約（ShiftLeaderConstraint）」に変換して返す。
     * 担当勤務帯名 → 勤務帯ID集合の解決は勤務表側の事情なので shiftIdsOf で受ける。
     * grid はこれを他の制約と一緒に checkConstraints に渡し、未充足日を違反として表に出す。
     */
    leaderConstraints(shiftIdsOf) {
      return this.leaderRules.map((rule) => new ShiftLeaderConstraint(rule, shiftIdsOf(rule.shiftName)));
    }
    /** そのルールの候補者に staffId を加える（重複は無視）。新インスタンスを返す。 */
    addLeader(ruleKey, staffId) {
      return this.mapRule(ruleKey, (r) => r.withLeader(staffId));
    }
    /** そのルールの候補者から staffId を外す。新インスタンスを返す。 */
    removeLeader(ruleKey, staffId) {
      return this.mapRule(ruleKey, (r) => r.withoutLeader(staffId));
    }
    /**
     * その人を**すべての**責任者ルールの候補者から外す。変わらなければ自分自身を返す。不変。
     *
     * その人がこの勤務表で働かなくなったときに使う。候補者に残したままだと、
     * 表に居ない人を数えるルールができあがり、どう埋めても満たせない日が出る
     * （画面には ✕ だけが出て、理由がどこにも書かれていない状態になる）。
     */
    removeStaff(staffId) {
      if (!this.state.leaderRules.some((r) => r.leaderStaffIds.includes(staffId))) {
        return this;
      }
      return new ConstraintSet({
        ...this.state,
        leaderRules: this.state.leaderRules.map((r) => r.withoutLeader(staffId))
      });
    }
    /** 責任者ルールを新規追加する（同じ key が既にあれば無視）。新インスタンスを返す。 */
    addRule(rule) {
      const added = rule instanceof ShiftLeaderRule ? rule : new ShiftLeaderRule(rule);
      if (this.state.leaderRules.some((r) => r.key === added.key))
        return this;
      return new ConstraintSet({
        ...this.state,
        leaderRules: [...this.state.leaderRules, added]
      });
    }
    /** 責任者ルールを丸ごと削除する。新インスタンスを返す。 */
    removeRule(ruleKey) {
      return new ConstraintSet({
        ...this.state,
        leaderRules: this.state.leaderRules.filter((r) => r.key !== ruleKey)
      });
    }
    /** ルールの担当勤務帯（名前＝入るべき時間帯）を変える。新インスタンスを返す。 */
    setRuleShift(ruleKey, shiftName) {
      return this.mapRule(ruleKey, (r) => r.withShiftName(shiftName));
    }
    /** ルールの表示ラベルを変える。新インスタンスを返す。 */
    setRuleLabel(ruleKey, label) {
      return this.mapRule(ruleKey, (r) => r.withLabel(label));
    }
    /** ルールの最低必要人数を変える（1 以上に丸める）。新インスタンスを返す。 */
    setRuleMinCount(ruleKey, minCount) {
      return this.mapRule(ruleKey, (r) => r.withMinCount(minCount));
    }
    mapRule(ruleKey, fn) {
      return new ConstraintSet({
        ...this.state,
        leaderRules: this.state.leaderRules.map((r) => r.key === ruleKey ? fn(r) : r)
      });
    }
    // ========== シリアライズ ==========
    toPlain() {
      return {
        ...this.state,
        leaderRules: this.state.leaderRules.map((r) => r.state),
        shiftIntervalRules: this.state.shiftIntervalRules?.map((r) => r.state)
      };
    }
    static fromPlain(plain) {
      const { linkedReportId, linkedReportIds, ...rest } = plain;
      return new ConstraintSet({
        ...rest,
        leaderRules: plain.leaderRules.map((r) => new ShiftLeaderRule(r)),
        shiftIntervalRules: plain.shiftIntervalRules?.map((r) => new ShiftIntervalRule(r))
      });
    }
  }
  const ALLOWED_SHIFT_CONSTRAINT = "allowed-shift";
  class AllowedShiftConstraint {
    staffGroup;
    shiftNameById;
    type = ALLOWED_SHIFT_CONSTRAINT;
    label = "可能勤務帯";
    /** 対象セル（そのスタッフ・その日）だけを見る（他のどのセルにも影響しない） */
    scope = "cell";
    /**
     * @param staffGroup 可能勤務帯を持つ勤務スタッフ群
     * @param shiftNameById 勤務帯ID → 勤務帯名（違反の文に使う。無ければIDのまま出す）
     */
    constructor(staffGroup, shiftNameById = /* @__PURE__ */ new Map()) {
      this.staffGroup = staffGroup;
      this.shiftNameById = shiftNameById;
    }
    describe() {
      return "入れない勤務帯には入れない";
    }
    check(schedule) {
      const violations = [];
      for (const assignment of schedule.assignments) {
        const shiftId = assignment.shiftId;
        if (shiftId === void 0)
          continue;
        const allowed = this.staffGroup.allowedShiftIdsOf(assignment.staffId);
        if (!allowed || allowed.includes(shiftId))
          continue;
        const shiftName = this.shiftNameById.get(shiftId) ?? shiftId;
        violations.push(new ConstraintViolation({
          constraintType: this.type,
          staffId: assignment.staffId,
          days: [assignment.day],
          message: `${shiftName}は入れない勤務帯です`,
          summary: "入れない勤務帯"
        }));
      }
      return violations;
    }
  }
  function enumerateCellCandidates(workShifts, dayOffReasons) {
    const cells = workShifts.map((w) => ({
      kind: "work",
      shiftId: w.id
    }));
    cells.push({ kind: "day-off" });
    if (dayOffReasons) {
      for (const reason of dayOffReasons) {
        cells.push({ kind: "day-off", reason });
      }
    }
    cells.push({ kind: "undecided" });
    return cells;
  }
  function evaluateCellCandidates(schedule, constraints, staffId, day, workShifts, dayOffReasons) {
    const cells = enumerateCellCandidates(workShifts, dayOffReasons).filter((cell) => cell.kind !== "undecided");
    const introduced = violationsIntroducedBy(schedule, constraints, staffId, day, cells);
    return cells.map((cell, i) => ({
      cell,
      blockedBy: introduced[i].map((v) => v.toPlain())
    }));
  }
  function previewCellValues(schedule, constraints, staffId, day, cells) {
    const before = schedule.checkConstraints(constraints);
    return cells.map((cell) => {
      const after = schedule.setCell(staffId, day, cell).checkConstraints(constraints);
      return { cell, after, introduced: computeConstraintDelta(before, after).newlyViolated };
    });
  }
  function violationsIntroducedBy(schedule, constraints, staffId, day, cells) {
    return previewCellValues(schedule, constraints, staffId, day, cells).map((p) => p.introduced);
  }
  function legalCandidatesFor(schedule, constraints, staffId, day, workShifts, dayOffReasons) {
    return evaluateCellCandidates(schedule, constraints, staffId, day, workShifts, dayOffReasons).filter((evaluation) => evaluation.blockedBy.length === 0).map((evaluation) => evaluation.cell);
  }
  function cellRefKey(cell) {
    return `${cell.staffId}:${cell.day.key}`;
  }
  function affectedCells(changed, constraints, schedule, staffIds) {
    const scopes = new Set(constraints.map((c) => c.scope ?? "global"));
    if (scopes.has("global")) {
      const days = schedule.workingDays();
      const all = [];
      for (const staffId of staffIds) {
        for (const day of days)
          all.push({ staffId, day });
      }
      return all;
    }
    const result = /* @__PURE__ */ new Map();
    const add = (cell) => result.set(cellRefKey(cell), cell);
    add(changed);
    if (scopes.has("staff")) {
      for (const day of schedule.workingDays()) {
        add({ staffId: changed.staffId, day });
      }
    }
    if (scopes.has("day")) {
      for (const staffId of staffIds) {
        add({ staffId, day: changed.day });
      }
    }
    return Array.from(result.values());
  }
  function candidateCellKey(staffId, dayKey) {
    return `${staffId}:${dayKey}`;
  }
  function splitCellKey(key) {
    const sep = key.lastIndexOf(":");
    return { staffId: key.slice(0, sep), dayKey: key.slice(sep + 1) };
  }
  class ScheduleCandidates {
    state;
    constructor(state) {
      this.state = state;
    }
    static empty(scheduleId) {
      return new ScheduleCandidates({ scheduleId, byCell: {}, legalByCell: {} });
    }
    /**
     * 絞り込み前の合法候補から作る（絞り込みはこの後 computeCandidates が掛ける）。
     * byCell は legalByCell と同じ内容から始まり、絞られたセルだけ withCell で上書きされる。
     */
    static fromLegal(scheduleId, legalByCell) {
      return new ScheduleCandidates({
        scheduleId,
        byCell: { ...legalByCell },
        legalByCell
      });
    }
    get scheduleId() {
      return this.state.scheduleId;
    }
    /** そのセルの候補（確定済み・範囲外なら undefined） */
    candidatesOf(staffId, day) {
      return this.state.byCell[candidateCellKey(staffId, day.key)];
    }
    /** そのセルの絞り込み前の合法候補（確定済み・範囲外なら undefined） */
    legalCandidatesOf(staffId, day) {
      return this.state.legalByCell[candidateCellKey(staffId, day.key)];
    }
    /** そのセルの候補数（確定済み・範囲外なら undefined） */
    countOf(staffId, day) {
      return this.candidatesOf(staffId, day)?.length;
    }
    /**
     * 候補を差し替えた新インスタンスを返す（絞り込みの書き込み用）。
     * 絞り込みは派生なので legalByCell は動かさない。
     */
    withCell(staffId, day, candidates) {
      return new ScheduleCandidates({
        ...this.state,
        byCell: {
          ...this.state.byCell,
          [candidateCellKey(staffId, day.key)]: candidates
        }
      });
    }
    /** そのセルを候補集合から外した新インスタンスを返す（確定したセル用） */
    withoutCell(staffId, day) {
      const key = candidateCellKey(staffId, day.key);
      if (!(key in this.state.byCell) && !(key in this.state.legalByCell))
        return this;
      const byCell = { ...this.state.byCell };
      const legalByCell = { ...this.state.legalByCell };
      delete byCell[key];
      delete legalByCell[key];
      return new ScheduleCandidates({ ...this.state, byCell, legalByCell });
    }
    /**
     * 候補が1つに絞られたセル（＝制約から論理的に一意に決まった手）。
     * 稼働日の昇順 → スタッフID順で返す（表示側が並べ替えやすいよう決定的にする）。
     */
    forcedCells() {
      return this.sortedEntries().filter(([, candidates]) => candidates.length === 1).map(([key, candidates]) => {
        const { staffId, dayKey } = splitCellKey(key);
        return {
          staffId,
          day: WorkingDay.fromKey(dayKey),
          cell: candidates[0]
        };
      });
    }
    /** 候補が0件のセル（＝何を入れても制約に反する＝詰み） */
    deadCells() {
      return this.sortedEntries().filter(([, candidates]) => candidates.length === 0).map(([key]) => {
        const { staffId, dayKey } = splitCellKey(key);
        return { staffId, day: WorkingDay.fromKey(dayKey) };
      });
    }
    /** 候補を持つセルの総数（＝まだ決まっていないセルの数） */
    get size() {
      return Object.keys(this.state.byCell).length;
    }
    sortedEntries() {
      return Object.entries(this.state.byCell).sort(([a], [b]) => {
        const left = splitCellKey(a);
        const right = splitCellKey(b);
        if (left.dayKey !== right.dayKey) {
          return left.dayKey < right.dayKey ? -1 : 1;
        }
        return left.staffId < right.staffId ? -1 : left.staffId > right.staffId ? 1 : 0;
      });
    }
    toPlain() {
      return {
        scheduleId: this.state.scheduleId,
        byCell: this.state.byCell,
        legalByCell: this.state.legalByCell
      };
    }
    static fromPlain(plain) {
      return new ScheduleCandidates({
        scheduleId: plain.scheduleId,
        byCell: plain.byCell,
        // 版ずれ（legalByCell を知らない worker からの応答）でも落ちないよう、
        // 無ければ絞り込み後で代用する。次の全計算で正しい legal に戻る。
        legalByCell: plain.legalByCell ?? plain.byCell
      });
    }
  }
  function computeAllCandidates(input) {
    const legalByCell = {};
    for (const staffId of input.staffIds) {
      for (const day of input.schedule.workingDays()) {
        if (!input.schedule.isUndecided(staffId, day))
          continue;
        legalByCell[candidateCellKey(staffId, day.key)] = legalCandidatesFor(input.schedule, input.constraints, staffId, day, input.workShifts, input.dayOffReasons);
      }
    }
    return narrowByUnsatisfiedConstraints(ScheduleCandidates.fromLegal(input.schedule.id, legalByCell), input);
  }
  function recomputeCandidates(prev, input, changed) {
    if (prev.scheduleId !== input.schedule.id)
      return computeAllCandidates(input);
    const affected = /* @__PURE__ */ new Map();
    for (const cell of changed) {
      for (const next of affectedCells(cell, input.constraints, input.schedule, input.staffIds)) {
        affected.set(cellRefKey(next), next);
      }
    }
    const legalByCell = { ...prev.state.legalByCell };
    for (const cell of affected.values()) {
      const key = candidateCellKey(cell.staffId, cell.day.key);
      if (!input.schedule.isUndecided(cell.staffId, cell.day)) {
        delete legalByCell[key];
        continue;
      }
      legalByCell[key] = legalCandidatesFor(input.schedule, input.constraints, cell.staffId, cell.day, input.workShifts, input.dayOffReasons);
    }
    return narrowByUnsatisfiedConstraints(ScheduleCandidates.fromLegal(input.schedule.id, legalByCell), input);
  }
  function narrowByUnsatisfiedConstraints(candidates, input) {
    const violations = input.schedule.checkConstraints(input.constraints);
    if (violations.length === 0)
      return candidates;
    const constraintByType = /* @__PURE__ */ new Map();
    for (const constraint of input.constraints) {
      if (!constraintByType.has(constraint.type)) {
        constraintByType.set(constraint.type, constraint);
      }
    }
    let result = candidates;
    for (const violation of violations) {
      const constraint = constraintByType.get(violation.constraintType);
      if (!constraint)
        continue;
      const scopeCells = cellsInScopeOf(violation, constraint, input);
      const fix = singleFixingCellFor(violation, constraint, scopeCells, result, input);
      if (fix) {
        result = result.withCell(fix.staffId, fix.day, fix.cells);
      }
    }
    return result;
  }
  function cellsInScopeOf(violation, constraint, input) {
    const scope = constraint.scope ?? "global";
    const cells = [];
    const push = (staffId, day) => cells.push({ staffId, day });
    if (scope === "cell" || scope === "staff") {
      if (!violation.staffId)
        return [];
      const days = scope === "cell" ? violation.days : input.schedule.workingDays();
      for (const day of days)
        push(violation.staffId, day);
      return cells;
    }
    if (scope === "day") {
      for (const day of violation.days) {
        for (const staffId of input.staffIds)
          push(staffId, day);
      }
      return cells;
    }
    for (const staffId of input.staffIds) {
      for (const day of input.schedule.workingDays())
        push(staffId, day);
    }
    return cells;
  }
  function singleFixingCellFor(violation, constraint, scopeCells, candidates, input) {
    let found = null;
    for (const scopeCell of scopeCells) {
      const options = candidates.candidatesOf(scopeCell.staffId, scopeCell.day);
      if (!options || options.length === 0)
        continue;
      const fixing = options.filter((option) => resolvesViolation(violation, constraint, scopeCell, option, input));
      if (fixing.length === 0)
        continue;
      if (found)
        return null;
      found = { staffId: scopeCell.staffId, day: scopeCell.day, cells: fixing };
    }
    return found;
  }
  function resolvesViolation(violation, constraint, cell, option, input) {
    const after = input.schedule.setCell(cell.staffId, cell.day, option);
    return !constraint.check(after).some((v) => v.key === violation.key);
  }
  function deadCellDiagnosisToPlain(diagnosis) {
    const { day, repairs, ...rest } = diagnosis;
    return {
      ...rest,
      dayKey: day.key,
      repairs: repairs.map(({ day: repairDay, ...repair }) => ({
        ...repair,
        dayKey: repairDay.key
      }))
    };
  }
  const DEFAULT_MAX_REPAIRS = 8;
  function cellsInfluencing(violation, constraint, input) {
    const scope = constraint?.scope ?? "global";
    const cells = [];
    const days = input.schedule.workingDays();
    const violationDays = days.filter((d) => violation.dayKeys.includes(d.key));
    if (scope === "cell" || scope === "staff") {
      if (!violation.staffId)
        return [];
      const target = scope === "cell" ? violationDays : days;
      for (const day of target)
        cells.push({ staffId: violation.staffId, day });
      return cells;
    }
    if (scope === "day") {
      for (const day of violationDays) {
        for (const staffId of input.staffIds)
          cells.push({ staffId, day });
      }
      return cells;
    }
    for (const staffId of input.staffIds) {
      for (const day of days)
        cells.push({ staffId, day });
    }
    return cells;
  }
  function findRepairsForDeadCell(input, dead, limits = {}) {
    const { schedule, constraints, workShifts } = input;
    const blocked = evaluateCellCandidates(schedule, constraints, dead.staffId, dead.day, workShifts);
    const diagnosis = {
      staffId: dead.staffId,
      day: dead.day,
      blocked,
      repairs: []
    };
    if (blocked.some((evaluation) => evaluation.blockedBy.length === 0))
      return diagnosis;
    const constraintByType = /* @__PURE__ */ new Map();
    for (const constraint of constraints) {
      if (!constraintByType.has(constraint.type)) {
        constraintByType.set(constraint.type, constraint);
      }
    }
    const probes = /* @__PURE__ */ new Map();
    for (const evaluation of blocked) {
      for (const violation of evaluation.blockedBy) {
        const cells = cellsInfluencing(violation, constraintByType.get(violation.constraintType), input);
        for (const cell of cells) {
          if (cell.staffId === dead.staffId && cell.day.equals(dead.day))
            continue;
          if (schedule.isUndecided(cell.staffId, cell.day))
            continue;
          probes.set(`${cell.staffId}:${cell.day.key}`, cell);
        }
      }
    }
    const beforeViolations = schedule.checkConstraints(constraints);
    const values = enumerateCellCandidates(workShifts).filter((cell) => cell.kind !== "undecided");
    const repairs = [];
    for (const probe of probes.values()) {
      const current = schedule.statusOf(probe.staffId, probe.day);
      for (const value of values) {
        if (shiftCellsEqual(current, value))
          continue;
        const probed = schedule.setCell(probe.staffId, probe.day, value);
        const unlocks = legalCandidatesFor(probed, constraints, dead.staffId, dead.day, workShifts);
        if (unlocks.length === 0)
          continue;
        const delta = computeConstraintDelta(beforeViolations, probed.checkConstraints(constraints));
        repairs.push({
          staffId: probe.staffId,
          day: probe.day,
          to: value,
          unlocks,
          // 修復案は worker 境界を越える（structured clone）ので plain にして持つ
          resolves: delta.newlyResolved.map((v) => v.toPlain()),
          costs: delta.newlyViolated.map((v) => v.toPlain())
        });
      }
    }
    repairs.sort((a, b) => a.costs.length - b.costs.length || b.resolves.length - a.resolves.length || (a.day.key < b.day.key ? -1 : a.day.key > b.day.key ? 1 : 0) || (a.staffId < b.staffId ? -1 : a.staffId > b.staffId ? 1 : 0));
    diagnosis.repairs = repairs.slice(0, limits.maxRepairs ?? DEFAULT_MAX_REPAIRS);
    return diagnosis;
  }
  class SymbolMapping {
    state;
    bySymbol;
    constructor(state) {
      this.state = state;
      const map = /* @__PURE__ */ new Map();
      for (const entry of state.entries) {
        map.set(entry.symbol, entry);
      }
      this.bySymbol = map;
    }
    get entries() {
      return this.state.entries;
    }
    // ========== 読み取り ==========
    /** 記号を解釈する。見つからなければ undefined */
    interpret(symbol) {
      const trimmed = symbol.trim();
      const exact = this.bySymbol.get(trimmed)?.interpretation;
      if (exact)
        return exact;
      const parts = splitMultiWish(trimmed);
      if (parts.length < 2)
        return void 0;
      const options = [];
      for (const part of parts) {
        const entry = this.bySymbol.get(part);
        if (!entry || entry.interpretation.kind !== "wish")
          return void 0;
        options.push(...entry.interpretation.options);
      }
      return { kind: "wish", options };
    }
    /** 確定休みの記号か */
    isConfirmedDayOff(symbol) {
      const interp = this.interpret(symbol);
      return interp?.kind === "confirmed-day-off";
    }
    /** 空欄か */
    isEmpty(symbol) {
      return symbol.trim() === "" || this.interpret(symbol)?.kind === "empty";
    }
    /**
     * ドメインの値から記号へ逆引き（エクスポート用）。
     * 確定休みは reason で、希望は optionKey で探す。
     * 見つからなければ undefined。
     */
    symbolForDayOff(reason) {
      for (const entry of this.state.entries) {
        if (entry.interpretation.kind === "confirmed-day-off" && entry.interpretation.reason === reason) {
          return entry.symbol;
        }
      }
      return void 0;
    }
    symbolForWish(optionKey) {
      for (const entry of this.state.entries) {
        if (entry.interpretation.kind === "wish" && entry.interpretation.options.length === 1 && entry.interpretation.options[0].optionKey === optionKey) {
          return entry.symbol;
        }
      }
      return void 0;
    }
    // ========== 更新（不変。新インスタンスを返す） ==========
    /** 記号を追加する。同じ symbol がすでにあれば上書き */
    addEntry(entry) {
      const filtered = this.state.entries.filter((e) => e.symbol !== entry.symbol);
      return new SymbolMapping({ entries: [...filtered, entry] });
    }
    /** 記号を削除する */
    removeEntry(symbol) {
      return new SymbolMapping({
        entries: this.state.entries.filter((e) => e.symbol !== symbol)
      });
    }
    /** 記号の解釈やラベルを更新する */
    updateEntry(symbol, update) {
      return new SymbolMapping({
        entries: this.state.entries.map((e) => e.symbol === symbol ? { ...e, ...update } : e)
      });
    }
    // ========== シリアライズ ==========
    toPlain() {
      return {
        entries: this.state.entries.map((e) => ({
          symbol: e.symbol,
          interpretation: e.interpretation,
          label: e.label
        }))
      };
    }
    static fromPlain(plain) {
      return new SymbolMapping({ entries: plain.entries ?? [] });
    }
  }
  function splitMultiWish(text) {
    if (text.includes(",") || text.includes("，")) {
      return text.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    }
    if (/(?:or|ｏｒ)/.test(text)) {
      return text.split(/or|ｏｒ/).map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }
  const dutyWishKey = (dutyTypeId) => `duty:${dutyTypeId}`;
  function entryFromDutyType(dt) {
    const timeNote = dt.timeRangeLabel ? `（${dt.timeRangeLabel}）` : "";
    return {
      symbol: dt.shortName,
      interpretation: {
        kind: "wish",
        options: [{ optionKey: dutyWishKey(dt.id), preference: "want" }]
      },
      label: `${dt.name}${timeNote}`
    };
  }
  function buildSymbolEntriesFromDutyTypeSet(set) {
    const entries = [];
    for (const dt of set.types) {
      const primary = entryFromDutyType(dt);
      entries.push(primary);
      for (const alias of dt.aliases) {
        entries.push({ ...primary, symbol: alias });
      }
    }
    return entries;
  }
  function buildSymbolMappingFromDutyTypeSet(set, extraEntries = []) {
    return new SymbolMapping({
      entries: [...buildSymbolEntriesFromDutyTypeSet(set), ...extraEntries]
    });
  }
  const GOVERNMENT_EXTRA_SYMBOL_ENTRIES = [
    {
      symbol: "週か代",
      interpretation: { kind: "confirmed-day-off", reason: "weekly" },
      label: "週休または代休"
    }
  ];
  buildSymbolMappingFromDutyTypeSet(createGovernmentDutyTypeSet("_symbol-mapping"), GOVERNMENT_EXTRA_SYMBOL_ENTRIES);
  const DAY_OFF_WISH = "day-off";
  const SHIFT_WISH_MISMATCH = "shift-wish-mismatch";
  const workWishKey = (shiftName) => `work:${shiftName}`;
  const workWishName = (key) => key.slice("work:".length);
  const dayOffWishKey = (reason) => `day-off:${reason}`;
  const isDayOffWish = (key) => key === DAY_OFF_WISH || key.startsWith("day-off:");
  const dayOffWishReason = (key) => key.startsWith("day-off:") ? key.slice("day-off:".length) : void 0;
  const wishOptionLabel = (key) => {
    if (key === DAY_OFF_WISH)
      return "休み";
    const reason = dayOffWishReason(key);
    if (reason)
      return reason;
    return workWishName(key);
  };
  function wishMismatchFor(day, wish, assignedOptionKey) {
    const wishes = wish.wishesOn(day);
    const keys = Object.keys(wishes);
    if (keys.length === 0)
      return null;
    const wants = keys.filter((k) => wishes[k] === "want");
    const avoids = keys.filter((k) => wishes[k] === "avoid");
    const violatesAvoid = avoids.some((k) => {
      if (k === assignedOptionKey)
        return true;
      if (k === DAY_OFF_WISH && isDayOffWish(assignedOptionKey))
        return true;
      return false;
    });
    const satisfiesWant = wants.some((k) => {
      if (k === assignedOptionKey)
        return true;
      if (k === DAY_OFF_WISH && isDayOffWish(assignedOptionKey))
        return true;
      return false;
    });
    const violatesWant = wants.length > 0 && !satisfiesWant;
    if (!violatesAvoid && !violatesWant)
      return null;
    const wishText = keys.map((k) => `${wishOptionLabel(k)}${wishes[k] === "want" ? "○" : "×"}`).join("・");
    const assignedText = wishOptionLabel(assignedOptionKey);
    return { wishText, assignedText };
  }
  class ShiftWishConstraint {
    ctx;
    type = SHIFT_WISH_MISMATCH;
    label = "希望";
    /** 対象セル（そのスタッフ・その日）だけを見る（他のどのセルにも影響しない） */
    scope = "cell";
    constructor(ctx2) {
      this.ctx = ctx2;
    }
    describe() {
      return "できるだけシフト希望に沿う";
    }
    check(schedule) {
      const violations = [];
      for (const day of schedule.workingDays()) {
        for (const [staffId, wish] of this.ctx.wishByStaff) {
          const status = schedule.statusOf(staffId, day);
          if (status.kind === "undecided")
            continue;
          const assigned = status.kind === "day-off" ? status.reason ? dayOffWishKey(status.reason) : DAY_OFF_WISH : workWishKey(this.ctx.shiftNameById.get(status.shiftId) ?? status.shiftId);
          const mismatch = wishMismatchFor(day, wish, assigned);
          if (!mismatch)
            continue;
          violations.push(new ConstraintViolation({
            constraintType: SHIFT_WISH_MISMATCH,
            staffId,
            days: [day],
            message: `希望と異なる割当です（希望: ${mismatch.wishText} ／ 割当: ${mismatch.assignedText}）`,
            summary: `希望（${mismatch.wishText}）と違う`
          }));
        }
      }
      return violations;
    }
  }
  const buildScheduleConstraints = (args = {}) => {
    const constraints = [...args.modelConstraints ?? []];
    if (args.wish)
      constraints.push(new ShiftWishConstraint(args.wish));
    if (args.allowedShift) {
      constraints.push(new AllowedShiftConstraint(args.allowedShift.staffGroup, args.allowedShift.shiftNameById));
    }
    return constraints;
  };
  function rebuildInput(request) {
    const schedule = MonthlyStaffSchedule.fromPlain(request.schedule);
    const workShifts = request.workShifts.map((state) => new WorkShift(state));
    const shiftIdsOf = (shiftName) => workShifts.filter((w) => w.name === shiftName).map((w) => w.id);
    const shiftNameById = new Map(workShifts.map((w) => [w.id, w.name]));
    const wishByStaff = /* @__PURE__ */ new Map();
    for (const plain of request.wishes) {
      const wish = StaffMonthlyShiftWish.fromPlain(plain);
      wishByStaff.set(wish.staffId, wish);
    }
    const aggregate = request.constraints ? ConstraintSet.fromPlain(request.constraints) : void 0;
    const staffGroup = request.staffGroup ? WorkingStaffGroup.fromPlain(request.staffGroup) : void 0;
    return {
      schedule,
      workShifts,
      staffIds: request.staffIds,
      dayOffReasons: request.dayOffReasons,
      constraints: buildScheduleConstraints({
        modelConstraints: aggregate?.modelConstraints(shiftIdsOf),
        wish: request.checkShiftWish ? { wishByStaff, shiftNameById } : void 0,
        allowedShift: staffGroup && (aggregate?.checkAllowedShift ?? true) ? { staffGroup, shiftNameById } : void 0
      })
    };
  }
  function computeCandidatesFor(request) {
    const input = rebuildInput(request);
    if (request.previous && request.changed) {
      return recomputeCandidates(ScheduleCandidates.fromPlain(request.previous), input, request.changed.map((cell) => ({
        staffId: cell.staffId,
        day: WorkingDay.fromKey(cell.dayKey)
      }))).toPlain();
    }
    return computeAllCandidates(input).toPlain();
  }
  function diagnoseDeadCellFor(request, deadCell) {
    return deadCellDiagnosisToPlain(findRepairsForDeadCell(rebuildInput(request), {
      staffId: deadCell.staffId,
      day: WorkingDay.fromKey(deadCell.dayKey)
    }));
  }
  const ctx = globalThis;
  ctx.onmessage = (event) => {
    const message = event.data;
    if (message.kind === "diagnose") {
      ctx.postMessage({
        kind: "diagnose",
        requestId: message.requestId,
        diagnosis: diagnoseDeadCellFor(message.request, message.deadCell)
      });
      return;
    }
    ctx.postMessage({
      kind: "candidates",
      requestId: message.requestId,
      candidates: computeCandidatesFor(message.request)
    });
  };
})();
//# sourceMappingURL=candidates.worker-D9k9RKlV.js.map
