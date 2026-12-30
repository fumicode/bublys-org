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
    /** 祝日か */
    get isHoliday() {
      return this.state.holiday === true;
    }
    /** 土曜または日曜か */
    get isWeekend() {
      const wd = this.weekday;
      return wd === 0 || wd === 6;
    }
    /** 平日か（土日でも祝日でもない） */
    get isWeekday() {
      return !this.isWeekend && !this.isHoliday;
    }
    /** 祝日フラグを設定した新しいインスタンスを返す。不変。 */
    withHoliday(holiday) {
      if (this.isHoliday === holiday)
        return this;
      return new WorkingDay({ ...this.state, holiday: holiday || void 0 });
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
    /** 所属部署の id。未設定のスタッフは空文字列。名前は Department から引く */
    get departmentId() {
      return this.state.departmentId ?? "";
    }
    /** チーム所属。未設定は undefined */
    get team() {
      return this.state.team;
    }
    /** 役割ラベル。未設定は undefined */
    get role() {
      return this.state.role;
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
    /** 所属部署を変えた（空文字列＝外した）新しい Staff を返す。変わらなければ自分自身。 */
    changeDepartment(departmentId) {
      if (departmentId === this.departmentId)
        return this;
      return new Staff({ ...this.state, departmentId: departmentId || void 0 });
    }
    /** チームを変更した新しい Staff を返す。変わらなければ自分自身。 */
    changeTeam(team) {
      if (team === this.state.team)
        return this;
      return new Staff({ ...this.state, team });
    }
    /** 役割を変更した新しい Staff を返す。変わらなければ自分自身。 */
    changeRole(role) {
      if (role === this.state.role)
        return this;
      return new Staff({ ...this.state, role });
    }
    /** 休みの形を変えた新しい Staff を返す。変わらなければ自分自身。 */
    changeDayOffStyle(style) {
      if (this.hasDayOffStyle && style.equals(this.dayOffStyle))
        return this;
      return new Staff({ ...this.state, dayOffStyle: style });
    }
    toPlain() {
      const plain = { id: this.state.id, name: this.state.name };
      if (this.state.departmentId !== void 0)
        plain.department = this.state.departmentId;
      if (this.state.dayOffStyle)
        plain.dayOffStyle = this.state.dayOffStyle.toPlain();
      if (this.state.team !== void 0)
        plain.team = this.state.team;
      if (this.state.role !== void 0)
        plain.role = this.state.role;
      if (this.state.tags && this.state.tags.length > 0) {
        plain.tags = EmojiTags.toPlain(this.state.tags);
      }
      return plain;
    }
    static fromPlain(plain) {
      return new Staff({
        id: plain.id,
        name: plain.name,
        departmentId: plain.department,
        dayOffStyle: plain.dayOffStyle ? DayOffStyle.fromPlain(plain.dayOffStyle) : void 0,
        team: plain.team,
        role: plain.role,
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
    // ========== チーム・役割 ==========
    /** この勤務表でチーム所属を上書きしているか */
    get hasTeamOverride() {
      return this.state.team !== void 0;
    }
    /** 上書きしているチーム（していなければ undefined） */
    get teamOverride() {
      return this.state.team;
    }
    /** この勤務表で使うチーム。上書きがあればそれ、無ければその人の既定値。 */
    teamOf(staff) {
      return this.state.team ?? staff?.team;
    }
    /** チームを上書きした新しいメンバーを返す。undefined で上書きを外す。不変。 */
    overrideTeam(team) {
      if (this.state.team === team)
        return this;
      return new WorkingStaffMember({ ...this.state, team });
    }
    /** この勤務表で役割を上書きしているか */
    get hasRoleOverride() {
      return this.state.role !== void 0;
    }
    /** 上書きしている役割（していなければ undefined） */
    get roleOverride() {
      return this.state.role;
    }
    /** この勤務表で使う役割。上書きがあればそれ、無ければその人の既定値。 */
    roleOf(staff) {
      return this.state.role ?? staff?.role;
    }
    /** 役割を上書きした新しいメンバーを返す。undefined で上書きを外す。不変。 */
    overrideRole(role) {
      if (this.state.role === role)
        return this;
      return new WorkingStaffMember({ ...this.state, role });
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
      if (this.state.team !== void 0)
        plain.team = this.state.team;
      if (this.state.role !== void 0)
        plain.role = this.state.role;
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
        team: plain.team,
        role: plain.role,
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
  class TemporalObject {
    /** 同じ値か。粒度・日付の有無・曖昧さまで含めて同じときだけ真 */
    equals(other) {
      return other instanceof TemporalObject && other.notation === this.notation;
    }
    toString() {
      return this.label;
    }
    toJSON() {
      return this.toPlain();
    }
  }
  class TemporalValue extends TemporalObject {
  }
  const MS_PER_SECOND = 1e3;
  const MS_PER_MINUTE = 60 * MS_PER_SECOND;
  const MS_PER_HOUR = 60 * MS_PER_MINUTE;
  const MS_PER_DAY = 24 * MS_PER_HOUR;
  const MS_PER_WEEK = 7 * MS_PER_DAY;
  const assertInteger = (value, name) => {
    if (!Number.isInteger(value))
      throw new RangeError(`${name} は整数で指定する: ${value}`);
  };
  const DURATION_UNITS = [
    "years",
    "months",
    "weeks",
    "days",
    "hours",
    "minutes",
    "seconds",
    "milliseconds"
  ];
  const ZERO = {
    years: 0,
    months: 0,
    weeks: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    milliseconds: 0
  };
  const FIXED_MS = {
    weeks: MS_PER_WEEK,
    days: MS_PER_DAY,
    hours: MS_PER_HOUR,
    minutes: MS_PER_MINUTE,
    seconds: MS_PER_SECOND,
    milliseconds: 1
  };
  const UNIT_LABEL = {
    years: "年",
    months: "か月",
    weeks: "週間",
    days: "日",
    hours: "時間",
    minutes: "分",
    seconds: "秒",
    milliseconds: "ミリ秒"
  };
  const GRANULARITY_AS_UNIT = {
    century: ["years", 100],
    decade: ["years", 10],
    year: ["years", 1],
    quarter: ["months", 3],
    month: ["months", 1],
    week: ["weeks", 1],
    day: ["days", 1],
    hour: ["hours", 1],
    minute: ["minutes", 1],
    second: ["seconds", 1],
    millisecond: ["milliseconds", 1]
  };
  class Duration extends TemporalValue {
    state;
    kind = "duration";
    constructor(state) {
      super();
      this.state = state;
      for (const unit of DURATION_UNITS)
        assertInteger(state[unit], unit);
    }
    static of(parts) {
      return new Duration({ ...ZERO, ...parts });
    }
    static zero = Duration.of({});
    static years(n) {
      return Duration.of({ years: n });
    }
    static months(n) {
      return Duration.of({ months: n });
    }
    static weeks(n) {
      return Duration.of({ weeks: n });
    }
    static days(n) {
      return Duration.of({ days: n });
    }
    static hours(n) {
      return Duration.of({ hours: n });
    }
    static minutes(n) {
      return Duration.of({ minutes: n });
    }
    static seconds(n) {
      return Duration.of({ seconds: n });
    }
    static milliseconds(n) {
      return Duration.of({ milliseconds: n });
    }
    /** 粒度 n 個ぶんの長さ（世紀 = 100 年、四半期 = 3 か月） */
    static ofGranularity(n, granularity) {
      const [unit, factor] = GRANULARITY_AS_UNIT[granularity];
      return Duration.of({ [unit]: n * factor });
    }
    /** ミリ秒から。日・時・分・秒・ミリ秒に繰り上げた形で返す */
    static fromMilliseconds(ms) {
      assertInteger(ms, "ミリ秒");
      const sign = ms < 0 ? -1 : 1;
      let rest = Math.abs(ms);
      const take = (size) => {
        const n = Math.floor(rest / size);
        rest -= n * size;
        return n === 0 ? 0 : sign * n;
      };
      return Duration.of({
        days: take(MS_PER_DAY),
        hours: take(MS_PER_HOUR),
        minutes: take(MS_PER_MINUTE),
        seconds: take(MS_PER_SECOND),
        milliseconds: take(1)
      });
    }
    static fromPlain(plain) {
      const parts = {};
      for (const unit of DURATION_UNITS)
        if (plain[unit] !== void 0)
          parts[unit] = plain[unit];
      return Duration.of(parts);
    }
    get years() {
      return this.state.years;
    }
    get months() {
      return this.state.months;
    }
    get weeks() {
      return this.state.weeks;
    }
    get days() {
      return this.state.days;
    }
    get hours() {
      return this.state.hours;
    }
    get minutes() {
      return this.state.minutes;
    }
    get seconds() {
      return this.state.seconds;
    }
    get milliseconds() {
      return this.state.milliseconds;
    }
    get(unit) {
      return this.state[unit];
    }
    /** その成分だけ差し替えた長さ */
    with(unit, value) {
      return new Duration({ ...this.state, [unit]: value });
    }
    get isZero() {
      return DURATION_UNITS.every((u) => this.state[u] === 0);
    }
    /** 暦しだいの成分（年・月）を含むか */
    get isCalendarDependent() {
      return this.state.years !== 0 || this.state.months !== 0;
    }
    /** 固定長か（ミリ秒に直せるか） */
    get isFixed() {
      return !this.isCalendarDependent;
    }
    /** 暦しだいの部分を月数で */
    get totalMonths() {
      return this.state.years * 12 + this.state.months;
    }
    /** 固定長の部分（週〜ミリ秒）をミリ秒で */
    get fixedMilliseconds() {
      let total = 0;
      for (const unit of DURATION_UNITS)
        total += this.state[unit] * (FIXED_MS[unit] ?? 0);
      return total;
    }
    /** ミリ秒に直す。**年・月を含むなら投げる**（暦が決まらないと長さが決まらない） */
    toMilliseconds() {
      if (this.isCalendarDependent) {
        throw new TypeError(`「${this.label}」は年・月を含むので、固定の長さに直せない`);
      }
      return this.fixedMilliseconds;
    }
    /** 成分のうち、いちばん細かい単位（すべて 0 なら undefined） */
    get finestUnit() {
      return [...DURATION_UNITS].reverse().find((u) => this.state[u] !== 0);
    }
    plus(other) {
      const next = { ...this.state };
      for (const unit of DURATION_UNITS)
        next[unit] += other.state[unit];
      return new Duration(next);
    }
    minus(other) {
      return this.plus(other.negated());
    }
    negated() {
      return this.times(-1);
    }
    times(n) {
      assertInteger(n, "倍数");
      const next = { ...this.state };
      for (const unit of DURATION_UNITS)
        next[unit] = next[unit] * n || 0;
      return new Duration(next);
    }
    /**
     * 繰り上げた形（「90分」→「1時間30分」）。長さは変わらない。
     * 年・月は 12 か月で繰り上げ、固定長は日・時・分・秒・ミリ秒へ。
     * 年月と日以下は混ぜない（1 か月が何日かは決まらないので）。
     */
    balanced() {
      const months = this.totalMonths;
      const sign = months < 0 ? -1 : 1;
      const fixed = Duration.fromMilliseconds(this.fixedMilliseconds);
      return new Duration({
        ...fixed.state,
        years: sign * Math.floor(Math.abs(months) / 12) || 0,
        months: sign * (Math.abs(months) % 12) || 0
      });
    }
    /** 長さとして同じか（言い方の違いを問わない。「90分」と「1時間30分」は真） */
    isSameLength(other) {
      return this.totalMonths === other.totalMonths && this.fixedMilliseconds === other.fixedMilliseconds;
    }
    /** 長さの大小。**どちらも固定長のときだけ**比べられる */
    compareTo(other) {
      return Math.sign(this.toMilliseconds() - other.toMilliseconds());
    }
    /**
     * ISO 8601 に寄せた表記（`P1Y2M3W4DT5H6M7S`）。
     * ミリ秒だけは独自に `MS` と書く（`PT1S500MS`）── 小数秒にまとめると
     * 「言われた単位のまま持つ」が崩れるので。
     */
    get notation() {
      const s = this.state;
      const part = (n, mark) => n === 0 ? "" : `${n}${mark}`;
      const date = part(s.years, "Y") + part(s.months, "M") + part(s.weeks, "W") + part(s.days, "D");
      const time = part(s.hours, "H") + part(s.minutes, "M") + part(s.seconds, "S") + part(s.milliseconds, "MS");
      if (!date && !time)
        return "PT0S";
      return `P${date}${time ? `T${time}` : ""}`;
    }
    get label() {
      const used = DURATION_UNITS.filter((u) => this.state[u] !== 0);
      if (used.length === 0)
        return "0秒";
      if (used.length === 1) {
        const [u] = used;
        if (u === "years")
          return `${this.state.years}年間`;
        if (u === "days")
          return `${this.state.days}日間`;
      }
      return used.map((u) => `${this.state[u]}${UNIT_LABEL[u]}`).join("");
    }
    toPlain() {
      const parts = {};
      for (const unit of DURATION_UNITS)
        if (this.state[unit] !== 0)
          parts[unit] = this.state[unit];
      return { kind: "duration", ...parts };
    }
  }
  Duration.hours(8);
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
  class AttendanceKind {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(id, name, shortName, opts) {
      return new AttendanceKind({
        id,
        name,
        shortName,
        category: opts.category,
        startMinute: opts.start != null ? opts.start.hour * 60 + (opts.start.minute ?? 0) : void 0,
        endMinute: opts.end != null ? opts.end.hour * 60 + (opts.end.minute ?? 0) : void 0,
        tallyContributions: opts.tallyContributions ?? [],
        aliases: opts.aliases
      });
    }
    /**
     * 勤務帯（古い形）を勤務の区分として読む。id・名前・開始時刻・別名はそのまま。
     * 略号を持たない勤務帯は略号を空のままにする（空＝開始時刻の「時」で表示する）。
     */
    static fromWorkShift(shift) {
      return new AttendanceKind({
        id: shift.id,
        name: shift.name,
        shortName: shift.shortName ?? "",
        category: "work",
        startMinute: shift.startMinute,
        tallyContributions: [],
        aliases: shift.state.aliases
      });
    }
    /**
     * 勤務の区分を勤務帯として見せる（勤務帯を受け取る側がまだ多いあいだの橋）。
     * 開始時刻の無い区分は 0:00 始まりとして並ぶ。
     */
    toWorkShift() {
      return new WorkShift({
        id: this.state.id,
        name: this.state.name,
        startMinute: this.state.startMinute ?? 0,
        shortName: this.state.shortName || void 0,
        aliases: this.state.aliases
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
    get category() {
      return this.state.category;
    }
    /** 職場にいるか（category === "work"）。DutyType.present の後継 */
    get present() {
      return this.state.category === "work";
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
    get startTimeLabel() {
      return this.startHour != null && this.startMinuteOfHour != null ? `${this.startHour}:${String(this.startMinuteOfHour).padStart(2, "0")}` : void 0;
    }
    get endTimeLabel() {
      return this.endHour != null && this.endMinuteOfHour != null ? `${this.endHour}:${String(this.endMinuteOfHour).padStart(2, "0")}` : void 0;
    }
    get timeRangeLabel() {
      if (this.startTimeLabel == null)
        return void 0;
      return this.endTimeLabel != null ? `${this.startTimeLabel}〜${this.endTimeLabel}` : `${this.startTimeLabel}〜`;
    }
    // ── 集計 ──
    get tallyContributions() {
      return this.state.tallyContributions;
    }
    get isFullDay() {
      return this.state.tallyContributions.every((c) => c.weight >= 1);
    }
    get aliases() {
      return this.state.aliases ?? [];
    }
    // ── 更新 ──
    rename(name) {
      return new AttendanceKind({ ...this.state, name });
    }
    changeShortName(shortName) {
      return new AttendanceKind({ ...this.state, shortName });
    }
    changeCategory(category) {
      return new AttendanceKind({ ...this.state, category });
    }
    changeStart(start) {
      return new AttendanceKind({
        ...this.state,
        startMinute: start != null ? start.hour * 60 + (start.minute ?? 0) : void 0
      });
    }
    changeEnd(end) {
      return new AttendanceKind({
        ...this.state,
        endMinute: end != null ? end.hour * 60 + (end.minute ?? 0) : void 0
      });
    }
    changeTallyContributions(tallyContributions) {
      return new AttendanceKind({ ...this.state, tallyContributions });
    }
  }
  function compareShift(a, b) {
    if (a.startMinute !== b.startMinute)
      return a.startMinute - b.startMinute;
    if (a.name !== b.name)
      return a.name < b.name ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }
  class WorkShiftSet {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 勤務帯の配列からセットを作る */
    static of(id, shifts) {
      return new WorkShiftSet({ id, shifts: [...shifts] });
    }
    get id() {
      return this.state.id;
    }
    /** 開始時刻昇順に整列した勤務帯 */
    get shifts() {
      return [...this.state.shifts].sort(compareShift);
    }
    /** 開始時刻昇順の勤務帯ID一覧 */
    shiftIds() {
      return this.shifts.map((s) => s.id);
    }
    findById(id) {
      return this.state.shifts.find((w) => w.id === id);
    }
    /**
     * 開始時刻昇順に並べたうえで「連続する同名」をまとめる。
     * 可能勤務帯バブルのヘッダで名前を colspan するために使う。
     * 例: [早番7:00, 早番8:00, 中番9:00] → [{早番,[7:00,8:00]}, {中番,[9:00]}]
     */
    groupedByName() {
      const groups = [];
      for (const shift of this.shifts) {
        const last = groups[groups.length - 1];
        if (last && last.name === shift.name) {
          last.shifts.push(shift);
        } else {
          groups.push({ name: shift.name, shifts: [shift] });
        }
      }
      return groups;
    }
    /** 勤務帯を1つ加えた新しいセットを返す。id 採番は呼び出し側の責務。不変。 */
    addShift(shift) {
      return new WorkShiftSet({
        ...this.state,
        shifts: [...this.state.shifts, shift]
      });
    }
    /** 勤務帯の名前を変えた新しいセットを返す。不変。 */
    rename(id, name) {
      return this.mapShift(id, (s) => s.rename(name));
    }
    /** 勤務帯の開始時刻を変えた新しいセットを返す（時・分指定、分は省略可）。不変。 */
    changeStart(id, start) {
      return this.mapShift(id, (s) => s.changeStart(start));
    }
    /** 勤務帯を取り除いた新しいセットを返す。不変。 */
    remove(id) {
      return new WorkShiftSet({
        ...this.state,
        shifts: this.state.shifts.filter((s) => s.id !== id)
      });
    }
    /** id を差し替えた新しいセットを返す（勤務帯の id は維持）。グローバル→勤務表コピー用。不変。 */
    withId(newId) {
      return new WorkShiftSet({ id: newId, shifts: [...this.state.shifts] });
    }
    mapShift(id, fn) {
      return new WorkShiftSet({
        ...this.state,
        shifts: this.state.shifts.map((s) => s.id === id ? fn(s) : s)
      });
    }
    // ========== シリアライズ ==========
    toPlain() {
      return {
        id: this.state.id,
        shifts: this.state.shifts.map((s) => s.state)
      };
    }
    static fromPlain(plain) {
      return new WorkShiftSet({
        id: plain.id,
        shifts: plain.shifts.map((s) => new WorkShift(s))
      });
    }
  }
  class AttendanceKindSet {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(id, kinds) {
      return new AttendanceKindSet({ id, kinds: [...kinds] });
    }
    /**
     * 勤務帯セット（古い形）から辞書を組む。勤務帯はそのまま勤務の区分になる。
     * 休日・休暇の区分は持たない（＝休みを種別で指さない辞書）。
     */
    static fromWorkShiftSet(set, id = set.id) {
      return new AttendanceKindSet({
        id,
        kinds: set.shifts.map((shift) => AttendanceKind.fromWorkShift(shift))
      });
    }
    /**
     * 勤務の区分を勤務帯セットとして見せる（開始時刻の昇順・同名まとめは勤務帯セットの決まり）。
     * 勤務帯の一覧はここから導く。別に保存しない。
     */
    workShiftSet(id = this.state.id) {
      return WorkShiftSet.of(id, this.workKinds().map((kind) => kind.toWorkShift()));
    }
    /** 休日・休暇の区分を持つか。持つ辞書では、休みは区分で指す（素の「休み」を置かない） */
    get namesAbsences() {
      return this.state.kinds.some((k) => k.category !== "work");
    }
    /** 勤務帯（古い形）を勤務の区分として加える */
    addWorkShift(shift) {
      return this.add(AttendanceKind.of(shift.id, shift.name, "", { category: "work", start: shift.start }));
    }
    get id() {
      return this.state.id;
    }
    get kinds() {
      return this.state.kinds;
    }
    findById(id) {
      return this.state.kinds.find((k) => k.id === id);
    }
    findByShortName(shortName) {
      return this.state.kinds.find((k) => k.shortName === shortName);
    }
    /** 勤怠区分のうち勤務（work）だけ返す */
    workKinds() {
      return this.state.kinds.filter((k) => k.category === "work");
    }
    /** 休日区分だけ返す（制度：週休・祝日など。自動シフトが配置できる） */
    dayOffKinds() {
      return this.state.kinds.filter((k) => k.category === "dayOff");
    }
    /** 休暇区分だけ返す（権利：年休・代休など。自動シフトは配置しない） */
    leaveKinds() {
      return this.state.kinds.filter((k) => k.category === "leave");
    }
    /** 在席する勤怠区分（= workKinds）。DutyTypeSet.presentTypes の後継 */
    presentKinds() {
      return this.workKinds();
    }
    /** 不在の勤怠区分（dayOff + leave）。DutyTypeSet.absentTypes の後継 */
    absentKinds() {
      return this.state.kinds.filter((k) => k.category !== "work");
    }
    byCategory(category) {
      return this.state.kinds.filter((k) => k.category === category);
    }
    // ── 更新 ──
    add(kind) {
      return new AttendanceKindSet({ ...this.state, kinds: [...this.state.kinds, kind] });
    }
    remove(kindId) {
      return new AttendanceKindSet({
        ...this.state,
        kinds: this.state.kinds.filter((k) => k.id !== kindId)
      });
    }
    withId(newId) {
      return new AttendanceKindSet({ id: newId, kinds: [...this.state.kinds] });
    }
    mapKind(id, fn) {
      return new AttendanceKindSet({
        ...this.state,
        kinds: this.state.kinds.map((k) => k.id === id ? fn(k) : k)
      });
    }
    rename(kindId, name) {
      return this.mapKind(kindId, (k) => k.rename(name));
    }
    changeShortName(kindId, shortName) {
      return this.mapKind(kindId, (k) => k.changeShortName(shortName));
    }
    changeCategory(kindId, category) {
      return this.mapKind(kindId, (k) => k.changeCategory(category));
    }
    changeStart(kindId, start) {
      return this.mapKind(kindId, (k) => k.changeStart(start));
    }
    changeEnd(kindId, end) {
      return this.mapKind(kindId, (k) => k.changeEnd(end));
    }
    changeTallyContributions(kindId, contributions) {
      return this.mapKind(kindId, (k) => k.changeTallyContributions(contributions));
    }
    // ── シリアライズ ──
    toPlain() {
      return {
        id: this.state.id,
        kinds: this.state.kinds.map((k) => k.state)
      };
    }
    static fromPlain(plain) {
      return new AttendanceKindSet({
        id: plain.id,
        kinds: plain.kinds.map((k) => new AttendanceKind(k))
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
  function createGovernmentAttendanceKindSet(id) {
    return AttendanceKindSet.of(id, [
      // ── 勤務（work: 職場にいる） ──
      AttendanceKind.of("shift-A", "A勤務", "A", {
        category: "work",
        start: { hour: 8, minute: 0 },
        end: { hour: 16, minute: 45 }
      }),
      AttendanceKind.of("shift-B", "B勤務", "B", {
        category: "work",
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 }
      }),
      AttendanceKind.of("shift-E", "E勤務", "E", {
        category: "work",
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 }
      }),
      AttendanceKind.of("shift-H", "H勤務", "H", {
        category: "work",
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 },
        tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)]
      }),
      AttendanceKind.of("shift-h", "h勤務", "h", {
        category: "work",
        start: { hour: 8, minute: 30 },
        end: { hour: 17, minute: 15 },
        tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)]
      }),
      // 会計年度任用（時短勤務帯）
      AttendanceKind.of("shift-①", "①勤務", "①", {
        category: "work",
        start: { hour: 8, minute: 30 },
        end: { hour: 15, minute: 30 }
      }),
      AttendanceKind.of("shift-②", "②勤務", "②", {
        category: "work",
        start: { hour: 9, minute: 0 },
        end: { hour: 16, minute: 0 }
      }),
      AttendanceKind.of("shift-③", "③勤務", "③", {
        category: "work",
        start: { hour: 10, minute: 15 },
        end: { hour: 17, minute: 15 }
      }),
      AttendanceKind.of("shift-④", "④勤務", "④", {
        category: "work",
        start: { hour: 10, minute: 0 }
      }),
      AttendanceKind.of("shift-⑤", "⑤勤務", "⑤", {
        category: "work",
        start: { hour: 10, minute: 30 }
      }),
      AttendanceKind.of("shift-⑥", "⑥勤務", "⑥", {
        category: "work",
        start: { hour: 9, minute: 0 },
        end: { hour: 16, minute: 0 }
      }),
      AttendanceKind.of("shift-⑦", "⑦勤務", "⑦", {
        category: "work",
        start: { hour: 10, minute: 0 },
        end: { hour: 17, minute: 0 }
      }),
      // ── 休日（dayOff: 制度。自動シフトが配置できる） ──
      AttendanceKind.of("weekly", "週休", "週", {
        category: "dayOff",
        tallyContributions: [tally(GOV_TALLY.WEEKLY_REST)]
      }),
      AttendanceKind.of("holiday", "祝日", "祝", {
        category: "dayOff",
        tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)]
      }),
      AttendanceKind.of("exchange", "振替休日", "振", {
        category: "dayOff"
      }),
      // ── 休暇（leave: 権利。自動シフトは配置しない） ──
      AttendanceKind.of("annual-leave", "年次有給休暇", "年", {
        category: "leave",
        tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 1, false)]
      }),
      AttendanceKind.of("substitute", "代休", "代", {
        category: "leave",
        tallyContributions: [tally(GOV_TALLY.HOLIDAY_SUBSTITUTE)]
      }),
      AttendanceKind.of("summer-leave", "夏季休暇", "夏", {
        category: "leave"
      }),
      AttendanceKind.of("care-leave", "介護休暇", "介護", {
        category: "leave"
      }),
      AttendanceKind.of("special-leave", "特別休暇", "特休", {
        category: "leave"
      }),
      AttendanceKind.of("training", "研修", "研", {
        category: "leave"
      }),
      AttendanceKind.of("business-trip", "出張", "出", {
        category: "leave"
      }),
      // ── 半日休暇（leave） ──
      AttendanceKind.of("am-annual-leave", "AM年休", "AM年", {
        category: "leave",
        start: { hour: 8, minute: 30 },
        end: { hour: 12, minute: 15 },
        tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)]
      }),
      AttendanceKind.of("pm-annual-leave", "PM年休", "PM年", {
        category: "leave",
        start: { hour: 13, minute: 0 },
        end: { hour: 17, minute: 15 },
        tallyContributions: [tally(GOV_TALLY.ANNUAL_LEAVE, 0.5, false)]
      }),
      AttendanceKind.of("am-exchange", "AM振替", "AM振", {
        category: "leave",
        start: { hour: 8, minute: 30 },
        end: { hour: 12, minute: 15 }
      }),
      AttendanceKind.of("pm-exchange", "PM振替", "PM振", {
        category: "leave",
        start: { hour: 13, minute: 0 },
        end: { hour: 17, minute: 15 }
      })
    ]);
  }
  function tallyCategories(attendanceKinds) {
    const seen = /* @__PURE__ */ new Map();
    const categories = [];
    for (const dt of attendanceKinds) {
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
  function buildLookup(attendanceKinds) {
    const byId = /* @__PURE__ */ new Map();
    const byShortName = /* @__PURE__ */ new Map();
    for (const dt of attendanceKinds) {
      byId.set(dt.id, dt);
      byShortName.set(dt.shortName, dt);
    }
    return { byId, byShortName };
  }
  function attendanceKindsIn(slot, lookup) {
    const work = slot.workDayRole && lookup.byId.get(slot.workDayRole.kindId);
    const leaves = slot.dayOffOrLeaveKindIds().map((id) => lookup.byId.get(id) ?? lookup.byShortName.get(id));
    return [work, ...leaves].filter((kind) => kind !== void 0);
  }
  function tallyForStaff(schedule, staffId, lookup, totalCategories) {
    const totals = /* @__PURE__ */ new Map();
    for (const a of schedule.assignmentsForStaff(staffId)) {
      for (const kind of attendanceKindsIn(a.slot, lookup)) {
        for (const c of kind.tallyContributions) {
          totals.set(c.category, (totals.get(c.category) ?? 0) + c.weight);
        }
      }
    }
    let total = 0;
    for (const [cat, val] of totals) {
      if (totalCategories.has(cat))
        total += val;
    }
    return { staffId, byCategory: totals, total };
  }
  function computeAttendanceTally(schedule, staffIds, attendanceKinds, categories) {
    const lookup = buildLookup(attendanceKinds);
    const cats = tallyCategories(attendanceKinds);
    const totalCats = new Set(cats.filter((c) => c.countsTowardTotal).map((c) => c.name));
    return staffIds.map((staffId) => tallyForStaff(schedule, staffId, lookup, totalCats));
  }
  const GENERIC_DAY_OFF_KIND_ID = "day-off";
  class WorkDayRoleValue {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(kindId) {
      return new WorkDayRoleValue({ kindId });
    }
    get kindId() {
      return this.state.kindId;
    }
    equals(other) {
      return other !== void 0 && other.kindId === this.kindId;
    }
    toPlain() {
      return { kindId: this.state.kindId };
    }
    static fromPlain(plain) {
      return new WorkDayRoleValue({ kindId: plain.kindId });
    }
  }
  class DayOffOrLeaveValue {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(kindId = GENERIC_DAY_OFF_KIND_ID) {
      return new DayOffOrLeaveValue({ kindId });
    }
    get kindId() {
      return this.state.kindId;
    }
    /** 種別を決めていない休みか */
    get isGeneric() {
      return this.state.kindId === GENERIC_DAY_OFF_KIND_ID;
    }
    equals(other) {
      return other.kindId === this.kindId;
    }
    toPlain() {
      return { kindId: this.state.kindId };
    }
    static fromPlain(plain) {
      return new DayOffOrLeaveValue({ kindId: plain.kindId });
    }
  }
  class AttendanceSlot {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 未定（勤務も休日・休暇も無い） */
    static empty() {
      return new AttendanceSlot({ dayOffsOrLeaves: [] });
    }
    /** その勤務の区分で出勤 */
    static work(kindId) {
      return new AttendanceSlot({ workDayRole: WorkDayRoleValue.of(kindId), dayOffsOrLeaves: [] });
    }
    /** その休日・休暇の区分で休み（省略すると種別なしの休み） */
    static dayOff(kindId = GENERIC_DAY_OFF_KIND_ID) {
      return new AttendanceSlot({ dayOffsOrLeaves: [DayOffOrLeaveValue.of(kindId)] });
    }
    get workDayRole() {
      return this.state.workDayRole;
    }
    get dayOffsOrLeaves() {
      return this.state.dayOffsOrLeaves;
    }
    /** 未定か（勤務も休日・休暇も無い） */
    get isUndecided() {
      return this.state.workDayRole === void 0 && this.state.dayOffsOrLeaves.length === 0;
    }
    /** 出勤するか（休日・休暇を併せ持っていても、勤務があれば出勤） */
    get isWorking() {
      return this.state.workDayRole !== void 0;
    }
    /** 休日・休暇を1つでも持つか（勤務と併せ持つ場合も含む） */
    get hasDayOffOrLeave() {
      return this.state.dayOffsOrLeaves.length > 0;
    }
    /** 丸1日の休みか（勤務が無く、休日・休暇だけがある） */
    get isOffAllDay() {
      return this.state.workDayRole === void 0 && this.state.dayOffsOrLeaves.length > 0;
    }
    /** 出勤しつつ休日・休暇も持つか（半日休みなど） */
    get isWorkingWithLeave() {
      return this.isWorking && this.hasDayOffOrLeave;
    }
    /** 休日・休暇の区分の id（並びは入れた順） */
    dayOffOrLeaveKindIds() {
      return this.state.dayOffsOrLeaves.map((v) => v.kindId);
    }
    /** このコマが指しているすべての区分の id（勤務 → 休日・休暇の順） */
    kindIds() {
      return [
        ...this.state.workDayRole ? [this.state.workDayRole.kindId] : [],
        ...this.dayOffOrLeaveKindIds()
      ];
    }
    hasDayOffOrLeaveOf(kindId) {
      return this.state.dayOffsOrLeaves.some((v) => v.kindId === kindId);
    }
    /** 勤務を置く・替える（undefined で勤務を外す）。休日・休暇はそのまま */
    withWorkDayRole(kindId) {
      return new AttendanceSlot({
        dayOffsOrLeaves: this.state.dayOffsOrLeaves,
        ...kindId !== void 0 ? { workDayRole: WorkDayRoleValue.of(kindId) } : {}
      });
    }
    /** 休日・休暇を1つ足す（同じ区分が既にあれば何もしない）。勤務はそのまま */
    addDayOffOrLeave(kindId = GENERIC_DAY_OFF_KIND_ID) {
      if (this.hasDayOffOrLeaveOf(kindId))
        return this;
      return new AttendanceSlot({
        ...this.state,
        dayOffsOrLeaves: [...this.state.dayOffsOrLeaves, DayOffOrLeaveValue.of(kindId)]
      });
    }
    /** 休日・休暇を1つ外す。勤務はそのまま */
    removeDayOffOrLeave(kindId) {
      if (!this.hasDayOffOrLeaveOf(kindId))
        return this;
      return new AttendanceSlot({
        ...this.state,
        dayOffsOrLeaves: this.state.dayOffsOrLeaves.filter((v) => v.kindId !== kindId)
      });
    }
    /** 休日・休暇をすべて外す。勤務はそのまま */
    withoutDayOffsOrLeaves() {
      if (!this.hasDayOffOrLeave)
        return this;
      return new AttendanceSlot({ ...this.state, dayOffsOrLeaves: [] });
    }
    /**
     * もう1つの勤怠予定を重ねる。勤務は1つなので相手の勤務に替わり、休日・休暇は足される。
     * 相手に勤務が無ければ、いまの勤務は残る。
     */
    merge(other) {
      const role = other.workDayRole;
      const base = role ? this.withWorkDayRole(role.kindId) : this;
      return other.dayOffOrLeaveKindIds().reduce((slot, id) => slot.addDayOffOrLeave(id), base);
    }
    /** もう1つの勤怠予定に入っているものだけを外す。ほかは残る（違う勤務は外さない） */
    without(other) {
      const role = other.workDayRole;
      const base = role && role.equals(this.workDayRole) ? this.withWorkDayRole(void 0) : this;
      return other.dayOffOrLeaveKindIds().reduce((slot, id) => slot.removeDayOffOrLeave(id), base);
    }
    /** もう1つの勤怠予定に入っているものを、すべて持っているか */
    includes(other) {
      const role = other.workDayRole;
      if (role && !role.equals(this.workDayRole))
        return false;
      return other.dayOffOrLeaveKindIds().every((id) => this.hasDayOffOrLeaveOf(id));
    }
    /** 中身を表すキー（同じ中身なら同じ文字） */
    get key() {
      return `${this.state.workDayRole?.kindId ?? ""}/${this.dayOffOrLeaveKindIds().join("+")}`;
    }
    equals(other) {
      const a = this.state.workDayRole;
      const b = other.state.workDayRole;
      if (a === void 0 !== (b === void 0))
        return false;
      if (a !== void 0 && !a.equals(b))
        return false;
      const mine = this.dayOffOrLeaveKindIds();
      const theirs = other.dayOffOrLeaveKindIds();
      return mine.length === theirs.length && mine.every((id, i) => id === theirs[i]);
    }
    toPlain() {
      return {
        ...this.state.workDayRole ? { workDayRole: this.state.workDayRole.toPlain() } : {},
        dayOffsOrLeaves: this.state.dayOffsOrLeaves.map((v) => v.toPlain())
      };
    }
    static fromPlain(plain) {
      return new AttendanceSlot({
        ...plain.workDayRole ? { workDayRole: WorkDayRoleValue.fromPlain(plain.workDayRole) } : {},
        dayOffsOrLeaves: (plain.dayOffsOrLeaves ?? []).map((v) => DayOffOrLeaveValue.fromPlain(v))
      });
    }
  }
  const DAY_OFF_WISH = "day-off";
  const SHIFT_WISH_MISMATCH = "shift-wish-mismatch";
  const workWishKey = (shiftId) => `work:${shiftId}`;
  const isWorkWish = (key) => key.startsWith("work:");
  const workWishShiftId = (key) => key.slice("work:".length);
  const dayOffWishKey = (kindId) => `day-off:${kindId}`;
  const isDayOffWish = (key) => key === DAY_OFF_WISH || key.startsWith("day-off:");
  const dayOffWishReason = (key) => key.startsWith("day-off:") ? key.slice("day-off:".length) : void 0;
  const findByRef = (items, ref) => {
    const byId = items.find((x) => x.id === ref);
    if (byId)
      return byId;
    const byShort = items.filter((x) => x.shortName !== void 0 && x.shortName !== "" && x.shortName === ref);
    if (byShort.length === 1)
      return byShort[0];
    const byName = items.filter((x) => x.name === ref);
    return byName.length === 1 ? byName[0] : void 0;
  };
  class ShiftVocabulary {
    state;
    constructor(state) {
      this.state = state;
    }
    static of(shifts, attendanceKinds = []) {
      return new ShiftVocabulary({ shifts, attendanceKinds });
    }
    /** 勤務として指せるもの（勤務帯と、勤怠区分のうち勤務）。同じ id は1つに数える */
    get works() {
      const out = [...this.state.shifts];
      const seen = new Set(out.map((w) => w.id));
      for (const kind of this.state.attendanceKinds) {
        if (kind.present && !seen.has(kind.id))
          out.push(kind);
      }
      return out;
    }
    /** 休みとして指せるもの（勤怠区分のうち休日・休暇） */
    get absences() {
      return this.state.attendanceKinds.filter((k) => !k.present);
    }
    /** 勤務帯を指す言葉（id・古い記録の略号や名前）を id にする。引けなければそのまま返す */
    shiftIdOf(ref) {
      return findByRef(this.works, ref)?.id ?? ref;
    }
    /**
     * 勤務帯を指す言葉が指す id のすべて。id で指していればその1つ。
     * 古い記録の略号・名前は、同じ略号・名前の勤務帯すべて（以前は「同名はまとめて1つ」と
     * 扱っていたので、その意味を保つ）。引けなければ空。
     */
    shiftIdsOf(ref) {
      const works = this.works;
      if (works.some((w) => w.id === ref))
        return [ref];
      const byShort = works.filter((w) => w.shortName !== void 0 && w.shortName !== "" && w.shortName === ref);
      if (byShort.length > 0)
        return byShort.map((w) => w.id);
      return works.filter((w) => w.name === ref).map((w) => w.id);
    }
    /** 休みの理由を指す言葉（id・古い記録の略号や名前）を勤怠区分の id にする。引けなければそのまま返す */
    dayOffKindIdOf(ref) {
      return findByRef(this.absences, ref)?.id ?? ref;
    }
    /** 休みの理由が指す勤怠区分。引けなければ undefined */
    dayOffKindOf(ref) {
      return findByRef(this.absences, ref);
    }
    /** 希望のオプションキーを id で指す形にそろえる（古い記録の読み替え） */
    canonicalWishKey(key) {
      if (key === DAY_OFF_WISH)
        return key;
      const reason = dayOffWishReason(key);
      if (reason !== void 0)
        return dayOffWishKey(this.dayOffKindIdOf(reason));
      if (isWorkWish(key))
        return workWishKey(this.shiftIdOf(workWishShiftId(key)));
      return key;
    }
    /** セルの休みの理由を id で指す形にそろえる */
    canonicalDayOffReason(reason) {
      return reason === void 0 ? void 0 : this.dayOffKindIdOf(reason);
    }
    /** 勤務帯の呼び名（人が読む） */
    shiftLabelOf(ref) {
      return findByRef(this.works, ref)?.name ?? ref;
    }
    /** 休みの理由の呼び名（表のセルに出す短い文字）。理由なしは undefined */
    dayOffLabelOf(reason) {
      if (reason === void 0)
        return void 0;
      const kind = this.dayOffKindOf(reason);
      return kind ? kind.shortName || kind.name : reason;
    }
    /** オプションキー → 表示ラベル（"work:early" → "早番"、"day-off" → "休み"、"day-off:nenkyu" → "年"） */
    wishLabelOf(key) {
      if (key === DAY_OFF_WISH)
        return "休み";
      const reason = dayOffWishReason(key);
      if (reason !== void 0)
        return this.dayOffLabelOf(reason) ?? reason;
      if (isWorkWish(key))
        return this.shiftLabelOf(workWishShiftId(key));
      return isDayOffWish(key) ? "休み" : key;
    }
  }
  const DAY_OFF = GENERIC_DAY_OFF_KIND_ID;
  function slotFromShiftValue(shift, dayOffReason) {
    if (shift === null)
      return AttendanceSlot.empty();
    if (shift === DAY_OFF)
      return AttendanceSlot.dayOff(dayOffReason || GENERIC_DAY_OFF_KIND_ID);
    return AttendanceSlot.work(shift);
  }
  class ShiftAssignment {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 1つに畳んだ値から割当を作る */
    static of(args) {
      return new ShiftAssignment({
        staffId: args.staffId,
        day: args.day,
        slot: slotFromShiftValue(args.shift, args.dayOffReason)
      });
    }
    get staffId() {
      return this.state.staffId;
    }
    get day() {
      return this.state.day;
    }
    /** その日の勤怠予定 */
    get slot() {
      return this.state.slot;
    }
    /** 1つに畳んだ値。勤務があれば勤務帯ID、休日・休暇だけなら休み、どちらも無ければ未定 */
    get shift() {
      const slot = this.state.slot;
      if (slot.workDayRole)
        return slot.workDayRole.kindId;
      return slot.hasDayOffOrLeave ? DAY_OFF : null;
    }
    /** 丸1日の休みか（勤務が無く、休日・休暇だけがある） */
    get isDayOff() {
      return this.state.slot.isOffAllDay;
    }
    /** 丸1日の休みの種別（区分の id）。種別なし・複数あるときは先頭／無ければ undefined */
    get dayOffReason() {
      const slot = this.state.slot;
      if (!slot.isOffAllDay)
        return void 0;
      const first = slot.dayOffsOrLeaves[0];
      return first.isGeneric ? void 0 : first.kindId;
    }
    get isUndecided() {
      return this.state.slot.isUndecided;
    }
    /** 出勤か（休日・休暇を併せ持っていても、勤務があれば出勤） */
    get isWorking() {
      return this.state.slot.isWorking;
    }
    /** 出勤のときの勤務帯ID（そうでなければ undefined） */
    get shiftId() {
      return this.state.slot.workDayRole?.kindId;
    }
    /** 保存形。どのセルも勤怠予定（slot）の形で書く */
    toPlain() {
      return {
        staffId: this.state.staffId,
        day: this.state.day.state,
        slot: this.state.slot.toPlain()
      };
    }
    static fromPlain(plain) {
      return new ShiftAssignment({
        staffId: plain.staffId,
        day: new WorkingDay(plain.day),
        slot: plain.slot ? AttendanceSlot.fromPlain(plain.slot) : slotFromShiftValue(plain.shift ?? null, plain.dayOffReason)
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
    /** その稼働日に、どれかの勤務帯で人が要るか */
    isStaffedOn(day) {
      return Object.values(this.requiredOn(day)).some((count) => count > 0);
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
    /**
     * 曜日パターンから必要人数を組み立てる。
     * 平日（月〜金）と休日（土日＋祝日）で異なる人数を設定できる。
     *
     * @param days 対象の稼働日
     * @param patterns weekday: 平日の勤務帯名→人数, weekend: 土日祝の勤務帯名→人数
     * @param holidays 祝日の key ("2026-07-20" など) の集合。土日でなくても休日扱いにする
     */
    static fromDayTypePatterns(days, patterns, holidays) {
      const byDay = {};
      for (const day of days) {
        const wd = day.weekday;
        const isWeekend = wd === 0 || wd === 6 || (holidays?.has(day.key) ?? false);
        byDay[day.key] = { ...isWeekend ? patterns.weekend : patterns.weekday };
      }
      return new RequiredStaffing({ byDay });
    }
    static fromPlain(plain) {
      if (!plain)
        return RequiredStaffing.empty();
      return new RequiredStaffing({ byDay: cloneByDay$1(plain.byDay ?? {}) });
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
  class PrecedingPeriodTail {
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
      return new PrecedingPeriodTail({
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
      return new PrecedingPeriodTail({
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
  function slotOfCell(cell) {
    if (cell.kind === "work")
      return AttendanceSlot.work(cell.shiftId);
    if (cell.kind === "day-off")
      return AttendanceSlot.dayOff(cell.reason || void 0);
    return AttendanceSlot.empty();
  }
  class SchedulingTable {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 空の勤務表（全セル未定）を作る。必要スタッフ数は省略時は未設定。 */
    static create(params) {
      return new SchedulingTable({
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
      return new SchedulingTable(next);
    }
    // ========== 稼働日 ==========
    /** この期の全稼働日（起点日から順に）。呼び出し側が触れるよう毎回複製を返す */
    workingDays() {
      return this.state.period.days();
    }
    // ========== 繁忙日 ==========
    /** その稼働日が繁忙日に設定されているか */
    isBusyDay(day) {
      return this.state.busyDays?.has(day.key) ?? false;
    }
    /** 繁忙日の設定をトグルした新しい勤務表を返す。不変。 */
    toggleBusyDay(day) {
      const current = this.state.busyDays ?? /* @__PURE__ */ new Set();
      const next = new Set(current);
      if (next.has(day.key))
        next.delete(day.key);
      else
        next.add(day.key);
      return new SchedulingTable({
        ...this.state,
        busyDays: next.size > 0 ? next : void 0
      });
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
      return new SchedulingTable({ ...this.state, assignments });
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
      return new SchedulingTable({ ...this.state, assignments });
    }
    /**
     * 1セル（スタッフ×稼働日）を、指定の1つの値だけにする。不変（併せ持っていたものは残らない）。
     * - work      : その勤務帯で出勤
     * - day-off   : 休み
     * - undecided : 未定（割当を取り除く）
     */
    setCell(staffId, day, to) {
      return this.setSlot(staffId, day, slotOfCell(to));
    }
    withAssignment(staffId, day, shift, dayOffReason) {
      const filtered = this.state.assignments.filter((a) => !(a.staffId === staffId && a.day.equals(day)));
      const next = ShiftAssignment.of({ staffId, day, shift, dayOffReason });
      return new SchedulingTable({
        ...this.state,
        assignments: [...filtered, next]
      });
    }
    /**
     * 1セルの勤怠予定を置く。不変。勤務と休日・休暇を両方持つ日（半日休みなど）は
     * ここから入れる。空の勤怠予定を置くと未定に戻る（割当を取り除く）。
     */
    setSlot(staffId, day, slot) {
      if (slot.isUndecided)
        return this.clearAssignment(staffId, day);
      const filtered = this.state.assignments.filter((a) => !(a.staffId === staffId && a.day.equals(day)));
      return new SchedulingTable({
        ...this.state,
        assignments: [...filtered, new ShiftAssignment({ staffId, day, slot })]
      });
    }
    // ========== 問い合わせ ==========
    /** そのセルの勤怠予定（勤務＋休日・休暇）。割当が無ければ空（未定） */
    slotOf(staffId, day) {
      return this.getAssignment(staffId, day)?.slot ?? AttendanceSlot.empty();
    }
    /**
     * そのセルの状態を「1つの値」に畳んで返す。勤務と休みを併せ持つ日は出勤に見える
     * （中身のすべては {@link slotOf}）。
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
      return new SchedulingTable({
        ...this.state,
        requiredStaffing: this.state.requiredStaffing.setRequired(day, shiftName, count)
      });
    }
    /**
     * その勤務帯名の必要人数を、この勤務表の全稼働日にまとめて設定した
     * 新しい勤務表を返す。不変。count <= 0 なら取り除く。
     */
    setRequiredForAllDays(shiftName, count) {
      return new SchedulingTable({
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
        ...this.state.precedingTail ? { precedingTail: this.state.precedingTail.toPlain() } : {},
        ...this.state.busyDays && this.state.busyDays.size > 0 ? { busyDays: [...this.state.busyDays] } : {}
      };
    }
    static fromPlain(plain) {
      return new SchedulingTable({
        id: plain.id,
        storeId: plain.storeId,
        period: periodFromFields(plain),
        // 勤務スタッフ群／制約セットより前に保存された勤務表は、自分と同じIDのものを指す
        // （作成時の既定と同じ）
        workingStaffGroupId: plain.workingStaffGroupId ?? plain.id,
        constraintSetId: plain.constraintSetId ?? plain.id,
        assignments: plain.assignments.map((a) => ShiftAssignment.fromPlain(a)),
        requiredStaffing: RequiredStaffing.fromPlain(plain.requiredStaffing),
        ...plain.precedingTail ? { precedingTail: PrecedingPeriodTail.fromPlain(plain.precedingTail) } : {},
        ...plain.busyDays && plain.busyDays.length > 0 ? { busyDays: new Set(plain.busyDays) } : {}
      });
    }
  }
  const cloneByDay = (byDay) => {
    const out = {};
    for (const [dayKey, byOption] of Object.entries(byDay))
      out[dayKey] = { ...byOption };
    return out;
  };
  class StaffPeriodShiftWish {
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
      return new StaffPeriodShiftWish({
        staffId: params.staffId,
        period: params.period,
        byDay: {},
        submittedAt: null
      });
    }
    get id() {
      return StaffPeriodShiftWish.idOf(this.state.staffId, this.state.period);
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
      return new StaffPeriodShiftWish({ ...this.state, submittedAt: at });
    }
    /** 確定を取り消して、書き換えられる状態に戻した新インスタンスを返す */
    withdraw() {
      if (!this.isSubmitted)
        return this;
      return new StaffPeriodShiftWish({ ...this.state, submittedAt: null });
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
      return new StaffPeriodShiftWish({ ...this.state, byDay });
    }
    /**
     * オプションキーを id で指す形にそろえた希望を返す（古い記録の読み替え）。
     * 何も変わらなければ自分自身。同じ id に重なったキーは、あとのものが勝つ。
     */
    canonicalizedWith(vocabulary) {
      let changed = false;
      const byDay = {};
      for (const [dayKey, byOption] of Object.entries(this.state.byDay)) {
        const next = {};
        for (const [key, preference] of Object.entries(byOption)) {
          const canonical = vocabulary.canonicalWishKey(key);
          if (canonical !== key)
            changed = true;
          next[canonical] = preference;
        }
        byDay[dayKey] = next;
      }
      return changed ? new StaffPeriodShiftWish({ ...this.state, byDay }) : this;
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
      return new StaffPeriodShiftWish({
        staffId: plain.staffId,
        period: periodFromFields(plain),
        byDay: cloneByDay(plain.byDay ?? {}),
        // 確定のしくみより前に保存されたデータは未確定として読む
        submittedAt: plain.submittedAt ?? null
      });
    }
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
  function enumerateCellCandidates(workShifts, dayOffReasons, excludePlainDayOff) {
    const cells = workShifts.map((w) => ({
      kind: "work",
      shiftId: w.id
    }));
    if (!excludePlainDayOff) {
      cells.push({ kind: "day-off" });
    }
    if (dayOffReasons) {
      for (const reason of dayOffReasons) {
        cells.push({ kind: "day-off", reason });
      }
    }
    cells.push({ kind: "undecided" });
    return cells;
  }
  function evaluateCellCandidates(schedule, constraints, staffId, day, workShifts, dayOffReasons, excludePlainDayOff) {
    const cells = enumerateCellCandidates(workShifts, dayOffReasons, excludePlainDayOff).filter((cell) => cell.kind !== "undecided");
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
  function legalCandidatesFor(schedule, constraints, staffId, day, workShifts, dayOffReasons, excludePlainDayOff) {
    return evaluateCellCandidates(schedule, constraints, staffId, day, workShifts, dayOffReasons, excludePlainDayOff).filter((evaluation) => evaluation.blockedBy.length === 0).map((evaluation) => evaluation.cell);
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
        legalByCell[candidateCellKey(staffId, day.key)] = legalCandidatesFor(input.schedule, input.constraints, staffId, day, input.workShifts, input.dayOffReasons, input.excludePlainDayOff);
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
      legalByCell[key] = legalCandidatesFor(input.schedule, input.constraints, cell.staffId, cell.day, input.workShifts, input.dayOffReasons, input.excludePlainDayOff);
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
  class ShiftLeaderRule {
    state;
    constructor(state) {
      this.state = state;
    }
    /** 保存形から戻す。古い保存形（shiftName）は、指している言葉をそのまま shiftId に移す */
    static fromPlain(plain) {
      const { shiftName, shiftId, ...rest } = plain;
      return new ShiftLeaderRule({ ...rest, shiftId: shiftId ?? shiftName ?? "" });
    }
    toPlain() {
      return this.state;
    }
    get key() {
      return this.state.key;
    }
    get label() {
      return this.state.label;
    }
    /** 担当する勤務帯の id */
    get shiftId() {
      return this.state.shiftId;
    }
    get leaderStaffIds() {
      return this.state.leaderStaffIds;
    }
    /** 充足に必要な最低人数（既定 1） */
    get minCount() {
      return this.state.minCount ?? 1;
    }
    /** このルールが適用される日の種類。undefined＝毎日適用 */
    get dayTypeFilter() {
      return this.state.dayTypeFilter;
    }
    /** この日にルールが適用されるか */
    appliesToDay(schedule, day) {
      switch (this.state.dayTypeFilter) {
        case void 0:
          return true;
        case "weekday":
          return day.isWeekday;
        case "weekend":
          return !day.isWeekday;
        case "staffed":
          return schedule.requiredStaffing.isStaffedOn(day);
      }
    }
    /** その稼働日に要る人数。適用されない日は 0 */
    requiredOn(schedule, day) {
      return this.appliesToDay(schedule, day) ? this.minCount : 0;
    }
    /**
     * その稼働日に、責任者のうち何人が担当勤務帯（shiftIds のいずれか）に入っているか。
     * shiftIds は解決済みの勤務帯ID集合（ふつうは [shiftId]。古い記録の名前は同名の全 id）。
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
    /** その稼働日にルールが充足しているか（担当勤務帯に、その日に要る人数がいるか。適用されない日は満たしている） */
    isSatisfiedOn(schedule, day, shiftIds) {
      return this.countOnShift(schedule, day, shiftIds) >= this.requiredOn(schedule, day);
    }
    // ========== 更新（ルールに属する変更はここに置く） ==========
    /** 表示ラベルを変えた新しいルールを返す。不変。 */
    withLabel(label) {
      return new ShiftLeaderRule({ ...this.state, label });
    }
    /** 担当勤務帯（id）を変えた新しいルールを返す。不変。 */
    withShiftId(shiftId) {
      return new ShiftLeaderRule({ ...this.state, shiftId });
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
    /** 適用日種別を変えた新しいルールを返す。不変。 */
    withDayTypeFilter(dayTypeFilter) {
      if (this.state.dayTypeFilter === dayTypeFilter)
        return this;
      return new ShiftLeaderRule({ ...this.state, dayTypeFilter });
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
      const tailDayCount = tail?.days.length ?? 0;
      for (const staffId of staffIds) {
        let carried = tail?.trailingWorkdays(staffId) ?? 0;
        const carriedIsAtLeast = carried > 0 && carried === tailDayCount;
        let run = [];
        const flush = () => {
          if (run.length > 0 && carried + run.length > this.maxConsecutive) {
            violations.push(this.toViolation(staffId, run, carried, carriedIsAtLeast, schedule.period.words.previous));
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
    toViolation(staffId, run, carried, carriedIsAtLeast, previous) {
      const total = carried + run.length;
      const atLeast = carriedIsAtLeast ? "以上" : "";
      return new ConstraintViolation({
        constraintType: this.type,
        staffId,
        days: run,
        message: carried > 0 ? `${previous}から続いて${total}連勤${atLeast}（上限${this.maxConsecutive}連勤）` : `${total}連勤（上限${this.maxConsecutive}連勤）`,
        summary: carried > 0 ? `${previous}から${total}連勤${atLeast}（上限${this.maxConsecutive}）` : `${total}連勤（上限${this.maxConsecutive}）`
      });
    }
  }
  class MaxConsecutiveWorkdaysConfig {
    state;
    static KEY = "maxConsecutiveWorkdays";
    key = MaxConsecutiveWorkdaysConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(_sources) {
      return [new MaxConsecutiveWorkdaysConstraint(this.state.days)];
    }
    withState(state) {
      const days = Math.max(1, Math.floor(state.days));
      if (days === this.state.days)
        return this;
      return new MaxConsecutiveWorkdaysConfig({ days });
    }
    statePlain() {
      return this.state;
    }
    static fromPlain(state) {
      const s = state;
      return new MaxConsecutiveWorkdaysConfig({ days: s.days });
    }
  }
  const MIN_MONTHLY_DAY_OFF_CONSTRAINT = "min-monthly-day-off";
  function maxTotalContributionPerCell(attendanceKinds) {
    let max = 0;
    for (const dt of attendanceKinds) {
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
    attendanceKinds;
    type = MIN_MONTHLY_DAY_OFF_CONSTRAINT;
    label = "休日";
    /** 対象スタッフの月間休み日数だけを見る（他スタッフには影響しない） */
    scope = "staff";
    /**
     * @param minDays 月の最低休日数（既定 8）
     * @param attendanceKinds 行政版: AttendanceKind 配列を渡すと「計」で判定する
     */
    constructor(minDays = 8, attendanceKinds) {
      this.minDays = minDays;
      this.attendanceKinds = attendanceKinds;
    }
    describe() {
      return `月に${this.minDays}日以上休む`;
    }
    check(schedule) {
      const useTally = this.attendanceKinds && this.attendanceKinds.length > 0 && hasTotalColumn(tallyCategories(this.attendanceKinds));
      return useTally ? this.checkByTally(schedule, this.attendanceKinds) : this.checkByDayOff(schedule);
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
    /** 行政版: AttendanceKind の集計「計」で判定 */
    checkByTally(schedule, attendanceKinds) {
      const violations = [];
      const days = schedule.workingDays();
      const unit = schedule.period.words.unit;
      const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
      const tallies = computeAttendanceTally(schedule, staffIds, attendanceKinds);
      const maxPerCell = maxTotalContributionPerCell(attendanceKinds);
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
  class MinMonthlyDayOffConfig {
    state;
    static KEY = "minMonthlyDayOff";
    key = MinMonthlyDayOffConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(sources) {
      return [new MinMonthlyDayOffConstraint(this.state.days, sources.attendanceKinds)];
    }
    withState(state) {
      const days = Math.max(1, Math.floor(state.days));
      if (days === this.state.days)
        return this;
      return new MinMonthlyDayOffConfig({ days });
    }
    statePlain() {
      return this.state;
    }
    static fromPlain(state) {
      const s = state;
      return new MinMonthlyDayOffConfig({ days: s.days });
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
  class MaxDayOffPerDayConfig {
    state;
    static KEY = "maxDayOffPerDay";
    key = MaxDayOffPerDayConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(_sources) {
      return [new MaxDayOffPerDayConstraint(this.state.count)];
    }
    withState(state) {
      const count = Math.max(1, Math.floor(state.count));
      if (count === this.state.count)
        return this;
      return new MaxDayOffPerDayConfig({ count });
    }
    statePlain() {
      return this.state;
    }
    static fromPlain(state) {
      const s = state;
      return new MaxDayOffPerDayConfig({ count: s.count });
    }
  }
  const fallbackLabelOf = (shiftNameById) => (key) => {
    if (key === DAY_OFF_WISH)
      return "休み";
    const reason = dayOffWishReason(key);
    if (reason !== void 0)
      return reason;
    if (isWorkWish(key))
      return shiftNameById.get(workWishShiftId(key)) ?? workWishShiftId(key);
    return key;
  };
  function wishMismatchFor(day, wish, assignedOptionKeys, wishOptionLabel = (key) => key) {
    const wishes = wish.wishesOn(day);
    const keys = Object.keys(wishes);
    if (keys.length === 0)
      return null;
    const wants = keys.filter((k) => wishes[k] === "want");
    const avoids = keys.filter((k) => wishes[k] === "avoid");
    const isOffAllDay = assignedOptionKeys.length > 0 && assignedOptionKeys.every(isDayOffWish);
    const hits = (k) => assignedOptionKeys.includes(k) || k === DAY_OFF_WISH && isOffAllDay;
    const violatesAvoid = avoids.some(hits);
    const satisfiesWant = wants.some(hits);
    const violatesWant = wants.length > 0 && !satisfiesWant;
    if (!violatesAvoid && !violatesWant)
      return null;
    const wishText = keys.map((k) => `${wishOptionLabel(k)}${wishes[k] === "want" ? "○" : "×"}`).join("・");
    const assignedText = assignedOptionKeys.map(wishOptionLabel).join("＋");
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
      const { vocabulary } = this.ctx;
      const labelOf = vocabulary ? (key) => vocabulary.wishLabelOf(key) : fallbackLabelOf(this.ctx.shiftNameById);
      const wishes = [...this.ctx.wishByStaff].map(([staffId, wish]) => [staffId, vocabulary ? wish.canonicalizedWith(vocabulary) : wish]);
      for (const day of schedule.workingDays()) {
        for (const [staffId, wish] of wishes) {
          const slot = schedule.slotOf(staffId, day);
          if (slot.isUndecided)
            continue;
          const assigned = [
            ...slot.workDayRole ? [workWishKey(slot.workDayRole.kindId)] : [],
            ...slot.dayOffsOrLeaves.map((v) => v.isGeneric ? DAY_OFF_WISH : dayOffWishKey(vocabulary?.dayOffKindIdOf(v.kindId) ?? v.kindId))
          ];
          const mismatch = wishMismatchFor(day, wish, assigned, labelOf);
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
  class ShiftWishConfig {
    state;
    static KEY = "checkShiftWish";
    key = ShiftWishConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(sources) {
      if (!this.state.enabled || !sources.wishByStaff)
        return [];
      return [
        new ShiftWishConstraint({
          wishByStaff: sources.wishByStaff,
          shiftNameById: sources.shiftNameById,
          vocabulary: sources.vocabulary
        })
      ];
    }
    withState(state) {
      if (state.enabled === this.state.enabled)
        return this;
      return new ShiftWishConfig(state);
    }
    statePlain() {
      return this.state;
    }
    static fromPlain(state) {
      const s = state;
      return new ShiftWishConfig({ enabled: s.enabled });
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
  class AllowedShiftConfig {
    state;
    static KEY = "checkAllowedShift";
    key = AllowedShiftConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(sources) {
      if (!this.state.enabled || !sources.staffGroup)
        return [];
      return [
        new AllowedShiftConstraint(sources.staffGroup, sources.shiftNameById)
      ];
    }
    withState(state) {
      if (state.enabled === this.state.enabled)
        return this;
      return new AllowedShiftConfig(state);
    }
    statePlain() {
      return this.state;
    }
    static fromPlain(state) {
      const s = state;
      return new AllowedShiftConfig({ enabled: s.enabled });
    }
  }
  class StarPriorityConfig {
    state;
    static KEY = "useReportPriority";
    key = StarPriorityConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(_sources) {
      return [];
    }
    withState(state) {
      if (state.enabled === this.state.enabled)
        return this;
      return new StarPriorityConfig(state);
    }
    statePlain() {
      return this.state;
    }
    static fromPlain(state) {
      const s = state;
      return new StarPriorityConfig({ enabled: s.enabled });
    }
  }
  const SHIFT_LEADER_CONSTRAINT = "shift-leader";
  class ShiftLeaderConstraint {
    rule;
    shiftIds;
    shiftLabel;
    type;
    label;
    /**
     * @param rule     解決済みの責任者ルール（leaderStaffIds 入り）
     * @param shiftIds ルールの担当勤務帯に対応する勤務帯ID集合（呼び出し側で解決）
     * @param shiftLabel 担当勤務帯の呼び名（メッセージに出す。ルールが持つのは id なので外から渡す）
     */
    constructor(rule, shiftIds, shiftLabel = rule.shiftId) {
      this.rule = rule;
      this.shiftIds = shiftIds;
      this.shiftLabel = shiftLabel;
      this.type = `${SHIFT_LEADER_CONSTRAINT}:${rule.key}`;
      this.label = rule.label;
    }
    /** 対象日の責任者ロースターだけを見る（他日には影響しない） */
    scope = "day";
    describe() {
      const who = this.rule.minCount <= 1 ? "誰か一人" : `最低${this.rule.minCount}人`;
      return `${this.shiftLabel}に${who}（${this.rule.label}）`;
    }
    check(schedule) {
      const violations = [];
      for (const day of schedule.workingDays()) {
        if (!this.rule.appliesToDay(schedule, day))
          continue;
        const count = this.rule.countOnShift(schedule, day, this.shiftIds);
        if (count < this.rule.minCount) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            // スタッフに紐づかない「その日に責任者が不在」＝日単位の違反
            staffId: void 0,
            days: [day],
            message: this.rule.minCount <= 1 ? `${this.rule.label}が${this.shiftLabel}に不在` : `${this.rule.label}が${this.shiftLabel}に不足（${count}/${this.rule.minCount}人）`,
            // 狭い場所向けの要約。ルール名と「どうなっているか」だけを言う（勤務帯はホバーの文で読む）
            summary: this.rule.minCount <= 1 ? `${this.rule.label}が不在` : `${this.rule.label}が${count}/${this.rule.minCount}人`
          }));
        }
      }
      return violations;
    }
  }
  class LeaderRulesConfig {
    state;
    static KEY = "leaderRules";
    key = LeaderRulesConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    get rules() {
      return this.state.rules;
    }
    build(sources) {
      return this.state.rules.map((rule) => {
        const ref = rule.shiftId;
        const shiftIds = sources.vocabulary?.shiftIdsOf(ref) ?? [.../* @__PURE__ */ new Set([ref, ...sources.shiftIdsOf(ref)])];
        const shiftLabel = sources.vocabulary?.shiftLabelOf(ref) ?? sources.shiftNameById.get(ref) ?? ref;
        return new ShiftLeaderConstraint(rule, shiftIds, shiftLabel);
      });
    }
    withState(state) {
      return new LeaderRulesConfig(state);
    }
    statePlain() {
      return { rules: this.state.rules.map((r) => r.toPlain()) };
    }
    rule(key) {
      return this.state.rules.find((r) => r.key === key);
    }
    addRule(rule) {
      const added = rule instanceof ShiftLeaderRule ? rule : new ShiftLeaderRule(rule);
      if (this.state.rules.some((r) => r.key === added.key))
        return this;
      return new LeaderRulesConfig({
        rules: [...this.state.rules, added]
      });
    }
    removeRule(ruleKey) {
      return new LeaderRulesConfig({
        rules: this.state.rules.filter((r) => r.key !== ruleKey)
      });
    }
    mapRule(ruleKey, fn) {
      return new LeaderRulesConfig({
        rules: this.state.rules.map((r) => r.key === ruleKey ? fn(r) : r)
      });
    }
    addLeader(ruleKey, staffId) {
      return this.mapRule(ruleKey, (r) => r.withLeader(staffId));
    }
    removeLeader(ruleKey, staffId) {
      return this.mapRule(ruleKey, (r) => r.withoutLeader(staffId));
    }
    removeStaff(staffId) {
      if (!this.state.rules.some((r) => r.leaderStaffIds.includes(staffId))) {
        return this;
      }
      return new LeaderRulesConfig({
        rules: this.state.rules.map((r) => r.withoutLeader(staffId))
      });
    }
    static fromPlain(state) {
      const s = state;
      return new LeaderRulesConfig({
        rules: s.rules.map((r) => ShiftLeaderRule.fromPlain(r))
      });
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
  class ShiftIntervalConfig {
    state;
    static KEY = "shiftIntervalRules";
    key = ShiftIntervalConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    get rules() {
      return this.state.rules;
    }
    build(sources) {
      return this.state.rules.map((rule) => new ShiftIntervalConstraint(rule, sources.shiftIdsOf));
    }
    withState(state) {
      return new ShiftIntervalConfig(state);
    }
    rule(key) {
      return this.state.rules.find((r) => r.key === key);
    }
    statePlain() {
      return { rules: this.state.rules.map((r) => r.state) };
    }
    static fromPlain(state) {
      const s = state;
      return new ShiftIntervalConfig({
        rules: s.rules.map((r) => new ShiftIntervalRule(r))
      });
    }
  }
  class AffinityRule {
    state;
    constructor(state) {
      this.state = state;
    }
    get staffIdA() {
      return this.state.staffIdA;
    }
    get staffIdB() {
      return this.state.staffIdB;
    }
    get reason() {
      return this.state.reason || void 0;
    }
    /** 正規化されたペアキー（staffId をソートして ":" で結ぶ） */
    get key() {
      const [a, b] = [this.state.staffIdA, this.state.staffIdB].sort();
      return `${a}:${b}`;
    }
    /** このペアに指定のスタッフが含まれるか */
    involves(staffId) {
      return this.state.staffIdA === staffId || this.state.staffIdB === staffId;
    }
    /** 指定のスタッフから見た相手の ID */
    peerOf(staffId) {
      if (this.state.staffIdA === staffId)
        return this.state.staffIdB;
      if (this.state.staffIdB === staffId)
        return this.state.staffIdA;
      return void 0;
    }
    withReason(reason) {
      const next = reason || void 0;
      if (next === this.reason)
        return this;
      return new AffinityRule({ ...this.state, reason: next });
    }
    /** 同じペアか（AB の順序を問わない） */
    samePair(other) {
      return this.key === other.key;
    }
    static fromPlain(plain) {
      return new AffinityRule({ ...plain });
    }
  }
  const STAFF_AFFINITY_CONSTRAINT = "staff-affinity";
  class StaffAffinityConstraint {
    rules;
    shiftNameById;
    staffNameById;
    type = STAFF_AFFINITY_CONSTRAINT;
    label = "相性";
    scope = "day";
    constructor(rules, shiftNameById, staffNameById) {
      this.rules = rules;
      this.shiftNameById = shiftNameById;
      this.staffNameById = staffNameById;
    }
    describe() {
      return "相性の合わない人は同じ勤務帯を避ける";
    }
    check(schedule) {
      if (this.rules.length === 0)
        return [];
      const staffIds = new Set(schedule.assignments.map((a) => a.staffId));
      const violations = [];
      for (const day of schedule.workingDays()) {
        for (const rule of this.rules) {
          if (!staffIds.has(rule.staffIdA) || !staffIds.has(rule.staffIdB)) {
            continue;
          }
          const cellA = schedule.statusOf(rule.staffIdA, day);
          const cellB = schedule.statusOf(rule.staffIdB, day);
          if (cellA.kind !== "work" || cellB.kind !== "work")
            continue;
          if (cellA.shiftId !== cellB.shiftId)
            continue;
          const nameA = this.staffNameById?.get(rule.staffIdA) ?? rule.staffIdA;
          const nameB = this.staffNameById?.get(rule.staffIdB) ?? rule.staffIdB;
          const shiftName = this.shiftNameById.get(cellA.shiftId) ?? cellA.shiftId;
          const reasonSuffix = rule.reason ? `（${rule.reason}）` : "";
          violations.push(new ConstraintViolation({
            constraintType: `${STAFF_AFFINITY_CONSTRAINT}:${rule.staffIdB}`,
            staffId: rule.staffIdA,
            days: [day],
            message: `${shiftName}は${nameB}との相性で入れない勤務帯です${reasonSuffix}`,
            summary: `${nameB}と同帯`
          }), new ConstraintViolation({
            constraintType: `${STAFF_AFFINITY_CONSTRAINT}:${rule.staffIdA}`,
            staffId: rule.staffIdB,
            days: [day],
            message: `${shiftName}は${nameA}との相性で入れない勤務帯です${reasonSuffix}`,
            summary: `${nameA}と同帯`
          }));
        }
      }
      return violations;
    }
  }
  class AffinityRulesConfig {
    state;
    static KEY = "affinityRules";
    key = AffinityRulesConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    get rules() {
      return this.state.rules;
    }
    get anchors() {
      return this.state.anchors;
    }
    /** アンカーごとにルールをまとめた表示用グループ */
    get groups() {
      return this.state.anchors.map((anchorId) => ({
        anchorStaffId: anchorId,
        partners: this.state.rules.filter((r) => r.staffIdA === anchorId)
      }));
    }
    build(sources) {
      if (this.state.rules.length === 0)
        return [];
      return [
        new StaffAffinityConstraint(this.state.rules, sources.shiftNameById, sources.staffNameById)
      ];
    }
    withState(state) {
      return new AffinityRulesConfig(state);
    }
    statePlain() {
      return {
        rules: this.state.rules.map((r) => r.state),
        anchors: this.state.anchors.length > 0 ? this.state.anchors : void 0
      };
    }
    // --- アンカー操作 ---
    addAnchor(staffId) {
      if (this.state.anchors.includes(staffId))
        return this;
      return new AffinityRulesConfig({
        ...this.state,
        anchors: [...this.state.anchors, staffId]
      });
    }
    removeAnchor(staffId) {
      if (!this.state.anchors.includes(staffId))
        return this;
      return new AffinityRulesConfig({
        anchors: this.state.anchors.filter((id) => id !== staffId),
        rules: this.state.rules.filter((r) => r.staffIdA !== staffId)
      });
    }
    // --- パートナー操作（アンカーに対して斥力相手を追加・除去） ---
    addPartner(anchorStaffId, partnerStaffId) {
      if (anchorStaffId === partnerStaffId)
        return this;
      const rule = new AffinityRule({ staffIdA: anchorStaffId, staffIdB: partnerStaffId });
      if (this.state.rules.some((r) => r.samePair(rule)))
        return this;
      let anchors = this.state.anchors;
      if (!anchors.includes(anchorStaffId)) {
        anchors = [...anchors, anchorStaffId];
      }
      return new AffinityRulesConfig({
        anchors,
        rules: [...this.state.rules, rule]
      });
    }
    removePartner(anchorStaffId, partnerStaffId) {
      const target = new AffinityRule({ staffIdA: anchorStaffId, staffIdB: partnerStaffId });
      return new AffinityRulesConfig({
        ...this.state,
        rules: this.state.rules.filter((r) => !r.samePair(target))
      });
    }
    // --- 既存API（ConstraintSet から呼ばれる） ---
    addRule(rule) {
      const added = rule instanceof AffinityRule ? rule : new AffinityRule(rule);
      if (this.state.rules.some((r) => r.samePair(added)))
        return this;
      let anchors = this.state.anchors;
      if (!anchors.includes(added.staffIdA)) {
        anchors = [...anchors, added.staffIdA];
      }
      return new AffinityRulesConfig({
        anchors,
        rules: [...this.state.rules, added]
      });
    }
    removeRule(staffIdA, staffIdB) {
      const target = new AffinityRule({ staffIdA, staffIdB });
      return new AffinityRulesConfig({
        ...this.state,
        rules: this.state.rules.filter((r) => !r.samePair(target))
      });
    }
    removeStaff(staffId) {
      const hasRules = this.state.rules.some((r) => r.involves(staffId));
      const hasAnchor = this.state.anchors.includes(staffId);
      if (!hasRules && !hasAnchor)
        return this;
      return new AffinityRulesConfig({
        anchors: this.state.anchors.filter((id) => id !== staffId),
        rules: this.state.rules.filter((r) => !r.involves(staffId))
      });
    }
    static fromPlain(state) {
      const s = state;
      const rules = s.rules.map((r) => AffinityRule.fromPlain(r));
      let anchors = s.anchors ?? [];
      if (anchors.length === 0 && rules.length > 0) {
        const seen = /* @__PURE__ */ new Set();
        for (const r of rules) {
          if (!seen.has(r.staffIdA)) {
            seen.add(r.staffIdA);
            anchors.push(r.staffIdA);
          }
        }
      }
      return new AffinityRulesConfig({ rules, anchors });
    }
  }
  const DAY_OFF_PLACEMENT = "day-off-placement";
  class DayOffPlacementConstraint {
    dayOffStyleOf;
    type = DAY_OFF_PLACEMENT;
    label = "休みの形";
    scope = "staff";
    constructor(dayOffStyleOf) {
      this.dayOffStyleOf = dayOffStyleOf;
    }
    describe() {
      return "休みの配置が各人の形（分散型/連休型）に合っている";
    }
    check(schedule) {
      const violations = [];
      const days = schedule.workingDays();
      const staffIds = [...new Set(schedule.assignments.map((a) => a.staffId))];
      const tail = schedule.precedingTail;
      for (const staffId of staffIds) {
        const style = this.dayOffStyleOf(staffId);
        const dayOffDays = days.filter((d) => schedule.isDayOff(staffId, d));
        if (dayOffDays.length === 0)
          continue;
        if (style.isClustered) {
          this.checkClustered(staffId, days, dayOffDays, tail, violations);
        } else {
          this.checkSpread(staffId, days, dayOffDays, tail, violations);
        }
      }
      return violations;
    }
    checkClustered(staffId, days, dayOffDays, tail, violations) {
      const offSet = new Set(dayOffDays.map((d) => d.key));
      for (const day of dayOffDays) {
        const idx = days.findIndex((d) => d.equals(day));
        const prevOff = idx > 0 ? offSet.has(days[idx - 1].key) : tailDayIsOff(tail, staffId);
        const nextOff = idx < days.length - 1 ? offSet.has(days[idx + 1].key) : false;
        if (!prevOff && !nextOff) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [day],
            message: "孤立した休み（連休型なのに隣に休みがない）",
            summary: "孤立した休み"
          }));
        }
      }
    }
    checkSpread(staffId, days, dayOffDays, tail, violations) {
      const offSet = new Set(dayOffDays.map((d) => d.key));
      for (const day of dayOffDays) {
        const idx = days.findIndex((d) => d.equals(day));
        const prevOff = idx > 0 ? offSet.has(days[idx - 1].key) : tailDayIsOff(tail, staffId);
        const nextOff = idx < days.length - 1 ? offSet.has(days[idx + 1].key) : false;
        if (prevOff || nextOff) {
          violations.push(new ConstraintViolation({
            constraintType: this.type,
            staffId,
            days: [day],
            message: "連休になっている（分散型なので休みを散らすべき）",
            summary: "連休（分散型）"
          }));
        }
      }
    }
  }
  function tailDayIsOff(tail, staffId) {
    if (!tail || tail.days.length === 0)
      return false;
    const lastDay = tail.days[tail.days.length - 1];
    return tail.cellOf(staffId, lastDay)?.value.kind === "day-off";
  }
  class DayOffPlacementConfig {
    state;
    static KEY = "dayOffPlacement";
    key = DayOffPlacementConfig.KEY;
    constructor(state) {
      this.state = state;
    }
    build(sources) {
      if (!this.state.enabled)
        return [];
      const baseDayOffStyleOf = sources.dayOffStyleOf;
      const dayOffStyleOf = (staffId) => {
        const override = this.overrideOf(staffId);
        if (override)
          return override;
        if (baseDayOffStyleOf)
          return baseDayOffStyleOf(staffId);
        return this.defaultDayOffStyle;
      };
      return [new DayOffPlacementConstraint(dayOffStyleOf)];
    }
    // ========== ゲッター ==========
    /** 全体の休みの形のデフォルト。既定は分散型。 */
    get defaultDayOffStyle() {
      return this.state.defaultStyle ?? DayOffStyle.DEFAULT;
    }
    /** 個人ごとのオーバーライド一覧。 */
    get overrides() {
      return this.state.overrides ?? [];
    }
    /** staffId の休みの形オーバーライドを取得（無ければ undefined）。 */
    overrideOf(staffId) {
      const entry = this.overrides.find((o) => o.staffId === staffId);
      return entry ? DayOffStyle.fromPlain(entry.style) : void 0;
    }
    /**
     * この勤務表でのその人の休みの形を解決する。
     * 優先順: overrides[staffId] → defaultDayOffStyle
     */
    dayOffStyleOf(staffId) {
      return this.overrideOf(staffId) ?? this.defaultDayOffStyle;
    }
    // ========== ミューテーション ==========
    withEnabled(enabled) {
      if (enabled === this.state.enabled)
        return this;
      return new DayOffPlacementConfig({ ...this.state, enabled });
    }
    withState(state) {
      return new DayOffPlacementConfig(state);
    }
    withDefaultDayOffStyle(style) {
      if (style.equals(this.defaultDayOffStyle))
        return this;
      return new DayOffPlacementConfig({ ...this.state, defaultStyle: style });
    }
    /** staffId の休みの形を上書きする。undefined で上書きを解除。不変。 */
    withOverride(staffId, style) {
      const existing = this.overrides;
      if (style === void 0) {
        if (!existing.some((o) => o.staffId === staffId))
          return this;
        return new DayOffPlacementConfig({
          ...this.state,
          overrides: existing.filter((o) => o.staffId !== staffId)
        });
      }
      const entry = { staffId, style: style.toPlain() };
      const found = existing.some((o) => o.staffId === staffId);
      const overrides = found ? existing.map((o) => o.staffId === staffId ? entry : o) : [...existing, entry];
      return new DayOffPlacementConfig({ ...this.state, overrides });
    }
    // ========== シリアライズ ==========
    statePlain() {
      return {
        enabled: this.state.enabled,
        defaultStyle: this.state.defaultStyle?.toPlain(),
        overrides: this.state.overrides && this.state.overrides.length > 0 ? this.state.overrides : void 0
      };
    }
    static fromPlain(state) {
      const s = state;
      return new DayOffPlacementConfig({
        enabled: s.enabled ?? true,
        defaultStyle: s.defaultStyle ? DayOffStyle.fromPlain(s.defaultStyle) : void 0,
        overrides: s.overrides
      });
    }
  }
  const deserializers$1 = {
    [MaxConsecutiveWorkdaysConfig.KEY]: MaxConsecutiveWorkdaysConfig.fromPlain,
    [MinMonthlyDayOffConfig.KEY]: MinMonthlyDayOffConfig.fromPlain,
    [MaxDayOffPerDayConfig.KEY]: MaxDayOffPerDayConfig.fromPlain,
    [ShiftWishConfig.KEY]: ShiftWishConfig.fromPlain,
    [AllowedShiftConfig.KEY]: AllowedShiftConfig.fromPlain,
    [StarPriorityConfig.KEY]: StarPriorityConfig.fromPlain,
    [LeaderRulesConfig.KEY]: LeaderRulesConfig.fromPlain,
    [ShiftIntervalConfig.KEY]: ShiftIntervalConfig.fromPlain,
    [DayOffPlacementConfig.KEY]: DayOffPlacementConfig.fromPlain
  };
  const hotelConfigDeserializer = (key, state) => {
    const fn = deserializers$1[key];
    return fn ? fn(state) : void 0;
  };
  const deserializers = {
    [MaxConsecutiveWorkdaysConfig.KEY]: MaxConsecutiveWorkdaysConfig.fromPlain,
    [MinMonthlyDayOffConfig.KEY]: MinMonthlyDayOffConfig.fromPlain,
    [ShiftWishConfig.KEY]: ShiftWishConfig.fromPlain,
    [AllowedShiftConfig.KEY]: AllowedShiftConfig.fromPlain,
    [StarPriorityConfig.KEY]: StarPriorityConfig.fromPlain,
    [LeaderRulesConfig.KEY]: LeaderRulesConfig.fromPlain,
    [AffinityRulesConfig.KEY]: AffinityRulesConfig.fromPlain
  };
  const governmentConfigDeserializer = (key, state) => {
    const fn = deserializers[key];
    return fn ? fn(state) : void 0;
  };
  const VOCABULARY_BY_FORMAT = {
    hotel: hotelConfigDeserializer,
    government: governmentConfigDeserializer,
    // 病院固有の制約（勤務帯構成・準夜→深夜の組）を移すまでは、ホテルと同じものを持つ
    hospital: hotelConfigDeserializer
  };
  const allConfigDeserializer = (key, state) => {
    for (const vocabulary of new Set(Object.values(VOCABULARY_BY_FORMAT))) {
      const config = vocabulary(key, state);
      if (config)
        return config;
    }
    return void 0;
  };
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
  function isV2(plain) {
    return typeof plain === "object" && plain !== null && "version" in plain && plain.version === 2;
  }
  class ConstraintSet {
    state;
    constructor(state) {
      this.state = state;
    }
    /**
     * 既定値だけの制約セット。
     * deserializer を渡すと、その形態が持つ config だけを含む（constraintVocabularyOf）。
     * 省略すると全 config 入り（テスト・フォールバック用）。
     */
    static empty(id, deserializer) {
      const all = [
        [MaxConsecutiveWorkdaysConfig.KEY, new MaxConsecutiveWorkdaysConfig({ days: DEFAULT_MAX_CONSECUTIVE_WORKDAYS })],
        [MinMonthlyDayOffConfig.KEY, new MinMonthlyDayOffConfig({ days: DEFAULT_MIN_MONTHLY_DAY_OFF })],
        [MaxDayOffPerDayConfig.KEY, new MaxDayOffPerDayConfig({ count: DEFAULT_MAX_DAY_OFF_PER_DAY })],
        [ShiftWishConfig.KEY, new ShiftWishConfig({ enabled: true })],
        [AllowedShiftConfig.KEY, new AllowedShiftConfig({ enabled: true })],
        [StarPriorityConfig.KEY, new StarPriorityConfig({ enabled: false })],
        [LeaderRulesConfig.KEY, new LeaderRulesConfig({ rules: [] })],
        [ShiftIntervalConfig.KEY, new ShiftIntervalConfig({
          rules: DEFAULT_SHIFT_INTERVAL_RULES.map((r) => new ShiftIntervalRule(r))
        })],
        [AffinityRulesConfig.KEY, new AffinityRulesConfig({ rules: [], anchors: [] })],
        [DayOffPlacementConfig.KEY, new DayOffPlacementConfig({ enabled: true })]
      ];
      const entries = deserializer ? all.filter(([key, config]) => deserializer(key, config.statePlain()) !== void 0) : all;
      return new ConstraintSet({ id, configs: new Map(entries) });
    }
    /** リポジトリのキー。"global" か scheduleId。 */
    get id() {
      return this.state.id;
    }
    /**
     * id を差し替えた新しいセットを返す（Config はそのまま）。
     * グローバルのテンプレート → 勤務表ごとの独自セット を作るのに使う。不変。
     */
    withId(newId) {
      return new ConstraintSet({ ...this.state, id: newId });
    }
    // ========== Config アクセス ==========
    /** キーで Config を取得 */
    getConfig(key) {
      return this.state.configs.get(key);
    }
    /** Config を差し替えた新しいセットを返す */
    withConfig(config) {
      const configs = new Map(this.state.configs);
      configs.set(config.key, config);
      return new ConstraintSet({ ...this.state, configs });
    }
    /**
     * キーを指定して Config を更新する汎用メソッド。
     * Config が見つからなければ自分自身を返す。
     */
    updateConfig(key, fn) {
      const config = this.getConfig(key);
      if (!config)
        return this;
      const updated = fn(config);
      if (updated === config)
        return this;
      return this.withConfig(updated);
    }
    // ========== 互換ゲッター（消費者 API） ==========
    /** 連勤上限（日数）。既定 5。 */
    get maxConsecutiveWorkdays() {
      return this.getConfig(MaxConsecutiveWorkdaysConfig.KEY)?.state.days ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS;
    }
    /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うか。既定 false。 */
    get useStarPriority() {
      return this.getConfig(StarPriorityConfig.KEY)?.state.enabled ?? false;
    }
    /** シフト希望との食い違いを違反として見るか。既定 true。 */
    get checkShiftWish() {
      return this.getConfig(ShiftWishConfig.KEY)?.state.enabled ?? true;
    }
    /** 休みの形（分散型／連休型）を違反として見るか。既定 true。 */
    get checkDayOffPlacement() {
      return this.getConfig(DayOffPlacementConfig.KEY)?.state.enabled ?? true;
    }
    /** 全体の休みの形のデフォルト。既定は分散型。 */
    get defaultDayOffStyle() {
      const config = this.getConfig(DayOffPlacementConfig.KEY);
      return config?.defaultDayOffStyle ?? DayOffStyle.DEFAULT;
    }
    /** staffId の休みの形オーバーライドを取得（無ければ undefined）。 */
    dayOffStyleOverrideOf(staffId) {
      return this.getConfig(DayOffPlacementConfig.KEY)?.overrideOf(staffId);
    }
    /** 個人ごとの休みの形オーバーライド一覧。 */
    get dayOffStyleOverrides() {
      return this.getConfig(DayOffPlacementConfig.KEY)?.overrides ?? [];
    }
    /**
     * この勤務表でのその人の休みの形を解決する。
     * 優先順: overrides[staffId] → defaultDayOffStyle
     */
    dayOffStyleOf(staffId) {
      const config = this.getConfig(DayOffPlacementConfig.KEY);
      return config?.dayOffStyleOf(staffId) ?? DayOffStyle.DEFAULT;
    }
    /** 可能勤務帯の外に入れたら違反として見るか。既定 true。 */
    get checkAllowedShift() {
      return this.getConfig(AllowedShiftConfig.KEY)?.state.enabled ?? true;
    }
    /** 月の最低休日数。既定 8。 */
    get minMonthlyDayOff() {
      return this.getConfig(MinMonthlyDayOffConfig.KEY)?.state.days ?? DEFAULT_MIN_MONTHLY_DAY_OFF;
    }
    /** 1日に休んでよい人数の上限。既定 8。 */
    get maxDayOffPerDay() {
      return this.getConfig(MaxDayOffPerDayConfig.KEY)?.state.count ?? DEFAULT_MAX_DAY_OFF_PER_DAY;
    }
    /** 勤務間インターバルのルール。config が無ければ空（deserializer が除外した形態）。 */
    get shiftIntervalRules() {
      return this.getConfig(ShiftIntervalConfig.KEY)?.rules ?? [];
    }
    /** ルールキーで勤務間インターバルのルールを取得。 */
    shiftIntervalRule(key) {
      return this.getConfig(ShiftIntervalConfig.KEY)?.rule(key);
    }
    /** 責任者ルール（並び順のまま）。 */
    get leaderRules() {
      return this.getConfig(LeaderRulesConfig.KEY)?.rules ?? [];
    }
    /** ロールキーでルールを取得。 */
    leaderRule(key) {
      return this.getConfig(LeaderRulesConfig.KEY)?.rule(key);
    }
    /** 相性ルール（斥力ペア）。 */
    get affinityRules() {
      return this.getConfig(AffinityRulesConfig.KEY)?.state.rules ?? [];
    }
    /** 相性ルールを追加。同じペアが既にあれば何もしない。 */
    addAffinityRule(rule) {
      return this.updateConfig(AffinityRulesConfig.KEY, (c) => c.addRule(rule));
    }
    /** 指定ペアの相性ルールを削除。 */
    removeAffinityRule(staffIdA, staffIdB) {
      return this.updateConfig(AffinityRulesConfig.KEY, (c) => c.removeRule(staffIdA, staffIdB));
    }
    // ========== 制約の組み立て ==========
    /**
     * この集約が管理する**全制約**を ScheduleConstraint[] として返す。
     * 各 Config に build を頼み、結果を平坦にするだけ。
     * 消費者（赤線表示・候補計算・自動シフト）はこれだけを呼べばよい。
     */
    allConstraints(sources) {
      return [...this.state.configs.values()].flatMap((c) => c.build(sources));
    }
    // ========== 互換ミューテーション（消費者 API） ==========
    /** 連勤上限を変えた新しいセットを返す。不変。 */
    withMaxConsecutiveWorkdays(days) {
      return this.updateConfig(MaxConsecutiveWorkdaysConfig.KEY, (c) => c.withState({ days }));
    }
    /** 月の最低休日数を変えた新しいセットを返す。不変。 */
    withMinMonthlyDayOff(days) {
      return this.updateConfig(MinMonthlyDayOffConfig.KEY, (c) => c.withState({ days }));
    }
    /** 1日に休んでよい人数の上限を変えた新しいセットを返す。不変。 */
    withMaxDayOffPerDay(count) {
      return this.updateConfig(MaxDayOffPerDayConfig.KEY, (c) => c.withState({ count }));
    }
    /** シフト希望との食い違いを違反として見るかを変える。不変。 */
    withCheckShiftWish(check) {
      return this.updateConfig(ShiftWishConfig.KEY, (c) => c.withState({ enabled: check }));
    }
    /** 休みの形（分散型／連休型）を違反として見るかを変える。不変。 */
    withCheckDayOffPlacement(check) {
      return this.updateConfig(DayOffPlacementConfig.KEY, (c) => c.withEnabled(check));
    }
    /** 全体の休みの形のデフォルトを変えた新しいセットを返す。不変。 */
    withDefaultDayOffStyle(style) {
      return this.updateConfig(DayOffPlacementConfig.KEY, (c) => c.withDefaultDayOffStyle(style));
    }
    /** staffId の休みの形を上書きする。undefined で上書きを解除。不変。 */
    withDayOffStyleOverride(staffId, style) {
      return this.updateConfig(DayOffPlacementConfig.KEY, (c) => c.withOverride(staffId, style));
    }
    /** 可能勤務帯の外に入れたら違反として見るかを変える。不変。 */
    withCheckAllowedShift(check) {
      return this.updateConfig(AllowedShiftConfig.KEY, (c) => c.withState({ enabled: check }));
    }
    /** 前月の確定版から引き継いだ★を自動シフトの優先度に使うかを変える。不変。 */
    withUseStarPriority(use) {
      return this.updateConfig(StarPriorityConfig.KEY, (c) => c.withState({ enabled: use }));
    }
    // ========== 責任者ルール操作（LeaderRulesConfig に委譲） ==========
    /** そのルールの候補者に staffId を加える。新インスタンスを返す。 */
    addLeader(ruleKey, staffId) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.addLeader(ruleKey, staffId));
    }
    /** そのルールの候補者から staffId を外す。新インスタンスを返す。 */
    removeLeader(ruleKey, staffId) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.removeLeader(ruleKey, staffId));
    }
    /**
     * その人をすべての責任者ルール＋相性ルールから外す。変わらなければ自分自身を返す。不変。
     */
    removeStaff(staffId) {
      let result = this.updateConfig(LeaderRulesConfig.KEY, (c) => c.removeStaff(staffId));
      result = result.updateConfig(AffinityRulesConfig.KEY, (c) => c.removeStaff(staffId));
      return result;
    }
    /** 責任者ルールを新規追加する（同じ key が既にあれば無視）。新インスタンスを返す。 */
    addRule(rule) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.addRule(rule));
    }
    /** 責任者ルールを丸ごと削除する。新インスタンスを返す。 */
    removeRule(ruleKey) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.removeRule(ruleKey));
    }
    /** ルールの担当勤務帯を変える。新インスタンスを返す。 */
    setRuleShift(ruleKey, shiftId) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.mapRule(ruleKey, (r) => r.withShiftId(shiftId)));
    }
    /** ルールの表示ラベルを変える。新インスタンスを返す。 */
    setRuleLabel(ruleKey, label) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.mapRule(ruleKey, (r) => r.withLabel(label)));
    }
    /** ルールの最低必要人数を変える。新インスタンスを返す。 */
    setRuleMinCount(ruleKey, minCount) {
      return this.updateConfig(LeaderRulesConfig.KEY, (c) => c.mapRule(ruleKey, (r) => r.withMinCount(minCount)));
    }
    // ========== シリアライズ ==========
    toPlain() {
      const configs = [];
      for (const config of this.state.configs.values()) {
        configs.push({ key: config.key, state: config.statePlain() });
      }
      return { version: 2, id: this.state.id, configs };
    }
    static fromPlain(plain, deserializer = allConfigDeserializer) {
      if (isV2(plain)) {
        return ConstraintSet.fromPlainV2(plain, deserializer);
      }
      return ConstraintSet.fromPlainV1(plain);
    }
    static fromPlainV2(plain, deserializer) {
      const configs = /* @__PURE__ */ new Map();
      for (const entry of plain.configs) {
        const config = deserializer(entry.key, entry.state);
        if (config)
          configs.set(entry.key, config);
      }
      return new ConstraintSet({ id: plain.id, configs });
    }
    static fromPlainV1(plain) {
      const configs = /* @__PURE__ */ new Map();
      configs.set(MaxConsecutiveWorkdaysConfig.KEY, new MaxConsecutiveWorkdaysConfig({
        days: plain.maxConsecutiveWorkdays ?? DEFAULT_MAX_CONSECUTIVE_WORKDAYS
      }));
      configs.set(MinMonthlyDayOffConfig.KEY, new MinMonthlyDayOffConfig({
        days: plain.minMonthlyDayOff ?? DEFAULT_MIN_MONTHLY_DAY_OFF
      }));
      configs.set(MaxDayOffPerDayConfig.KEY, new MaxDayOffPerDayConfig({
        count: plain.maxDayOffPerDay ?? DEFAULT_MAX_DAY_OFF_PER_DAY
      }));
      configs.set(ShiftWishConfig.KEY, new ShiftWishConfig({ enabled: plain.checkShiftWish ?? true }));
      configs.set(AllowedShiftConfig.KEY, new AllowedShiftConfig({ enabled: plain.checkAllowedShift ?? true }));
      configs.set(StarPriorityConfig.KEY, new StarPriorityConfig({ enabled: plain.useReportPriority ?? false }));
      configs.set(LeaderRulesConfig.KEY, new LeaderRulesConfig({
        rules: plain.leaderRules.map((r) => ShiftLeaderRule.fromPlain(r))
      }));
      configs.set(ShiftIntervalConfig.KEY, new ShiftIntervalConfig({
        rules: (plain.shiftIntervalRules ?? DEFAULT_SHIFT_INTERVAL_RULES).map((r) => new ShiftIntervalRule(r))
      }));
      return new ConstraintSet({ id: plain.id, configs });
    }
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
    const { schedule, constraints, workShifts, dayOffReasons, excludePlainDayOff } = input;
    const blocked = evaluateCellCandidates(schedule, constraints, dead.staffId, dead.day, workShifts, dayOffReasons, excludePlainDayOff);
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
    const values = enumerateCellCandidates(workShifts, dayOffReasons, excludePlainDayOff).filter((cell) => cell.kind !== "undecided");
    const repairs = [];
    for (const probe of probes.values()) {
      const current = schedule.statusOf(probe.staffId, probe.day);
      for (const value of values) {
        if (shiftCellsEqual(current, value))
          continue;
        const probed = schedule.setCell(probe.staffId, probe.day, value);
        const unlocks = legalCandidatesFor(probed, constraints, dead.staffId, dead.day, workShifts, dayOffReasons, excludePlainDayOff);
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
    /** 空欄か */
    isEmpty(symbol) {
      return symbol.trim() === "" || this.interpret(symbol)?.kind === "empty";
    }
    /** ドメインの値から記号へ逆引き（エクスポート用）。見つからなければ undefined */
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
    if (text.includes("か")) {
      return text.split("か").map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }
  function wishKeyForAttendanceKind(kind) {
    return kind.category === "work" ? `work:${kind.id}` : `day-off:${kind.id}`;
  }
  function entryFromAttendanceKind(kind) {
    const timeNote = kind.timeRangeLabel ? `（${kind.timeRangeLabel}）` : "";
    return {
      symbol: kind.shortName,
      interpretation: {
        kind: "wish",
        options: [
          { optionKey: wishKeyForAttendanceKind(kind), preference: "want" }
        ]
      },
      label: `${kind.name}${timeNote}`
    };
  }
  function buildSymbolEntriesFromAttendanceKindSet(set) {
    const entries = [];
    for (const kind of set.kinds) {
      const primary = entryFromAttendanceKind(kind);
      entries.push(primary);
      for (const alias of kind.aliases) {
        entries.push({ ...primary, symbol: alias });
      }
    }
    return entries;
  }
  function buildSymbolMappingFromAttendanceKindSet(set, extraEntries = []) {
    return new SymbolMapping({
      entries: [
        ...buildSymbolEntriesFromAttendanceKindSet(set),
        ...extraEntries
      ]
    });
  }
  buildSymbolMappingFromAttendanceKindSet(createGovernmentAttendanceKindSet("_symbol-mapping"));
  const buildShiftLookups = (workShifts) => ({
    shiftIdsOf: (shiftName) => workShifts.filter((w) => w.name === shiftName).map((w) => w.id),
    shiftNameById: new Map(workShifts.map((w) => [w.id, w.name]))
  });
  function rebuildContext(request) {
    const schedule = SchedulingTable.fromPlain(request.schedule);
    const workShifts = request.workShifts.map((state) => new WorkShift(state));
    const wishByStaff = /* @__PURE__ */ new Map();
    for (const plain of request.wishes) {
      const wish = StaffPeriodShiftWish.fromPlain(plain);
      wishByStaff.set(wish.staffId, wish);
    }
    const constraintSet = request.constraints ? ConstraintSet.fromPlain(request.constraints) : ConstraintSet.empty("fallback");
    const staffGroup = request.staffGroup ? WorkingStaffGroup.fromPlain(request.staffGroup) : void 0;
    const { shiftIdsOf, shiftNameById } = buildShiftLookups(workShifts);
    const attendanceKinds = request.attendanceKinds?.map((state) => new AttendanceKind(state));
    return {
      schedule,
      workShifts,
      staffIds: request.staffIds,
      dayOffReasons: request.dayOffReasons,
      excludePlainDayOff: request.excludePlainDayOff,
      constraints: constraintSet.allConstraints({
        shiftIdsOf,
        shiftNameById,
        vocabulary: ShiftVocabulary.of(workShifts, attendanceKinds ?? []),
        wishByStaff,
        staffGroup,
        attendanceKinds
      })
    };
  }
  function computeCandidatesFor(request) {
    const ctx2 = rebuildContext(request);
    if (request.previous && request.changed) {
      return recomputeCandidates(ScheduleCandidates.fromPlain(request.previous), ctx2, request.changed.map((cell) => ({
        staffId: cell.staffId,
        day: WorkingDay.fromKey(cell.dayKey)
      }))).toPlain();
    }
    return computeAllCandidates(ctx2).toPlain();
  }
  function diagnoseDeadCellFor(request, deadCell) {
    return deadCellDiagnosisToPlain(findRepairsForDeadCell(rebuildContext(request), {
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
//# sourceMappingURL=candidates.worker-DE9FJZeM.js.map
