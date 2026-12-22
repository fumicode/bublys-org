import { type Cell, stepCell } from './cells.js';
import type { Mandara } from './Mandara.js';

export type ViewpointState = {
  /** 今いる泡 */
  readonly currentId: string;
  /**
   * カーソルがどの中心の 9 マスにあるか。`null` は今いる泡そのものの 9 マス。
   * 文字列は、今いる泡の中身の中の物（その物を中心にした 9 マス）── そこを指している間、膜は開いている
   */
  readonly center: string | null;
  /** カーソルのあるマス */
  readonly cursor: Cell;
  /** 膜が開いているか */
  readonly open: boolean;
  /**
   * 寄せ留めた泡（複数可）。今いる泡とは別に、膜が開いたまま、留めたときの大きさより縮まないでいる泡。
   * 泡と泡のあいだで物を運ぶとき、運び先も開いておくためのもの。フォーカスではない（広がらない）
   */
  readonly held: readonly string[];
  /** 寄せ留めたときの縮尺（泡ごと）。これより小さくはしない。無ければ下限なし */
  readonly floors: Readonly<Record<string, number>>;
};
export type ViewpointPlain = Omit<ViewpointState, 'center' | 'held' | 'floors'> & {
  readonly center?: string | null;
  readonly held?: readonly string[];
  readonly floors?: Readonly<Record<string, number>>;
};

/**
 * 視点。動かしても泡の位置は書かない。視点も泡の席と同じく「中心＋マス」で言う。
 *
 * 規則：
 * - 膜が開くのは「今いる泡」。カーソルが泡のまわりのマスへ動けば閉じる
 * - **物のそばに浮いている泡が開いている間、それを浮かせている泡も開いたまま**（{@link openIds}）。
 *   浮いている泡は親の一部として使うものなので、行き来で親の膜を閉じない
 * - **掴んでいる泡（{@link held}）は、視点がどこへ動いても膜が開いたまま**。放すまで続く
 */
export class Viewpoint {
  constructor(readonly state: ViewpointState) {}

  static at(currentId: string, cursor: Cell = 5): Viewpoint {
    return new Viewpoint({ currentId, center: null, cursor, open: false, held: [], floors: {} });
  }
  get currentId() { return this.state.currentId; }
  get center() { return this.state.center; }
  get cursor() { return this.state.cursor; }
  get isOpen() { return this.state.open; }
  /** カーソルが、今いる泡の中身の中の物のまわりを指しているか */
  get isAroundObject() { return this.state.center !== null; }
  /** 掴んでいる泡 */
  get held(): readonly string[] { return this.state.held; }
  isHeld(id: string): boolean { return this.state.held.includes(id); }
  /** 寄せ留めた泡ごとの、縮尺の下限（留めたときの縮尺） */
  get heldFloors(): ReadonlyMap<string, number> {
    return new Map(this.state.held.map((id) => [id, this.state.floors[id] ?? 0]));
  }

  /** 視点を動かす。掴んでいる泡は、視点がどこへ動いても掴んだまま */
  private to(currentId: string, cursor: Cell, open = false, center: string | null = null): Viewpoint {
    return new Viewpoint({ currentId, center, cursor, open: center !== null ? true : open && cursor === 5, held: this.state.held, floors: this.state.floors });
  }

  /**
   * 寄せ留める。`scale` は今の縮尺 ── 留めたあとは、これより縮まない（広がりもしない。フォーカスではない）。
   * もう留めていれば何も変えない。視点は動かさない
   */
  hold(id: string, scale = 0): Viewpoint {
    if (this.isHeld(id)) return this;
    return new Viewpoint({ ...this.state, held: [...this.state.held, id], floors: { ...this.state.floors, [id]: scale } });
  }

  /** 寄せ留める／外す（留めていれば外す）。視点は動かさない */
  toggleHold(id: string, scale = 0): Viewpoint {
    if (!this.isHeld(id)) return this.hold(id, scale);
    const { [id]: _gone, ...floors } = this.state.floors;
    return new Viewpoint({ ...this.state, held: this.state.held.filter((h) => h !== id), floors });
  }

  /**
   * いま膜が開いている泡：今いる泡（膜を開いていれば）と、掴んでいる泡。
   * それぞれ、浮いている泡なら浮かせている泡をたどった先まで開く
   */
  openIds(m: Mandara): string[] {
    const ids = new Set<string>();
    for (const id of this.isOpen ? [this.currentId, ...this.held] : this.held) {
      let b = m.find(id);
      while (b && !ids.has(b.id)) {
        ids.add(b.id);
        const f = m.floatRootOf(b.id);
        b = f?.parentId ? m.find(f.parentId) : undefined;
      }
    }
    return [...ids];
  }

  /** カーソルを1マス送る（同じ中心の 9 マスの中で）。泡のまわりのマスへ動けば膜は閉じる */
  move(dx: number, dy: number): Viewpoint {
    const next = stepCell(this.cursor, dx, dy);
    if (this.isAroundObject && next === 5) return this;          // 物のまわりの中心は物そのもの
    return this.to(this.currentId, next, this.isOpen, this.center);
  }
  /** カーソルをそのマスへ置く */
  pointAt(cell: Cell): Viewpoint { return this.to(this.currentId, cell, this.isOpen, this.center); }

  /**
   * 5：カーソルのマスへ入る。
   * - 泡のまわりのマス → その泡へ入る／中心 → 膜を開く
   * - 膜が開いていて、物のそばに浮いている泡があれば → いちばん最近触った泡の、物のまわりへ
   * - 物のまわりのマス → そこに座っている泡へ入る（浮かせている泡は開いたまま）
   */
  enter(m: Mandara): Viewpoint {
    if (this.isAroundObject) {
      const seat = m.at(this.currentId, this.cursor, this.center);
      if (!seat) return this;
      const target = seat.isGroup ? m.childrenOf(seat.id).sort((a, b) => b.touched - a.touched)[0] : seat;
      return target ? this.to(target.id, 5, true) : this;
    }
    if (this.isOpen) {
      const recent = m.childrenOf(this.currentId).filter((b) => b.isAroundObject).sort((a, b) => b.touched - a.touched)[0];
      return recent ? this.to(this.currentId, recent.cell, true, recent.center) : this;
    }
    if (this.cursor === 5) {
      if (m.get(this.currentId).hasSelf) return this.to(this.currentId, 5, true);
      // 中身を持たない泡（並び・その他）の中心のマスに座っている泡へ入る
      const core = m.at(this.currentId, 5);
      return core ? this.to(core.id, 5) : this;
    }
    const child = m.at(this.currentId, this.cursor);
    return child ? this.to(child.id, 5) : this;
  }
  /**
   * 0：1 つ外へ。
   * 物のまわり → 中心へ／浮いている泡 → 浮かせている泡へ（開いたまま）／膜が開いている → 閉じる／閉じている → 親へ出る
   */
  exit(m: Mandara): Viewpoint {
    if (this.isAroundObject) return this.to(this.currentId, 5, true);
    const me = m.get(this.currentId);
    // 物のまわりに座っている泡 → その物を持つ泡へ（開いたまま）。その泡の子・並びの中の泡は、ふつうに親へ出る
    if (me.isAroundObject && me.parentId) return this.to(me.parentId, 5, true);
    if (this.isOpen) return this.to(this.currentId, 5);
    return me.parentId ? this.to(me.parentId, me.cell) : this.to(this.currentId, 5);
  }
  closed(): Viewpoint { return this.to(this.currentId, this.isAroundObject ? 5 : this.cursor); }

  /** その泡を見る：泡のまわりの泡ならカーソルに載せ（親の 9 マスを見る）、浮いている泡ならそこへ入る */
  lookAt(m: Mandara, id: string): Viewpoint {
    const b = m.get(id);
    if (m.isFloating(id)) return this.to(id, 5, true);
    return b.parentId ? this.to(b.parentId, b.cell) : this.to(b.id, 5);
  }
  /** その泡へ入る */
  into(id: string, open = false): Viewpoint { return this.to(id, 5, open); }

  /**
   * 膜（閉じた泡）を押した。
   * - 浮いている泡 → 入って膜が開く（1 回で使える。浮かせている泡も開いたまま）
   * - 今いる泡の中身 → 膜が開く
   * - カーソルの載っている子 → 入って膜が開く／ほかの子 → カーソルがそこへ行く
   * - 先祖 → そこへ出る／それ以外 → その泡をカーソルに載せる
   */
  tap(m: Mandara, id: string): Viewpoint {
    const b = m.get(id);
    if (m.isFloating(id)) return this.to(id, 5, true);
    if (id === this.currentId) return b.hasSelf ? this.to(id, 5, true) : this.to(id, 5);
    if (b.parentId === this.currentId) {
      return b.cell === this.cursor && !this.isAroundObject ? this.to(id, 5, b.hasSelf) : this.to(this.currentId, b.cell);
    }
    if (m.isWithin(this.currentId, id)) return this.to(id, 5);
    return this.lookAt(m, id);
  }

  /** 泡が消えたあとの立て直し。今いる泡が消えていたら、残っている先祖へ出る */
  reconcile(before: Mandara, after: Mandara): Viewpoint {
    // 消えた泡は掴んでいられない
    if (this.held.some((id) => !after.has(id))) {
      return new Viewpoint({ ...this.state, held: this.held.filter((id) => after.has(id)) }).reconcile(before, after);
    }
    if (after.has(this.currentId)) {
      // 指していた物のまわりに、もう誰も居なければ中心へ戻る
      if (this.isAroundObject && !after.childrenOf(this.currentId).some((b) => b.center === this.center)) {
        return this.to(this.currentId, 5, true);
      }
      return this;
    }
    const path = before.ancestorsOf(this.currentId);
    const i = path.findIndex((b) => after.has(b.id));
    if (i <= 0) return this.to(after.rootId, 5);
    const gone = path[i - 1];
    if (!before.isFloating(gone.id)) return this.to(path[i].id, gone.cell);
    return this.to(after.stageOf(path[i].id), 5, true);
  }

  toPlain(): ViewpointPlain { return { ...this.state }; }
  static fromPlain(plain: ViewpointPlain): Viewpoint {
    return new Viewpoint({ ...plain, center: plain.center ?? null, held: plain.held ?? [], floors: plain.floors ?? {} });
  }
}
