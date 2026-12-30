import { type Cell, OUTER_CELLS, cellDistance } from './cells.js';
import { type FloatAt, type Lean, MandaraBubble, type MandaraBubblePlain, NO_LEAN, type Seat } from './MandaraBubble.js';

/**
 * 道筋が言う「最初の子」の 1 つ：どの url を、どのマスに開くか。
 * `center` は中心にする物（中身の中の ObjectView の印）。言えば物のまわり＝手前に浮き、省けば泡のまわり
 */
export type FirstChild = { readonly url: string; readonly cell: Cell; readonly center?: string };

/**
 * url を「関係の名前」に解く。解けない url は null。
 * 置き場所には口を出さない（どこに置くかは場の前例が決める）。
 * ただし `firstChildren`（最初の子）は言える：その泡を新しく開いたとき、一緒に開く子と、そのマス。
 * それは最初の前例にすぎず、開いたあとはふつうの子（並べ替えればそちらを覚え、閉じても道連れにしない）。
 */
export type ResolveUrl = (url: string) => { readonly pattern: string; readonly firstChildren?: readonly FirstChild[] } | null;

export const GROUP_PATTERN = '(group)';
/**
 * 並び：同じ関係の泡が開かれて、同じ席に並んだもの。「その他」と同じく、自分の中身を持たない泡。
 * 関係の名前の頭にこれを付けたものが、並びの名前になる。
 */
export const ROW_PREFIX = '(row)';
/** 並びの席順：左から右へ、埋まったら下の段へ。中身を持たない泡は、中心のマスも席として使える */
const ROW_CELLS: readonly Cell[] = [4, 5, 6, 1, 2, 3, 7, 8, 9];
/** 物を中心にした 9 マスで、空きを探す順（下・右・上・左、それから斜め）。中心のマスは物そのもの */
const AROUND_OBJECT_CELLS: readonly Cell[] = [2, 6, 8, 4, 3, 9, 1, 7];

export type OpenOptions = {
  /** 落としたマス。指定すれば前例より優先 */
  readonly cell?: Cell;
  /** 同じ関係の泡があっても並びに加えず、別の席に置く（落としたとき・はじめの種） */
  readonly keep?: boolean;
  /** 同じ関係の泡がいたら、並べずに**中心を差し替える**（周りは関係をたどり直す） */
  readonly replace?: boolean;
  /** 前例が無いとき、このマスに近い空きへ出す */
  readonly near?: Cell;
  /**
   * 中心にする物（開いた元の中身の中の、押した ObjectView の印）。
   * 渡せば、その物を中心にした 9 マスに出る ── 物を避けて、物のそばに浮く。
   * 渡さなければ、開いた元の泡そのものを中心にした 9 マス（周りのマス）に出る。
   * どちらに出すかは前例が勝つ（物の周りに出していた関係を、泡の周りへ引き出したら、次も泡の周り）。
   */
  readonly center?: string;
};

export type OpenResult = {
  readonly mandara: Mandara;
  readonly id: string;
  /** 'existing' すでに開いていた / 'retargeted' 中心を差し替えた / 'created' 新しく開いた */
  readonly how: 'existing' | 'retargeted' | 'created';
};

export type MandaraState = {
  readonly bubbles: ReadonlyMap<string, MandaraBubble>;
  readonly rootId: string;
  readonly clock: number;
  readonly seq: number;
};

export type MandaraPlain = {
  readonly bubbles: readonly MandaraBubblePlain[];
  readonly rootId: string;
  readonly clock: number;
  readonly seq: number;
};

/** 書き換え中の下書き。Mandara のメソッドの中だけで使い、外へは新しい Mandara として出す */
class Draft {
  bubbles: Map<string, MandaraBubble>;
  clock: number;
  seq: number;
  constructor(readonly rootId: string, from: MandaraState) {
    this.bubbles = new Map(from.bubbles);
    this.clock = from.clock;
    this.seq = from.seq;
  }
  get(id: string): MandaraBubble {
    const b = this.bubbles.get(id);
    if (!b) throw new Error(`Mandara: 泡がありません: ${id}`);
    return b;
  }
  put(b: MandaraBubble) { this.bubbles.set(b.id, b); }
  children(parentId: string): MandaraBubble[] {
    return [...this.bubbles.values()].filter((b) => b.parentId === parentId);
  }
  /** その中心のまわりに座っている子 */
  around(parentId: string, center: string | null): MandaraBubble[] {
    return this.children(parentId).filter((b) => b.center === center);
  }
  at(parentId: string, cell: Cell, center: string | null = null): MandaraBubble | undefined {
    return this.around(parentId, center).find((b) => b.cell === cell);
  }
  /** その中心の 9 マスで、near に近い空き。中心のマスは中心のもの（中身を持たない泡を中心にしたときだけ空く） */
  freeCell(parentId: string, near: Cell = 6, center: string | null = null): Cell | null {
    const used = new Set(this.around(parentId, center).map((b) => b.cell));
    const order = center === null ? OUTER_CELLS : AROUND_OBJECT_CELLS;
    const free = order.filter((c) => !used.has(c));
    free.sort((a, b) => cellDistance(a, near) - cellDistance(b, near));   // sort は安定。同距離は並べた順
    return free[0] ?? null;
  }
  /** 並び（中身を持たない泡）の、次の席 */
  rowCell(rowId: string): Cell | null {
    const used = new Set(this.around(rowId, null).map((b) => b.cell));
    return ROW_CELLS.find((c) => !used.has(c)) ?? null;
  }
  /** 子が 1 つだけになった並び・その他は解く（残った子が席を継ぐ）。空なら消す */
  tidy(id: string | null): void {
    const g = id ? this.bubbles.get(id) : undefined;
    if (!g || !g.isGroup || !g.parentId) return;
    const kids = this.children(g.id);
    if (kids.length > 1) return;
    if (kids.length === 1) this.put(kids[0].placedAt(g.parentId, g.cell, g.center).leaning(g.lean));
    this.bubbles.delete(g.id);
    this.tidy(g.parentId);
  }
  /** 席を空ける。泡のまわりなら「その他」へ畳む。物のまわりなら、いちばん古く触った泡を泡のまわりへ出す */
  room(parentId: string, center: string | null): Cell {
    if (center === null) return this.makeRoom(parentId);
    const old = this.around(parentId, center).sort((a, b) => a.touched - b.touched)[0];
    const cell = old.cell;
    this.attach(parentId, old.id, 6, undefined, null);
    return cell;
  }
  create(url: string, pattern: string, group: boolean, openerId: string | null): MandaraBubble {
    const b = new MandaraBubble({
      id: `m${++this.seq}`, url, pattern, group, parentId: null, center: null, cell: 6, openerId,
      lean: NO_LEAN, floatAt: null, size: null, precedents: {}, touched: ++this.clock,
    });
    this.put(b);
    return b;
  }
  /** 9つ目から：いちばん古く触った泡を「その他」へ畳み、空いたマスを返す */
  makeRoom(parentId: string): Cell {
    const kids = this.around(parentId, null);
    let group = kids.find((b) => b.isGroup && b.pattern === GROUP_PATTERN);
    const old = kids.filter((b) => b !== group).sort((a, b) => a.touched - b.touched);
    if (!group) {
      const [a, b] = old;
      group = this.create(`group:${this.seq + 1}`, GROUP_PATTERN, true, null);
      this.put(group.placedAt(parentId, a.cell));
      this.attach(group.id, a.id, a.cell);
      this.attach(group.id, b.id, b.cell);
      return b.cell;
    }
    const a = old[0];
    this.attach(group.id, a.id, a.cell);
    return a.cell;
  }
  /** parent の席に着かせる。席が無ければ畳んで空ける */
  attach(parentId: string, id: string, near: Cell = 6, exact?: Cell, center: string | null = null): Cell {
    const me = this.get(id);
    this.put(me.placedAt(null, me.cell));                 // いったん席を立つ（自分の席を空きに数える）
    const cell = exact && exact !== 5 && !this.at(parentId, exact, center)
      ? exact
      : this.freeCell(parentId, near, center) ?? this.room(parentId, center);
    this.put(this.get(id).placedAt(parentId, cell, center));
    return cell;
  }
  remove(id: string) {
    for (const c of this.children(id)) this.remove(c.id);
    this.bubbles.delete(id);
  }
}

/**
 * 曼荼羅：泡の木。どの泡も 9 マスを持ち、中心は自分の中身、周りの 8 マスは子。
 * 不変な集約。操作は新しい Mandara を返す。視点（どこを見ているか）は持たない → Viewpoint。
 */
export class Mandara {
  private constructor(readonly state: MandaraState) {}

  static create(rootUrl: string, resolve: ResolveUrl): Mandara {
    const r = resolve(rootUrl);
    if (!r) throw new Error(`Mandara: 根の url が解けません: ${rootUrl}`);
    const root = new MandaraBubble({
      id: 'm1', url: rootUrl, pattern: r.pattern, group: false, parentId: null, center: null, cell: 5,
      openerId: null, lean: NO_LEAN, floatAt: null, size: null, precedents: {}, touched: 1,
    });
    return new Mandara({ bubbles: new Map([[root.id, root]]), rootId: root.id, clock: 1, seq: 1 });
  }

  /** 自分の中身を持たない根（海そのもの）。中心のマスは空く */
  static createSea(): Mandara {
    const root = new MandaraBubble({
      id: 'm1', url: 'sea:', pattern: GROUP_PATTERN, group: true, parentId: null, center: null, cell: 5,
      openerId: null, lean: NO_LEAN, floatAt: null, size: null, precedents: {}, touched: 1,
    });
    return new Mandara({ bubbles: new Map([[root.id, root]]), rootId: root.id, clock: 1, seq: 1 });
  }

  // ───── 読む ─────
  get rootId() { return this.state.rootId; }
  get root(): MandaraBubble { return this.get(this.state.rootId); }
  get size() { return this.state.bubbles.size; }
  has(id: string): boolean { return this.state.bubbles.has(id); }
  find(id: string): MandaraBubble | undefined { return this.state.bubbles.get(id); }
  get(id: string): MandaraBubble {
    const b = this.state.bubbles.get(id);
    if (!b) throw new Error(`Mandara: 泡がありません: ${id}`);
    return b;
  }
  all(): MandaraBubble[] { return [...this.state.bubbles.values()]; }
  childrenOf(id: string): MandaraBubble[] { return this.all().filter((b) => b.parentId === id); }
  /** その中心のまわりに座っている子（`null` は泡そのもののまわり） */
  around(id: string, center: string | null): MandaraBubble[] {
    return this.childrenOf(id).filter((b) => b.center === center);
  }
  /** 親の中身の中の物を中心にしている子の、中心の印（重ならないように 1 つずつ） */
  objectCentersOf(id: string): string[] {
    return [...new Set(this.childrenOf(id).map((b) => b.center).filter((c): c is string => c !== null))];
  }
  at(parentId: string, cell: Cell, center: string | null = null): MandaraBubble | undefined {
    return this.around(parentId, center).find((b) => b.cell === cell);
  }
  /**
   * その泡が載っている「舞台」── 物を中心に浮いている泡なら、浮かせている泡をたどった先。
   * 浮いている泡は親の中身の上に乗っているだけなので、画面の割り方を決めるのは舞台のほう。
   */
  stageOf(id: string): string {
    let cur = id;
    for (;;) {
      const f = this.floatRootOf(cur);
      if (!f || !f.parentId) return cur;
      cur = f.parentId;
    }
  }
  /** 物を中心に座っている泡（自分か、いちばん近い先祖）。浮いていなければ null */
  floatRootOf(id: string): MandaraBubble | null {
    for (const b of this.ancestorsOf(id)) if (b.isAroundObject) return b;
    return null;
  }
  /** 親の中身の上に浮いているか（物を中心に座っている泡そのもの、またはその並びの中の泡） */
  isFloating(id: string): boolean { return !!this.floatRootOf(id); }
  /** 自分から根へ */
  ancestorsOf(id: string): MandaraBubble[] {
    const out: MandaraBubble[] = [];
    let b = this.find(id);
    while (b) { out.push(b); b = b.parentId ? this.find(b.parentId) : undefined; }
    return out;
  }
  isWithin(id: string, ancestorId: string): boolean {
    return this.ancestorsOf(id).some((b) => b.id === ancestorId);
  }
  /**
   * 印を付けた泡を閉じると、一緒に消える泡（閉じれば配下も閉じるので、配下もみな）。
   * 値は、印の付いた泡から数えた深さ（0 ＝ 印の付いた泡そのもの）。いちばん近い印から数える。根は消えない
   */
  doomedBy(marks: Iterable<string>): Map<string, number> {
    const marked = new Set(marks), out = new Map<string, number>();
    for (const b of this.all()) {
      if (b.id === this.rootId) continue;
      const depth = this.ancestorsOf(b.id).findIndex((a) => a.id !== this.rootId && marked.has(a.id));
      if (depth >= 0) out.set(b.id, depth);
    }
    return out;
  }
  /** いくつもの泡を、1 度に閉じる（配下も一緒に。途中で居なくなった泡は飛ばす） */
  removeAll(ids: Iterable<string>): Mandara {
    return [...ids].reduce<Mandara>((m, id) => m.remove(id), this);
  }
  /** みなを含む、いちばん近い先祖（自分自身も含む）。無ければ根 */
  commonAncestorOf(ids: readonly string[]): string {
    const paths = ids.filter((id) => this.has(id)).map((id) => this.ancestorsOf(id).map((b) => b.id));
    if (!paths.length) return this.rootId;
    return paths[0].find((a) => paths.every((p) => p.includes(a))) ?? this.rootId;
  }
  findByUrl(url: string): MandaraBubble | undefined { return this.all().find((b) => b.url === url); }
  freeCell(parentId: string, near: Cell = 6): Cell | null {
    return new Draft(this.rootId, this.state).freeCell(parentId, near);
  }
  /** 前例：この場 → 親の場 → … と遡って、同じ関係を前に置いたマスを探す */
  precedentFor(openerId: string, pattern: string): Seat | null {
    for (const b of this.ancestorsOf(openerId)) {
      const seat = b.precedentFor(pattern);
      if (seat) return seat;
    }
    return null;
  }

  // ───── 書く（新しい Mandara を返す） ─────
  private draft(): Draft { return new Draft(this.rootId, this.state); }
  private commit(d: Draft): Mandara {
    return new Mandara({ bubbles: d.bubbles, rootId: this.rootId, clock: d.clock, seq: d.seq });
  }

  /**
   * 開く。開いた元を中心にした 9 マスのどこかに座る。
   * - 中心：`opt.center`（押した物）があれば物、無ければ開いた元の泡。**開き方が決める**。
   *   前例が中心を変えるのは、人が物のまわりから泡のまわりへ引き出していたときだけ
   * - マス：同じ種類の中心に置いた前例 → `opt.near` に近い空き
   * - **同じ関係の泡がすでにいれば、その席に並ぶ**（席は「並び」になり、開いた順に横へ）。
   *   `replace` のときだけ、並べずに中心を差し替える（周りは関係をたどり直す）
   * - 開いた元が物のまわりの泡（手前の面）でも同じ：その泡（か、その中の物）を中心にした 9 マスに出る
   */
  open(url: string, openerId: string, resolve: ResolveUrl, opt: OpenOptions = {}): OpenResult | null {
    const r = resolve(url);
    const opener = this.find(openerId);
    if (!r || !opener) return null;
    const existing = this.findByUrl(url);
    if (existing && !opt.cell) return { mandara: this.touch(existing.id), id: existing.id, how: 'existing' };

    const hostId = openerId;
    // すでに開いている泡をマスへ落とした：消さずに、子ごとそこへ移す（自分の子孫の中へは移せない）
    if (existing && this.isWithin(hostId, existing.id)) return { mandara: this, id: existing.id, how: 'existing' };

    // 中心（泡か物か）は開き方が決める。前例が決めるのはマスだけ ── 同じ種類の中心に置いた前例だけを使う。
    // ただし人が物のまわりから泡のまわりへ引き出していれば（byHand）、次も泡のまわり
    const found = this.precedentFor(hostId, r.pattern);
    const pulledOut = !opt.cell && !!found?.byHand && !found.aroundObject;
    const center: string | null = pulledOut ? null : opt.center ?? null;
    const prec = found && found.aroundObject === (center !== null) ? found : null;
    const near: Cell = prec?.cell ?? opt.near ?? (center ? 2 : 6);

    const d = this.draft();
    if (existing) d.put(existing.placedAt(null, existing.cell));
    let cell: Cell | null = opt.cell ?? prec?.cell ?? null;
    // 同じ関係の先客（1 つだけ居る泡か、すでにできている並び）
    const mate = !opt.keep && !existing && !opt.cell
      ? d.children(hostId).find((c) => c.pattern === r.pattern || c.pattern === ROW_PREFIX + r.pattern)
      : undefined;

    let id: string;
    let seat: Seat;
    let how: OpenResult['how'];
    if (mate && opt.replace && !mate.isGroup) {
      retargetIn(d, mate.id, url, resolve);
      d.put(d.get(mate.id).openedBy(openerId));
      id = mate.id; seat = mate.seat; how = 'retargeted';
    } else if (mate) {
      // 並ぶ：先客が 1 つだけなら、その席を並びにして先客を先頭に座らせる。並びは先客の中心を受け継ぐ
      let rowId = mate.id;
      if (!mate.isGroup) {
        const row = d.create(`row:${d.seq + 1}`, ROW_PREFIX + r.pattern, true, null);
        rowId = row.id;
        d.put(row.placedAt(hostId, mate.cell, mate.center).leaning(mate.lean));
        d.put(d.get(mate.id).placedAt(rowId, ROW_CELLS[0], null).leaning(NO_LEAN));
      }
      const b = d.create(url, r.pattern, false, openerId);
      d.put(b.placedAt(rowId, d.rowCell(rowId) ?? d.makeRoom(rowId), null));
      id = b.id; seat = d.get(rowId).seat; how = 'created';
    } else {
      const occupant = cell ? d.at(hostId, cell, center) : undefined;
      if (occupant && opt.cell) {
        // 落とした所に先客がいる：先客に近くの空きへ退いてもらう（無ければ畳む）
        const to = d.freeCell(hostId, opt.cell, center) ?? d.room(hostId, center);
        const still = d.bubbles.get(occupant.id);
        if (still && still.parentId === hostId && still.cell === opt.cell && still.center === center) d.put(still.placedAt(hostId, to, center));
      } else if (occupant) {
        cell = null;                                           // 前例の席は埋まっている：近くの空きへ
      }
      if (!cell) cell = d.freeCell(hostId, near, center) ?? d.room(hostId, center);
      if (existing) {
        d.put(d.get(existing.id).placedAt(hostId, cell, center).leaning(NO_LEAN));
        id = existing.id; how = 'existing';
      } else {
        const b = d.create(url, r.pattern, false, openerId);
        d.put(b.placedAt(hostId, cell, center));
        id = b.id; how = 'created';
      }
      seat = { cell, aroundObject: center !== null };
    }
    d.put(d.get(hostId).remembering(r.pattern, prec?.byHand ? { ...seat, byHand: true } : seat));
    d.put(d.get(id).touchedAt(++d.clock));
    const opened = { mandara: this.commit(d), id, how };
    return how === 'created' && r.firstChildren?.length ? opened.mandara.openFirstChildren(id, r.firstChildren, resolve, opened) : opened;
  }

  /**
   * 新しく開いた泡に、道筋が言う最初の子を開く。前例として覚えさせてから、ふつうに開く
   * （子は前例どおりのマスに座る。孫の最初の子も同じ道で開く）。返すのは開いた泡そのものの結果
   */
  private openFirstChildren(id: string, children: readonly FirstChild[], resolve: ResolveUrl, opened: OpenResult): OpenResult {
    let me = this.get(id);
    for (const c of children) {
      const pattern = resolve(c.url)?.pattern;
      if (pattern) me = me.remembering(pattern, { cell: c.cell, aroundObject: c.center !== undefined });
    }
    const d = this.draft();
    d.put(me);
    let m = this.commit(d);
    for (const c of children) m = m.open(c.url, id, resolve, { center: c.center })?.mandara ?? m;
    // 人が開いたのは親。いちばん最近触ったのは親のまま
    return { ...opened, mandara: m.touch(id) };
  }

  /** 中心を差し替える。子は url の違う区切りを差し替えてたどり直し、解けない子は消える */
  retarget(id: string, url: string, resolve: ResolveUrl): Mandara {
    const d = this.draft();
    retargetIn(d, id, url, resolve);
    return this.commit(d);
  }

  /**
   * 泡を閉じる。根は閉じられない。
   *
   * ★ **配下の泡も一緒に閉じる**（既定。子も孫も全部）。泡は親の中にあるものなので、親が無くなれば居場所も無くなる。
   *   `keepChildren` を渡したときだけ、子を残す：閉じた泡の席を、いちばん最近触った子が継ぎ、
   *   残りの子はその近くの空きマスへ引き上げる（空きが無ければ「その他」へ畳まれる）。孫はそのまま付いていく。
   */
  remove(id: string, opt: { readonly keepChildren?: boolean } = {}): Mandara {
    const me = this.find(id);
    if (!me || !me.parentId) return this;
    const d = this.draft();
    const parentId = me.parentId;
    const heirs = opt.keepChildren ? d.children(id).sort((a, b) => b.touched - a.touched) : [];
    for (const h of heirs) d.put(h.placedAt(null, h.cell));        // 先に席を立たせる（一緒に消さない）
    d.remove(id);
    heirs.forEach((h, i) => {
      // 継ぐ席は、閉じた泡と同じ中心のまわり
      if (i === 0) d.put(d.get(h.id).placedAt(parentId, me.cell, me.center).leaning(me.lean));
      else d.attach(parentId, h.id, me.cell, undefined, me.center);
    });
    // 帯の根（開いた元）が消えた泡は、その泡を開いた元へつなぎ直す
    const heirOpener = me.openerId && d.bubbles.has(me.openerId) ? me.openerId : parentId;
    for (const b of [...d.bubbles.values()]) {
      if (b.openerId === id) d.put(b.openedBy(heirOpener === b.id ? null : heirOpener));
    }
    d.tidy(parentId);                                           // 1 つだけ残った並びは解く
    return this.commit(d);
  }

  /**
   * 同じ親の中で席を替える（中心を替えてもよい）。先客がいれば入れ替える。並べ替えが新しい前例になる
   * ── 物のそばに浮いていた泡を泡のまわりへ引き出せば、次に同じ関係を開くと泡のまわりに出る。
   * @param center 省けば今の中心のまま。`null` は親の泡そのもの、文字列は親の中身の中の物
   */
  place(id: string, cell: Cell, lean?: Lean, center?: string | null): Mandara {
    const me = this.get(id);
    const to = center === undefined ? me.center : center;
    // 中心のマスは中心のもの。中身を持たない泡（並び・その他）を中心にしたときだけ空いている
    if (!me.parentId || (cell === 5 && (to !== null || this.get(me.parentId).hasSelf))) return this;
    const d = this.draft();
    const occupant = d.at(me.parentId, cell, to);
    if (occupant && occupant.id !== id) {
      // 先客は自分の元の席へ（元の席が中心のマスなら、近くの空きへ）
      if (me.cell !== 5) d.put(occupant.placedAt(me.parentId, me.cell, me.center));
      else d.attach(me.parentId, occupant.id, cell, undefined, to);
    }
    let next = d.get(id).placedAt(me.parentId, cell, to);
    if (lean) next = next.leaning(lean);
    d.put(next);
    d.put(d.get(me.parentId).remembering(me.pattern, { cell, aroundObject: to !== null, byHand: true }));
    return this.commit(d);
  }

  /** 別の泡の中へ入れる（マスを指せば、空いていればそこへ）。開いた元（帯の根）は変わらない */
  nest(id: string, hostId: string, at?: Cell, center: string | null = null): Mandara {
    if (id === this.rootId || id === hostId || !this.has(hostId) || this.isWithin(hostId, id)) return this;
    const d = this.draft();
    const from = this.get(id).parentId;
    const cell = d.attach(hostId, id, at ?? this.get(id).cell, at, center);
    d.put(d.get(id).leaning(NO_LEAN));
    d.put(d.get(hostId).remembering(this.get(id).pattern, { cell, aroundObject: center !== null, byHand: true }));
    if (from !== hostId) d.tidy(from);                          // 抜けた先が 1 つだけの並びになったら解く
    return this.commit(d);
  }

  /** いくつかの泡を「自分の中身を持たない泡」にまとめる */
  group(ids: readonly string[]): Mandara {
    const members = ids.map((i) => this.get(i)).filter((b) => b.parentId);
    if (members.length < 2) return this;
    const parentId = members[0].parentId as string;
    if (members.some((b) => b.parentId !== parentId)) return this;
    const d = this.draft();
    const g = d.create(`group:${d.seq + 1}`, GROUP_PATTERN, true, null);
    d.put(g.placedAt(parentId, members[0].cell));
    for (const b of members) d.attach(g.id, b.id, b.cell);
    return this.commit(d);
  }

  lean(id: string, lean: Lean): Mandara {
    const d = this.draft();
    d.put(d.get(id).leaning(lean));
    return this.commit(d);
  }

  /** 手前に浮いている泡を、面のその所に置く。席・中心・前例は変わらない（動かしても、開いた元は同じ物） */
  floatTo(id: string, at: FloatAt): Mandara {
    const d = this.draft();
    d.put(d.get(id).floatingAt(at));
    return this.commit(d);
  }

  /** 泡の大きさを決める（中身の px。null で中身なりの大きさに戻す） */
  resize(id: string, size: { w: number; h: number } | null): Mandara {
    const d = this.draft();
    d.put(d.get(id).resized(size));
    return this.commit(d);
  }

  touch(id: string): Mandara {
    const d = this.draft();
    d.put(d.get(id).touchedAt(++d.clock));
    return this.commit(d);
  }

  // ───── 保存形 ─────
  toPlain(): MandaraPlain {
    return { bubbles: this.all().map((b) => b.toPlain()), rootId: this.rootId, clock: this.state.clock, seq: this.state.seq };
  }
  static fromPlain(plain: MandaraPlain): Mandara {
    return new Mandara({
      bubbles: new Map(plain.bubbles.map((p) => [p.id, MandaraBubble.fromPlain(p)])),
      rootId: plain.rootId, clock: plain.clock, seq: plain.seq,
    });
  }
}

function retargetIn(d: Draft, id: string, url: string, resolve: ResolveUrl): void {
  const me = d.get(id);
  const r = resolve(url);
  if (!r) return;
  const before = me.url.split('/');
  const after = url.split('/');
  const swap = new Map<string, string>();
  before.forEach((seg, i) => { if (after[i] !== undefined && seg !== after[i]) swap.set(seg, after[i]); });
  d.put(me.retargeted(url, r.pattern).touchedAt(++d.clock));
  for (const child of d.children(id)) {
    const next = child.url.split('/').map((seg) => swap.get(seg) ?? seg).join('/');
    if (next === child.url) continue;                         // 中心と関係のない子は動かない
    if (resolve(next)) retargetIn(d, child.id, next, resolve);
    else d.remove(child.id);                                  // 解けない子のマスだけ空く
  }
}
