/**
 * WorkShiftSet — 勤務帯セット（勤務帯の集約）
 *
 * 木構造: セット > 勤務帯名（文字列） > 開始時刻（時）。
 * 内部は個々の勤務帯（WorkShift）を平坦なリストで保持し、常に開始時刻の昇順で返す。
 * 同じ名前の勤務帯が開始時刻違いで複数あってよい（例: 早番7:00 と 早番8:00）。
 * 表示側は groupedByName() で「連続する同名」をまとめられる（可能勤務帯バブルの colspan）。
 *
 * 用途は2通り:
 *   - グローバルのテンプレート（id = "global"）
 *   - 勤務表ごとの独自セット（id = scheduleId）。勤務表作成時にグローバルをコピーして作る。
 *
 * 各勤務帯の id は編集（改名・時刻変更・並び替え）で不変。割当・可能勤務帯が id で参照するため。
 *
 * state は勤務帯をインスタンスで保持する。シリアライズ用に入れ子まで plain な
 * {@link WorkShiftSetPlain} を別途定義し、toPlain() / fromPlain() で橋渡しする。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */
import { WorkShift, type WorkShiftState } from "./WorkShift.js";

/** state：勤務帯はインスタンスで保持する */
export type WorkShiftSetState = {
  id: string;
  /** 勤務帯（順不同で保持。参照時に開始時刻昇順へ整列する） */
  shifts: WorkShift[];
};

/** シリアライズ用：入れ子まで全部 plain */
export type WorkShiftSetPlain = {
  id: string;
  shifts: WorkShiftState[];
};

/** 開始時刻昇順（同時刻は名前→id で安定化） */
function compareShift(a: WorkShift, b: WorkShift): number {
  if (a.startMinute !== b.startMinute) return a.startMinute - b.startMinute;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export class WorkShiftSet {
  constructor(readonly state: WorkShiftSetState) {}

  /** 勤務帯の配列からセットを作る */
  static of(id: string, shifts: WorkShift[]): WorkShiftSet {
    return new WorkShiftSet({ id, shifts: [...shifts] });
  }

  get id(): string {
    return this.state.id;
  }

  /** 開始時刻昇順に整列した勤務帯 */
  get shifts(): WorkShift[] {
    return [...this.state.shifts].sort(compareShift);
  }

  /** 開始時刻昇順の勤務帯ID一覧 */
  shiftIds(): string[] {
    return this.shifts.map((s) => s.id);
  }

  findById(id: string): WorkShift | undefined {
    return this.state.shifts.find((w) => w.id === id);
  }

  /**
   * 開始時刻昇順に並べたうえで「連続する同名」をまとめる。
   * 可能勤務帯バブルのヘッダで名前を colspan するために使う。
   * 例: [早番7:00, 早番8:00, 中番9:00] → [{早番,[7:00,8:00]}, {中番,[9:00]}]
   */
  groupedByName(): { name: string; shifts: WorkShift[] }[] {
    const groups: { name: string; shifts: WorkShift[] }[] = [];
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
  addShift(shift: WorkShift): WorkShiftSet {
    return new WorkShiftSet({
      ...this.state,
      shifts: [...this.state.shifts, shift],
    });
  }

  /** 勤務帯の名前を変えた新しいセットを返す。不変。 */
  rename(id: string, name: string): WorkShiftSet {
    return this.mapShift(id, (s) => s.rename(name));
  }

  /** 勤務帯の開始時刻を変えた新しいセットを返す（時・分指定、分は省略可）。不変。 */
  changeStart(id: string, start: { hour: number; minute?: number }): WorkShiftSet {
    return this.mapShift(id, (s) => s.changeStart(start));
  }

  /** 勤務帯を取り除いた新しいセットを返す。不変。 */
  remove(id: string): WorkShiftSet {
    return new WorkShiftSet({
      ...this.state,
      shifts: this.state.shifts.filter((s) => s.id !== id),
    });
  }

  /** id を差し替えた新しいセットを返す（勤務帯の id は維持）。グローバル→勤務表コピー用。不変。 */
  withId(newId: string): WorkShiftSet {
    return new WorkShiftSet({ id: newId, shifts: [...this.state.shifts] });
  }

  private mapShift(id: string, fn: (s: WorkShift) => WorkShift): WorkShiftSet {
    return new WorkShiftSet({
      ...this.state,
      shifts: this.state.shifts.map((s) => (s.id === id ? fn(s) : s)),
    });
  }

  // ========== シリアライズ ==========

  toPlain(): WorkShiftSetPlain {
    return {
      id: this.state.id,
      shifts: this.state.shifts.map((s) => s.state),
    };
  }

  static fromPlain(plain: WorkShiftSetPlain): WorkShiftSet {
    return new WorkShiftSet({
      id: plain.id,
      shifts: plain.shifts.map((s) => new WorkShift(s)),
    });
  }
}

/** ホテル用の既定の勤務帯セット（早番7:00・中番9:00・遅番13:00） */
export function createDefaultWorkShiftSet(id: string): WorkShiftSet {
  return WorkShiftSet.of(id, [
    WorkShift.of("early", "早番", { hour: 7 }, { aliases: ["hayaban", "haya"] }),
    WorkShift.of("middle", "中番", { hour: 9 }, { aliases: ["nakaban", "naka"] }),
    WorkShift.of("late", "遅番", { hour: 13 }, { aliases: ["osoban", "oso"] }),
  ]);
}

/**
 * 行政用の既定の勤務帯セット。
 * id は SymbolMapping のオプションキー（"shift-A" 等）と一致させている。
 */
export function createGovernmentWorkShiftSet(id: string): WorkShiftSet {
  return WorkShiftSet.of(id, [
    // 正規職員の勤務帯
    WorkShift.of("shift-A", "A勤務", { hour: 8, minute: 0 }, {
      shortName: "A",
      end: { hour: 16, minute: 45 },
    }),
    WorkShift.of("shift-B", "B勤務", { hour: 8, minute: 30 }, {
      shortName: "B",
      end: { hour: 17, minute: 15 },
    }),
    WorkShift.of("shift-E", "E勤務", { hour: 8, minute: 30 }, {
      shortName: "E",
      end: { hour: 17, minute: 15 },
    }),
    WorkShift.of("shift-H", "H勤務", { hour: 8, minute: 30 }, {
      shortName: "H",
      end: { hour: 17, minute: 15 },
      restTallyCategory: "週休",
    }),
    WorkShift.of("shift-h", "h勤務", { hour: 8, minute: 30 }, {
      shortName: "h",
      end: { hour: 17, minute: 15 },
      restTallyCategory: "祝・代",
    }),
    // 会計年度任用（時短勤務帯）
    WorkShift.of("shift-①", "①勤務", { hour: 8, minute: 30 }, {
      shortName: "①",
      end: { hour: 15, minute: 30 },
    }),
    WorkShift.of("shift-②", "②勤務", { hour: 9, minute: 0 }, {
      shortName: "②",
      end: { hour: 16, minute: 0 },
    }),
    WorkShift.of("shift-③", "③勤務", { hour: 10, minute: 15 }, {
      shortName: "③",
      end: { hour: 17, minute: 15 },
    }),
    WorkShift.of("shift-④", "④勤務", { hour: 10, minute: 0 }, {
      shortName: "④",
    }),
    WorkShift.of("shift-⑤", "⑤勤務", { hour: 10, minute: 30 }, {
      shortName: "⑤",
    }),
    WorkShift.of("shift-⑥", "⑥勤務", { hour: 9, minute: 0 }, {
      shortName: "⑥",
      end: { hour: 16, minute: 0 },
    }),
    WorkShift.of("shift-⑦", "⑦勤務", { hour: 10, minute: 0 }, {
      shortName: "⑦",
      end: { hour: 17, minute: 0 },
    }),
  ]);
}
