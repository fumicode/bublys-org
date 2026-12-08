import type { Cell } from './cells.js';

/** マスの中での寄り。-1（左・上）〜 1（右・下）。0 は真ん中 */
export type Lean = { readonly x: number; readonly y: number };
export const NO_LEAN: Lean = { x: 0, y: 0 };

/**
 * 前例として覚える席。**どの中心か**までは覚えない ── 中心にしたものの「種類」だけ。
 * - `aroundObject: false` … 親の泡そのものを中心にした 9 マス
 * - `aroundObject: true`  … 親の中身の中の、押した ObjectView を中心にした 9 マス（次に開くときは、そのとき押した物が中心）
 */
export type Seat = { readonly cell: Cell; readonly aroundObject: boolean };

export type MandaraBubbleState = {
  readonly id: string;
  readonly url: string;
  /** url から id を抜いた形（`staff/:id/wishes`）。「中心から見た関係」の名前 */
  readonly pattern: string;
  /** 自分の中身を持たない泡（並び・その他） */
  readonly group: boolean;
  readonly parentId: string | null;
  /**
   * 9 マスの中心に何を置いているか。
   * `null` は**親の泡そのもの**。文字列は、親の中身の中にある **ObjectView の印（`data-url`）** ──
   * その物の矩形の 4 辺を延ばした線が、親の中身を 9 マスに切る。
   */
  readonly center: string | null;
  readonly cell: Cell;
  /** 開いた元。親が替わっても変わらない（帯はここから引く） */
  readonly openerId: string | null;
  readonly lean: Lean;
  /** 人が決めた大きさ（中身の px）。決めていなければ null ＝ 中身なりの大きさ */
  readonly size: { readonly w: number; readonly h: number } | null;
  /** この場の前例：関係 → 置いた席 */
  readonly precedents: Readonly<Record<string, Seat>>;
  /** 最後に触った時刻（あふれたとき、古いものから畳む） */
  readonly touched: number;
};

/** 保存形。中心を持つ前の記録（`ring`・`origin`、前例がマスの番号だけ）も読める */
export type MandaraBubblePlain = Omit<MandaraBubbleState, 'center' | 'precedents' | 'size'> & {
  readonly center?: string | null;
  readonly size?: { readonly w: number; readonly h: number } | null;
  readonly precedents: Readonly<Record<string, Seat | { ring: string; cell: Cell } | Cell>>;
  /** 古い記録 */
  readonly ring?: string;
};

const clampLean = (v: number) => Math.max(-1, Math.min(1, v));

export class MandaraBubble {
  constructor(readonly state: MandaraBubbleState) {}

  get id() { return this.state.id; }
  get url() { return this.state.url; }
  get pattern() { return this.state.pattern; }
  get isGroup() { return this.state.group; }
  get hasSelf() { return !this.state.group; }
  /**
   * 組んだ泡：道筋が「組み」を言う泡。自分の中身は持たず、部品の泡を組んで中身にする（勤務表＝表＋制約＋コマンド）。
   * 並び・その他（名前が '(' で始まる）と同じ「中身を持たない泡」だが、自分の url と題名を持ち、部品が減っても解けない
   */
  get isComposite() { return this.state.group && !this.state.pattern.startsWith('('); }
  get parentId() { return this.state.parentId; }
  get center() { return this.state.center; }
  /** 親の中身の中の物を中心に座っているか（＝親の中身の上に浮いている） */
  get isAroundObject() { return this.state.center !== null; }
  get cell() { return this.state.cell; }
  get openerId() { return this.state.openerId; }
  get lean() { return this.state.lean; }
  get size() { return this.state.size; }
  get touched() { return this.state.touched; }
  get seat(): Seat { return { cell: this.state.cell, aroundObject: this.isAroundObject }; }

  precedentFor(pattern: string): Seat | null {
    return this.state.precedents[pattern] ?? null;
  }

  private with(patch: Partial<MandaraBubbleState>): MandaraBubble {
    return new MandaraBubble({ ...this.state, ...patch });
  }
  /** 席に着く。中心を言わなければ今の中心のまま */
  placedAt(parentId: string | null, cell: Cell, center: string | null = this.state.center): MandaraBubble {
    return this.with({ parentId, cell, center });
  }
  leaning(lean: Lean): MandaraBubble {
    return this.with({ lean: { x: clampLean(lean.x), y: clampLean(lean.y) } });
  }
  remembering(pattern: string, seat: Seat): MandaraBubble {
    return this.with({ precedents: { ...this.state.precedents, [pattern]: seat } });
  }
  touchedAt(time: number): MandaraBubble { return this.with({ touched: time }); }
  retargeted(url: string, pattern: string): MandaraBubble { return this.with({ url, pattern }); }
  openedBy(openerId: string | null): MandaraBubble { return this.with({ openerId }); }
  /** 大きさを決める（null で、中身なりの大きさに戻す） */
  resized(size: { w: number; h: number } | null): MandaraBubble {
    return this.with({ size: size ? { w: Math.round(size.w), h: Math.round(size.h) } : null });
  }

  toPlain(): MandaraBubblePlain {
    return {
      ...this.state,
      lean: { ...this.state.lean },
      size: this.state.size ? { ...this.state.size } : null,
      precedents: { ...this.state.precedents },
    };
  }
  static fromPlain(plain: MandaraBubblePlain): MandaraBubble {
    const precedents: Record<string, Seat> = {};
    for (const [k, v] of Object.entries(plain.precedents ?? {})) {
      if (typeof v === 'number') precedents[k] = { cell: v, aroundObject: false };
      else if ('aroundObject' in v) precedents[k] = { ...v };
      else precedents[k] = { cell: v.cell, aroundObject: v.ring === 'inner' };
    }
    const { ring, ...rest } = plain as MandaraBubblePlain & { origin?: unknown };
    delete (rest as { origin?: unknown }).origin;
    return new MandaraBubble({
      ...rest,
      // 古い記録の「内の輪」の泡は、自分を開いた ObjectView（印はふつう自分の url）を中心にする
      center: plain.center !== undefined ? plain.center : ring === 'inner' ? plain.url : null,
      size: plain.size ? { ...plain.size } : null,
      lean: { ...plain.lean },
      precedents,
    });
  }
}
