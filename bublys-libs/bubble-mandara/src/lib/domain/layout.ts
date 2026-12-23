import { ALL_CELLS, type Cell, cellOf, colOf, rowOf } from './cells.js';
import type { Mandara } from './Mandara.js';
import type { Viewpoint } from './Viewpoint.js';

/**
 * 配置。
 *
 * > **マスは中身が要る分だけ取る。余りはマスに配らず、まとまりの外側に回す（まとまりは真ん中に寄る）。
 * > 入りきらないときだけ、カーソルの比で縮め合う（魚眼）。**
 *
 * 入りきる間は、開いても閉じても他の泡の大きさは変わらず、泡と泡は隣り合う。
 *   縮め合うときの比 = 土台の重み × (1 + (gain − 1) × 焦点からの近さ)
 * 動きはこの Tracks を補間する（画面上の矩形を直線で結ばない）。
 */
export type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
export type Size = { readonly w: number; readonly h: number };
/** 中身の自前の大きさ。`grow` は「広い所では箱ごと広がる中身」（表・地図など） */
export type NaturalSize = Size & { readonly grow?: boolean };
export type Triple = readonly [number, number, number];

export type Tracks = {
  /** 焦点のマスをどれだけ広げるか（1 = 広げない） */
  readonly gain: number;
  /** 焦点の列・行（0〜2 の連続値。ホイールで滑らかに送れる） */
  readonly fx: number;
  readonly fy: number;
  /** 列・行の土台の重み（空の列は痩せる） */
  readonly cols: Triple;
  readonly rows: Triple;
};

export const LAYOUT = {
  /** 今いる泡：カーソルのマスの広がり（入りきらないときだけ効く） */
  currentGain: 1.6,
  /** 膜が開いているとき */
  openGain: 2.5,
  /** 入った泡の先祖（近い順）。兄弟は縁に細く残る */
  ancestorGains: [14, 40, 200] as readonly number[],
  /** 膜が開いている間は、先祖をさらに細くする（使っている中身に場所を譲る） */
  openAncestorBoost: 2.5,
  /**
   * 今いる泡がマスに占める割合の上限。1 より小さいと、要る分ちょうどのマスをもらった今いる泡が
   * その割合だけ切られて、中身に送りの棒が出る（0.98 だったころ、今いる泡はいつも 2% 切れていた）
   */
  fitHere: 1,
  /**
   * 今いる泡を原寸のまま切って見せるとき、各軸これだけ（中身の px）は見えるようにする。
   * 場所がそれより狭ければ、切るのをやめて、そのぶん縮める（細い帯に切られてペシャンコにならない）
   */
  keep: 240,
  /** 今いる泡の空きマス（落とし先として少しだけ見せる） */
  emptyWeight: 0.14,
  /** 自分の中身のマス */
  selfWeight: 1.5,
  /** 中身の最大の縮尺（原寸より大きくはしない） */
  maxScale: 1,
  /** マスに対して中身が占める割合の上限 */
  fit: 1,
  /** 泡と泡のあいだ（マスの内側の余白。画面の px） */
  gap: 8,
  /** 今いる泡の空きマス（落とし先）の幅 */
  slot: 40,
  /** これより小さい泡は描かない（px） */
  minDraw: 5,
  /** これより小さい縮尺の泡は、中身を描かず札だけ出す */
  liteScale: 0.22,
  /** 泡のヘッダーの高さ（画面の px）。ヘッダーは箱のすぐ上の外にあり、泡の一部として場所を取る */
  header: 28,
  /**
   * 寄せ留めた泡・今いる泡が、どれだけ押されても残す見かけの大きさ（箱の短いほうの辺。画面の px）。
   * 中身がこれより小さければ、中身の原寸まで
   */
  heldMin: 100,
} as const;

/** 焦点からの近さ（0〜1）。滑らかに落ちる */
export const bump = (d: number): number => {
  const a = Math.abs(d);
  if (a >= 1) return 0;
  const t = 1 - a;
  return t * t * (3 - 2 * t);
};

/** 視点から、各泡の目標の Tracks を出す */
export function targetTracks(
  m: Mandara,
  v: Viewpoint,
  pan?: { readonly x: number; readonly y: number } | null,
  /**
   * 今いる泡の空きマスに、落とし先として場所を取らせるか。**ふだんは取らせない**（9 つの席が作れることは曼荼羅九枡が示す）。
   * 取らせるのは、泡や物を運んでいる間（風・外からのドラッグ）だけ
   */
  slots = false,
): Map<string, Tracks> {
  // 画面の割り方を決めるのは「舞台」。内の泡に入っていても、舞台（その親）が今いる泡として広がる
  const stage = m.stageOf(v.currentId);
  const onStage = stage === v.currentId;
  /**
   * 先祖は、今いる泡へ向けて広がる。寄せ留めた泡は「使っている泡」ではない ── フォーカスではないので、割り方は変えない
   * （留めたときの大きさより縮まないことだけを、`layOut` が守る）
   */
  const toward = new Map<string, { cell: Cell; depth: number }>();
  const up = m.ancestorsOf(stage);
  for (let d = 1; d < up.length; d++) toward.set(up[d].id, { cell: up[d - 1].cell, depth: d });
  const opened = v.isOpen;
  const out = new Map<string, Tracks>();
  for (const b of m.all()) {
    const tw = toward.get(b.id);
    // 1 方向だけへ向かう先祖：今いる泡の先祖と同じく、そちらへ広がる（兄弟は縁に細く残る）
    const depth = b.id === stage ? 0 : tw ? tw.depth : -1;    // 0 = 今いる泡, 1.. = 先祖, -1 = それ以外
    let gain = 1, fx = 1, fy = 1;
    if (depth === 0) {
      gain = v.isOpen ? LAYOUT.openGain : LAYOUT.currentGain;
      // 内の輪を指している間・内の泡に入っている間は、舞台の中心が広がったまま
      const cursor = onStage && !v.isAroundObject ? v.cursor : 5;
      fx = pan ? pan.x : colOf(cursor);
      fy = pan ? pan.y : rowOf(cursor);
    } else if (depth > 0 && tw) {
      gain = LAYOUT.ancestorGains[Math.min(depth - 1, LAYOUT.ancestorGains.length - 1)]
        * (opened ? LAYOUT.openAncestorBoost : 1);
      fx = colOf(tw.cell);
      fy = rowOf(tw.cell);
    }
    const empty = depth === 0 && slots ? LAYOUT.emptyWeight : 0;
    const cols = [empty, empty, empty], rows = [empty, empty, empty];
    for (const c of m.around(b.id, null)) { cols[colOf(c.cell)] = 1; rows[rowOf(c.cell)] = 1; }
    if (b.hasSelf) { cols[1] = LAYOUT.selfWeight; rows[1] = LAYOUT.selfWeight; }
    if (depth > 0 || (depth === 0 && slots)) {                // 焦点の列・行は空でも開く（空きマスが場所を取るときだけ）
      const j = Math.round(fx), i = Math.round(fy);
      cols[j] = Math.max(cols[j], 1); rows[i] = Math.max(rows[i], 1);
    }
    out.set(b.id, { gain, fx, fy, cols: cols as unknown as Triple, rows: rows as unknown as Triple });
  }
  return out;
}

/** Tracks を目標へ寄せる。k は 0〜1（1 で即座に一致）。moving は「まだ動いている」 */
export function easeTracks(from: Tracks | undefined, to: Tracks, k: number): { tracks: Tracks; moving: boolean } {
  if (!from || k >= 1) return { tracks: to, moving: false };
  let moving = false;
  const go = (a: number, b: number) => {
    const d = b - a;
    if (Math.abs(d) <= 0.002) return b;
    moving = true;
    return a + d * k;
  };
  const tri = (a: Triple, b: Triple): Triple => [go(a[0], b[0]), go(a[1], b[1]), go(a[2], b[2])];
  const tracks: Tracks = {
    gain: go(from.gain, to.gain), fx: go(from.fx, to.fx), fy: go(from.fy, to.fy),
    cols: tri(from.cols, to.cols), rows: tri(from.rows, to.rows),
  };
  return { tracks, moving };
}

/**
 * 1 本の軸を 3 つに割る。
 * - 要る分の合計が入るなら、各マスは要る分だけ。余りは外側の余白（`greedy` のマスがあれば、そのマスが受け取る）。
 *   まとまりは真ん中に寄る。`lean`（-1〜1）があれば、余白の中でそちらへ寄る（＝泡の寄り）
 * - 入らなければ、重みの比で配る。要る分より多く配られたマスは要る分で止め、残りを配り直す
 *   （重みは「要る分 × カーソルへの近さ」── 縮むときは皆が同じ割合で縮み、並び方が崩れない）
 * - `mins`（下限）があるマスは、それより細らない：下限を割ったマスが下限ちょうどを**先に**取り、残りをほかのマスで配り直す
 *   （下限を割らないかぎり、配り方は変わらない）。下限だけで入りきらなければ、下限どうしが同じ割合で縮み合う
 *   （下限の無いマスには何も残らない）
 */
export function fitTracks(
  origin: number, length: number, needs: Triple, weights: Triple, greedy: number | null = null, lean = 0,
  mins: Triple = NO_MINS,
): readonly [number, number, number, number] {
  const total = needs[0] + needs[1] + needs[2];
  const z = [0, 0, 0];
  let start = origin;
  if (total <= length) {
    z[0] = needs[0]; z[1] = needs[1]; z[2] = needs[2];
    if (greedy !== null) z[greedy] += length - total;
    else start = origin + ((length - total) * (1 + lean)) / 2;
  } else {
    const low = mins[0] + mins[1] + mins[2];
    if (low >= length) {
      for (const j of [0, 1, 2]) z[j] = (length * mins[j]) / low;
    } else {
      /** 下限ちょうどで止めたマス。割ったマスを止めては配り直す（止めるほど残りが減るので、止めたマスが戻ることはない） */
      let floored: number[] = [];
      for (;;) {
        let rest = length;
        for (const j of [0, 1, 2]) { z[j] = floored.includes(j) ? mins[j] : 0; rest -= z[j]; }
        const open = [0, 1, 2].filter((j) => needs[j] > 0 && !floored.includes(j));
        let free = open;
        for (;;) {
          const sw = free.reduce((a, j) => a + weights[j], 0);
          if (!free.length || sw <= 0) break;
          const fixed = free.filter((j) => (rest * weights[j]) / sw >= needs[j]);
          if (!fixed.length) { for (const j of free) z[j] = (rest * weights[j]) / sw; break; }
          for (const j of fixed) { z[j] = needs[j]; rest -= needs[j]; }
          free = free.filter((j) => !fixed.includes(j));
        }
        const under = open.filter((j) => z[j] < mins[j] - 1e-6);
        if (!under.length) break;
        floored = [...floored, ...under];
      }
    }
  }
  return [start, start + z[0], start + z[0] + z[1], start + z[0] + z[1] + z[2]];
}

const NO_MINS: Triple = [0, 0, 0];

export type Placement = {
  /** この泡の 9 マスが占める領域 */
  readonly region: Rect;
  readonly xs: readonly [number, number, number, number];
  readonly ys: readonly [number, number, number, number];
  /**
   * 自分の中身の箱（画面上）。グループ・小さすぎる泡は null。
   * `cw`×`ch` は中身が実際に使う大きさ（縮尺を掛ける前）。ふだんは自前の大きさと同じ
   */
  readonly box: (Rect & { readonly scale: number; readonly cw: number; readonly ch: number }) | null;
  readonly visible: boolean;
  /** 中身を描かず札だけ出す大きさ */
  readonly lite: boolean;
  /** 中身の中で、9 マスの中心にしている物の矩形（画面の座標。url → 矩形） */
  readonly objects?: ReadonlyMap<string, Rect>;
};

/**
 * 2 つの割り付けのあいだ（e = 0 で from、1 で to）。動きは「行き先の割り付けを先に 1 回で確定し、見えている所からそこへ形を寄せる」で作る
 * ── 途中の割り振りで割り付けを解き直さない（解き直すと、縮め合いの答えがコマごとに揺れて、泡がぶつかって震えて見える）。
 * from に無い泡は、行き先にそのまま出る。見えるか・札だけか・物の矩形は、行き先のもの
 */
export function mixPlacements(
  from: ReadonlyMap<string, Placement>, to: ReadonlyMap<string, Placement>, e: number,
): Map<string, Placement> {
  if (e >= 1) return new Map(to);
  const mix = (a: number, b: number) => a + (b - a) * e;
  const quad = (a: readonly number[], b: readonly number[]) =>
    [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2]), mix(a[3], b[3])] as const;
  const rect = (a: Rect, b: Rect): Rect => ({ x: mix(a.x, b.x), y: mix(a.y, b.y), w: mix(a.w, b.w), h: mix(a.h, b.h) });
  const out = new Map<string, Placement>();
  for (const [id, b] of to) {
    const a = from.get(id);
    if (!a || !a.visible || !b.visible) { out.set(id, b); continue; }
    out.set(id, {
      ...b,
      region: rect(a.region, b.region),
      xs: quad(a.xs, b.xs), ys: quad(a.ys, b.ys),
      box: a.box && b.box ? { ...b.box, ...rect(a.box, b.box), scale: mix(a.box.scale, b.box.scale) } : b.box,
    });
  }
  return out;
}

export const cellRect = (p: Placement, c: Cell): Rect => {
  const col = colOf(c), row = rowOf(c);
  return { x: p.xs[col], y: p.ys[row], w: p.xs[col + 1] - p.xs[col], h: p.ys[row + 1] - p.ys[row] };
};

export const cellAtPoint = (p: Placement, x: number, y: number): Cell | null => {
  if (!p.visible) return null;
  for (const c of ALL_CELLS) {
    const r = cellRect(p, c);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return c;
  }
  return null;
};

/**
 * 物を中心にした 9 マス：中心の矩形 `obj` の 4 辺を延ばした線で、箱 `box` を切る。
 * 泡を中心にした 9 マスと同じ切り方 ── 違うのは中心と、切る範囲だけ。
 */
const aroundEdges = (box: Rect, obj: Rect) => ({
  xs: [box.x, Math.max(box.x, obj.x), Math.min(box.x + box.w, obj.x + obj.w), box.x + box.w] as const,
  ys: [box.y, Math.max(box.y, obj.y), Math.min(box.y + box.h, obj.y + obj.h), box.y + box.h] as const,
});
export const aroundCellRect = (box: Rect, obj: Rect, c: Cell): Rect => {
  const { xs, ys } = aroundEdges(box, obj);
  const col = colOf(c), row = rowOf(c);
  return { x: xs[col], y: ys[row], w: xs[col + 1] - xs[col], h: ys[row + 1] - ys[row] };
};
export const aroundCellAtPoint = (box: Rect, obj: Rect, x: number, y: number): Cell | null => {
  if (x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) return null;
  const { xs, ys } = aroundEdges(box, obj);
  return cellOf(x < xs[1] ? 0 : x < xs[2] ? 1 : 2, y < ys[1] ? 0 : y < ys[2] ? 1 : 2);
};


/**
 * 木を根から割っていき、各泡の領域と箱を出す。sizeOf は中身の自前の大きさ。
 *
 * ★ **今いる泡（`currentId`）は縮めない。** 使っている最中の中身が縮んで読めなくなるのがいちばん困るので、
 *   マスに入らなければ縮尺 1 のまま箱のほうを切る（中身は中で送って見る）。
 *   `grow` の中身は、マスが広ければ箱ごと広がる（表なら見える列が増える）。
 */
export function layOut(
  m: Mandara,
  tracks: ReadonlyMap<string, Tracks>,
  rootRect: Rect,
  sizeOf: (id: string) => NaturalSize | null,
  currentId?: string | null,
  /**
   * 泡の中身の中にある物（ObjectView の印 `data-url`）の矩形。中身の箱の左上からの、中身の px。
   * 測れなければ null（そのときは、最後に分かった所か、中身の真ん中を中心にする）
   */
  objectRectOf?: (bubbleId: string, url: string) => Rect | null,
  /**
   * 寄せ留めた泡の、縮尺の下限（留めたときの縮尺）。これより縮めない。広げもしない。
   * ただし留めたときに小さすぎた泡は、見える大きさ（`LAYOUT.heldMin`・題名だけにならない縮尺）までは残す
   */
  floors: ReadonlyMap<string, number> = new Map(),
): Map<string, Placement> {
  const out = new Map<string, Placement>();
  // 縮めないのは「舞台」（内の泡に入っていても、その親が今いる泡として広がっている）
  const stageId = currentId && m.has(currentId) ? m.stageOf(currentId) : null;
  const hidden = (region: Rect): Placement =>
    ({ region, xs: [0, 0, 0, 0], ys: [0, 0, 0, 0], box: null, visible: false, lite: false });
  function hide(id: string, region: Rect): void {
    out.set(id, hidden(region));
    for (const c of m.childrenOf(id)) hide(c.id, region);
  }
  /**
   * その泡が 3 本のマスそれぞれに要る分（原寸で並べたときの px）。自分の中身は真ん中のマス、
   * 泡のまわりの子は、その子のまとまりが要る分。物のまわりに浮く泡は場所を取らない。
   */
  const needMemo = new Map<string, [number, number, number]>();
  const trackNeeds = (id: string, axis: 'x' | 'y'): [number, number, number] => {
    const key = `${axis}${id}`;
    const hit = needMemo.get(key);
    if (hit) return hit;
    const b = m.get(id), n: [number, number, number] = [0, 0, 0];
    const size = b.hasSelf ? sizeOf(id) : null;
    if (size) {
      n[1] = (axis === 'x' ? size.w : size.h + (b.parentId ? LAYOUT.header : 0)) + 2 * LAYOUT.gap;
    }
    for (const c of m.around(id, null)) {
      const j = axis === 'x' ? colOf(c.cell) : rowOf(c.cell);
      const cn = trackNeeds(c.id, axis);
      // 今いる泡の空きマス（落とし先）も、その泡の一部として場所を求める
      // （空きマスが場所を取るのは、土台がそこに重みを置いているときだけ ── `lay` の `eff` と同じ式）
      const base = c.id === stageId ? tracks.get(c.id) : undefined;
      const weight = base ? (axis === 'x' ? base.cols : base.rows) : null;
      const slots = weight ? cn.reduce((sum, v, k) => sum + (v === 0 ? Math.min(LAYOUT.slot, weight[k] * 285) : 0), 0) : 0;
      n[j] = Math.max(n[j], cn[0] + cn[1] + cn[2] + slots);
    }
    needMemo.set(key, n);
    return n;
  };
  /**
   * 寄せ留めた泡の、縮尺の下限。留めたときの縮尺と、**見える大きさ**の大きいほう（原寸は超えない）。
   * 見える大きさ ＝ 箱の短いほうの辺が `heldMin`、かつ題名だけ（lite）にならない縮尺。
   * 留めた泡は、消えない・読める・ヘッダー（外す印）に手が届く ── どれも「この大きさより縮まない」で守る
   */
  const floorScale = (id: string, size: NaturalSize): number => {
    const held = floors.get(id);
    if (held === undefined) return 0;
    const seen = Math.max(LAYOUT.liteScale, LAYOUT.heldMin / Math.min(size.w, size.h));
    return Math.min(1, Math.max(held, seen));
  };
  /**
   * 下限（3 本のマスそれぞれ。画面の px）：寄せ留めた泡は、下限の縮尺での大きさ。今いる泡は、原寸で切って見せる窓の `heldMin`。
   * 先祖は、そこへ向かうマスにそのぶんを残す（物のまわりに浮く泡を留めたら、浮く元の泡が見える大きさで残る ── 元が消えると浮く所が無い）。
   * どれでもない泡は 0（下限なし）
   */
  const floorMemo = new Map<string, [number, number, number]>();
  const floorNeeds = (id: string, axis: 'x' | 'y'): [number, number, number] => {
    const key = `${axis}${id}`;
    const hit = floorMemo.get(key);
    if (hit) return hit;
    const b = m.get(id), n: [number, number, number] = [0, 0, 0];
    const size = b.hasSelf ? sizeOf(id) : null;
    if (size) {
      const head = axis === 'y' && b.parentId ? LAYOUT.header : 0;
      // 箱のまわりの余白は、小さいマスでは細くなる（`boxIn` の pad と同じ式を逆に解く）── 余白を取りすぎると、留めただけで広がる
      const cell = (w: number) => Math.min((w + head) / 0.88, w + head + 2 * LAYOUT.gap);
      const side = axis === 'x' ? size.w : size.h;
      const k = floorScale(id, size);
      if (k > 0) n[1] = cell(side * k);
      if (id === stageId) n[1] = Math.max(n[1], cell(Math.min(side, LAYOUT.heldMin)));
      // 物のまわりに浮く泡が留めてあれば、浮く元（この泡）も見える大きさで残る
      if (n[1] === 0 && floors.size && m.objectCentersOf(id).some((url) => m.around(id, url).some((c) => floorSum(c.id, axis) > 0))) {
        n[1] = cell(side * Math.min(1, LAYOUT.heldMin / Math.min(size.w, size.h)));
      }
    }
    for (const c of m.around(id, null)) {
      const j = axis === 'x' ? colOf(c.cell) : rowOf(c.cell);
      n[j] = Math.max(n[j], floorSum(c.id, axis));
    }
    floorMemo.set(key, n);
    return n;
  };
  const floorSum = (id: string, axis: 'x' | 'y'): number => { const f = floorNeeds(id, axis); return f[0] + f[1] + f[2]; };
  /** 舞台が「広がる中身」なら、舞台へ向かうマスが余りを受け取る（舞台のマスは自分の中身のマス） */
  const stageGrows = !!stageId && !!sizeOf(stageId)?.grow;
  const towardStage = new Map<string, { col: number; row: number }>();
  if (stageId) {
    towardStage.set(stageId, { col: 1, row: 1 });
    const path = m.ancestorsOf(stageId);
    for (let d = 1; d < path.length; d++) towardStage.set(path[d].id, { col: colOf(path[d - 1].cell), row: rowOf(path[d - 1].cell) });
  }

  /** 置く。戻り値は、その泡のまとまりが実際に使った広さ（もらった領域より小さいことがある） */
  const lay = (id: string, region: Rect): Size => {
    const b = m.get(id), t = tracks.get(id);
    if (!t || region.w < LAYOUT.minDraw || region.h < LAYOUT.minDraw) { hide(id, region); return { w: 0, h: 0 }; }
    const size = b.hasSelf ? sizeOf(id) : null;
    const here = id === stageId;
    /**
     * 要る分は、土台の重みに合わせて伸び縮みさせる（土台は補間されるので、開いた子のマスは 0 から滑らかに要る分まで育つ）。
     * 空きマスは落とし先として少しだけ取る（今いる泡だけ。土台がそこにだけ重みを置く）。
     */
    const eff = (needs: [number, number, number], base: Triple): Triple => {
      const e = needs.map((n, j) => (n > 0 ? n * Math.min(1, base[j]) : Math.min(LAYOUT.slot, base[j] * 285)));
      return [e[0], e[1], e[2]];
    };
    const weights = (needs: Triple, focus: number): Triple => {
      const w = [0, 1, 2].map((j) => needs[j] * (1 + (t.gain - 1) * bump(j - focus)));
      return [w[0], w[1], w[2]];
    };
    /**
     * マスに余りがあれば、泡は中心の側に寄る（右のマスなら左寄せ、上のマスなら下寄せ）── 泡同士を離さない。
     * 中心が泡でも物でも同じ。
     * 人が寄りを決めていれば、それが勝つ。
     */
    const hug = (axis: 'x' | 'y'): number => {
      const own = axis === 'x' ? b.lean.x : b.lean.y;
      if (own !== 0 || !b.parentId) return own;
      const k = axis === 'x' ? colOf(b.cell) : rowOf(b.cell);
      return k === 0 ? 1 : k === 2 ? -1 : 0;
    };
    const toward = stageGrows ? towardStage.get(id) : undefined;
    /**
     * 寄せ留めた泡・今いる泡へ向かうマスは、下限より細らせない。下限を割らないかぎり何もしない ── 留めても、割り方は変わらない。
     * 下限は「要る分」の一部（育っている途中のマスでも、下限ぶんは要る）
     */
    const lowX = floorNeeds(id, 'x') as Triple, lowY = floorNeeds(id, 'y') as Triple;
    const atLeast = (needs: Triple, low: Triple): Triple => [Math.max(needs[0], low[0]), Math.max(needs[1], low[1]), Math.max(needs[2], low[2])];
    const nx = atLeast(eff(trackNeeds(id, 'x'), t.cols), lowX), ny = atLeast(eff(trackNeeds(id, 'y'), t.rows), lowY);
    /** `pinX`・`pinY` のマスは、縮め合いに加えず要る分ちょうどを先に取る（重みを十分大きくすれば、要る分で止まる） */
    const pinned = (w: Triple, pin?: readonly boolean[]): Triple => (pin ? [0, 1, 2].map((j) => (pin[j] ? 1e9 : w[j])) as unknown as Triple : w);
    const fit = (nxs: Triple, nys: Triple, pinX?: readonly boolean[], pinY?: readonly boolean[]) => ({
      xs: fitTracks(region.x, region.w, nxs, pinned(weights(nxs, t.fx), pinX), toward ? toward.col : null, hug('x'), lowX),
      ys: fitTracks(region.y, region.h, nys, pinned(weights(nys, t.fy), pinY), toward ? toward.row : null, hug('y'), lowY),
    });
    /** 自分の中身の箱。中心のマスへ。上端はヘッダーのぶん空ける。寄りはマスの余りの中で効く */
    const boxIn = (fx: readonly number[], fy: readonly number[]): { box: Placement['box']; used: Size } => {
      if (!size) return { box: null, used: { w: 0, h: 0 } };
      const cx = fx[1], cy = fy[1], cw = fx[2] - fx[1], ch = fy[2] - fy[1];
      const head = b.parentId ? LAYOUT.header : 0;
      const pad = Math.min(LAYOUT.gap, 0.06 * Math.min(cw, ch)), aw = cw - 2 * pad, ah = ch - 2 * pad - head;
      const room = here ? LAYOUT.fitHere : LAYOUT.fit;
      const roomW = room * aw, roomH = room * ah;
      let scale = Math.max(0, Math.min(LAYOUT.maxScale, roomW / size.w, roomH / size.h));
      let bw = size.w, bh = size.h;
      if (here && roomW > 0 && roomH > 0 && (size.grow || scale < 1)) {
        /**
         * 今いる泡は原寸で読ませ、入らないぶんは切る。ただし切った後も各軸 keep（中身の px。中身がそれより小さければ中身ぶん）は見えるよう、
         * 場所が狭いほど縮める ── 原寸で切る ⇄ 丸ごと縮める のあいだを、場所の広さで連続につなぐ
         */
        const kw = Math.min(size.w, LAYOUT.keep), kh = Math.min(size.h, LAYOUT.keep);
        scale = Math.min(1, roomW / kw, roomH / kh);
        bw = size.grow ? roomW / scale : Math.min(size.w, roomW / scale);
        bh = size.grow ? roomH / scale : Math.min(size.h, roomH / scale);
      }
      const w = bw * scale, h = bh * scale;
      const used = { w: w + 2 * pad, h: h + 2 * pad + head };
      if (Math.min(w, h) < LAYOUT.minDraw) return { box: null, used };
      return {
        box: {
          x: cx + cw / 2 - w / 2 + (b.lean.x * (aw - w)) / 2,
          y: cy + pad + head + ah / 2 - h / 2 + (b.lean.y * (ah - h)) / 2,
          w, h, scale, cw: bw, ch: bh,
        },
        used,
      };
    };
    let { xs, ys } = fit(nx, ny);
    /**
     * ★ 縮め合うのは、**本当に入りきらないぶんだけ**。
     *   泡は縦横の狭いほうに合わせて縮むので、縦が詰まって縮んだ泡は、横のマスを使いきらない（逆も同じ）。
     *   その使われない分をマスに持たせたままにすると、隣が縮む理由が無いのに縮む ── 画面は空いているのに泡が豆粒になる。
     *   なので、縮め合ったときは 1 度置いてみて、各マスが実際に使った分を「要る分」として割り直す（浮いた分は足りないマスへ回る）。
     */
    const short = (needs: Triple, e: readonly number[]) => needs.some((n, j) => n > 0 && e[j + 1] - e[j] < n - 0.5);
    if (short(nx, xs) || short(ny, ys)) {
      const usedX = [0, 0, 0], usedY = [0, 0, 0];
      const own = boxIn(xs, ys).used;
      usedX[1] = own.w; usedY[1] = own.h;
      const probe: Placement = { region, xs, ys, box: null, visible: true, lite: false };
      for (const c of m.around(id, null)) {
        const u = lay(c.id, cellRect(probe, c.cell));
        usedX[colOf(c.cell)] = Math.max(usedX[colOf(c.cell)], u.w);
        usedY[rowOf(c.cell)] = Math.max(usedY[rowOf(c.cell)], u.h);
      }
      /**
       * 削るのは、もらった分をはっきり使いきらなかったマスだけ（足りなくて縮んだマスの「使った分」は、要る分ではない）。
       * 余白の丸めで出る数 px の差は「余り」に数えない ── 数えると、足りなくて縮んだマスの要る分まで削ってしまい、さらに縮む
       */
      const slack = 2 * LAYOUT.gap;
      const cap = (needs: Triple, used: number[], e: readonly number[]): Triple =>
        [0, 1, 2].map((j) => (needs[j] > 0 && used[j] > 0 && used[j] < e[j + 1] - e[j] - slack ? Math.min(needs[j], used[j]) : needs[j])) as unknown as Triple;
      // 下限より下へは削らない
      const cx = atLeast(cap(nx, usedX, xs), lowX), cy = atLeast(cap(ny, usedY, ys), lowY);
      // 削ったマスは、使った分ちょうどを取る（縮め合いには加えない ── 加えると、要る分が減ったぶん重みも減って、使った分より細る）
      const pinX = cx.map((v, j) => v < nx[j] - 0.5), pinY = cy.map((v, j) => v < ny[j] - 0.5);
      if (pinX.some(Boolean) || pinY.some(Boolean)) ({ xs, ys } = fit(cx, cy, pinX, pinY));
    }
    const { box } = boxIn(xs, ys);
    // 中身の中の、中心にしている物の矩形（画面の座標）
    const objects = new Map<string, Rect>();
    if (box) {
      for (const url of m.objectCentersOf(id)) {
        const r = objectRectOf?.(id, url) ?? { x: box.cw / 2 - 1, y: box.ch / 3, w: 2, h: 2 };
        const x = Math.max(box.x, Math.min(box.x + box.w, box.x + r.x * box.scale));
        const y = Math.max(box.y, Math.min(box.y + box.h, box.y + r.y * box.scale));
        objects.set(url, {
          x, y,
          w: Math.max(0, Math.min(box.x + box.w, box.x + (r.x + r.w) * box.scale) - x),
          h: Math.max(0, Math.min(box.y + box.h, box.y + (r.y + r.h) * box.scale) - y),
        });
      }
    }
    // 寄せ留めた泡は題名だけにしない（下限がちょうど境目に乗るので、丸めで札に落とさない）
    const p: Placement = { region, xs, ys, box, visible: true, lite: !!box && box.scale < LAYOUT.liteScale && !floors.has(id), objects };
    out.set(id, p);
    for (const c of m.around(id, null)) lay(c.id, cellRect(p, c.cell));
    /**
     * 物を中心にした 9 マス。**切り方も置き方も、泡のまわりの 9 マスと同じ**：中心の列・段は中心（物）と、そこに座る泡の要る分。
     * まわりの列・段は、そこに座る泡の要る分。座る泡は、もらったマスへ同じ `lay` で入る（自分の子も、並びも、そのまま）。
     * 違うのは 2 つだけ ── 中心が泡の中身でなく**物の矩形**であること、場が親のマスでなく**手前の面（海）**であること
     * （物は中身の中にあるので、まわりの泡は中身の上に出るしかない。だから奥の面の場所は取らない）。
     * **人が置いた泡（`floatAt`）は、置いた所に居る**（退かない。海からは出さない）。
     * ほかの泡どうし・物とは重ねない ── **あとから開いたほうが退く**（先に居た泡は 1px も動かさない）。退く先は下。下に入らなければ右。
     */
    const seated: Rect[] = [...objects.values()];
    const order = (b: { id: string }) => Number(b.id.replace(/\D/g, '')) || 0;
    /** 泡が取る場所（ヘッダーのぶん上へ伸ばす） */
    const extent = (q: Rect) => ({ ...q, y: q.y - LAYOUT.header, h: q.h + LAYOUT.header });
    for (const url of m.objectCentersOf(id)) {
      const obj = objects.get(url), ring = m.around(id, url).sort((a, c) => order(a) - order(c));
      if (!box || !obj) { for (const c of ring) hide(c.id, region); continue; }
      // 要る分（画面の px）。親の中身と同じ縮尺で出る
      const nw = [0, obj.w, 0], nh = [0, obj.h, 0];
      for (const c of ring) {
        const cx = trackNeeds(c.id, 'x'), cy = trackNeeds(c.id, 'y');
        // 留めた泡は、浮いていても下限より小さくはならない
        nw[colOf(c.cell)] = Math.max(nw[colOf(c.cell)], Math.min(Math.max((cx[0] + cx[1] + cx[2]) * box.scale, floorSum(c.id, 'x')), plane.w));
        nh[rowOf(c.cell)] = Math.max(nh[rowOf(c.cell)], Math.min(Math.max((cy[0] + cy[1] + cy[2]) * box.scale, floorSum(c.id, 'y')), plane.h));
      }
      const rx = [obj.x - nw[0], obj.x, obj.x + nw[1], obj.x + nw[1] + nw[2]];
      const ry = [obj.y - nh[0], obj.y, obj.y + nh[1], obj.y + nh[1] + nh[2]];
      for (const c of ring) {
        const col = colOf(c.cell), row = rowOf(c.cell);
        lay(c.id, { x: rx[col], y: ry[row], w: rx[col + 1] - rx[col], h: ry[row + 1] - ry[row] });
        let r = out.get(c.id);
        if (!r?.visible) continue;
        const put = m.get(c.id).floatAt;
        if (put && r.box) shift(c.id, plane.x + put.x * plane.w - r.box.x, plane.y + put.y * plane.h - r.box.y);
        r = out.get(c.id) as Placement;
        // 面（海）からは出さない
        const e0 = extent(r.region);
        shift(c.id,
          Math.max(plane.x - e0.x, Math.min(0, plane.x + plane.w - (e0.x + e0.w))),
          Math.max(plane.y - e0.y, Math.min(0, plane.y + plane.h - (e0.y + e0.h))));
        r = out.get(c.id) as Placement;
        const gap = 6 * box.scale;
        for (let tries = 0; tries < (put ? 0 : 8); tries++) {
          const cur = extent(r.region);
          const hit = seated.find((q) => cur.x < q.x + q.w && q.x < cur.x + cur.w && cur.y < q.y + q.h && q.y < cur.y + cur.h);
          if (!hit) break;
          const dy = hit.y + hit.h + gap - cur.y, dx = hit.x + hit.w + gap - cur.x;
          if (cur.y + dy + cur.h <= plane.y + plane.h) shift(c.id, 0, dy);
          else if (cur.x + dx + cur.w <= plane.x + plane.w) shift(c.id, dx, 0);
          else break;
          r = out.get(c.id) as Placement;
        }
        seated.push(extent(r.region));
      }
    }
    return { w: xs[3] - xs[0], h: ys[3] - ys[0] };
  };
  /** 置いたあとの泡を、中身ごとずらす */
  function shift(id: string, dx: number, dy: number): void {
    const p = out.get(id);
    if (p) {
      const mv = (r: Rect) => ({ ...r, x: r.x + dx, y: r.y + dy });
      out.set(id, {
        ...p, region: mv(p.region),
        xs: [p.xs[0] + dx, p.xs[1] + dx, p.xs[2] + dx, p.xs[3] + dx],
        ys: [p.ys[0] + dy, p.ys[1] + dy, p.ys[2] + dy, p.ys[3] + dy],
        box: p.box ? { ...p.box, x: p.box.x + dx, y: p.box.y + dy } : null,
      });
    }
    for (const c of m.childrenOf(id)) shift(c.id, dx, dy);
  }
  /** 手前の面：物のまわりの 9 マスが出る場。広さは海 */
  const plane = rootRect;
  lay(m.rootId, rootRect);
  return out;
}

/**
 * 帯：開いた元 a（物か泡）が、手前に拡大されて開いた先の泡 b になった錐台（今の bubble-ui の帯と同じ幾何）。
 *
 * - a と b の 4 頂点を同名で対応づけ（左上↔左上 …）、8 点の凸包で a と b をまたぐ 2 本（橋）が帯の輪郭。
 *   **a は帯に囲われる**（錐台の奥の面）。b には被らない（b のすぐ下に描く）
 * - 橋は S 字の曲線。中心のずれが大きい軸に沿って出て、同じ軸に沿って着く
 * - **b の角丸には滑らかに着く**：着く点を、b の辺に沿って角丸の半径 `r` だけ内へずらす。曲線は辺と同じ向きで着くので、
 *   角丸の始まりに接して、角が立たない
 * 一方が他方を含む（橋が無い）なら引かない（空文字）。
 */
export function bandPath(a: Rect, b: Rect, r = 0): string {
  type P = { x: number; y: number };
  const corners = (q: Rect): P[] => [
    { x: q.x, y: q.y }, { x: q.x + q.w, y: q.y }, { x: q.x + q.w, y: q.y + q.h }, { x: q.x, y: q.y + q.h },
  ];                                                             // 左上・右上・右下・左下（時計回り）
  const ac = corners(a), bc = corners(b);
  const pts = [...ac.map((p, k) => ({ p, own: 0, k })), ...bc.map((p, k) => ({ p, own: 1, k }))]
    .sort((u, v) => u.p.x - v.p.x || u.p.y - v.p.y);
  const cross = (o: P, u: P, v: P) => (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
  const chain = (list: typeof pts) => {
    const out: typeof pts = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2].p, out[out.length - 1].p, q.p) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  const hull = [...chain(pts), ...chain([...pts].reverse())];
  const bridges: { a: number; b: number }[] = [];
  for (let i = 0; i < hull.length; i++) {
    const u = hull[i], v = hull[(i + 1) % hull.length];
    if (u.own !== v.own) bridges.push(u.own === 0 ? { a: u.k, b: v.k } : { a: v.k, b: u.k });
  }
  if (bridges.length < 2) return '';
  const [b1, b2] = bridges;
  const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const horizontal = Math.abs(cb.x - ca.x) >= Math.abs(cb.y - ca.y);
  const rr = Math.max(0, Math.min(r, b.w / 2, b.h / 2));
  /** b の頂点を、曲線が着く向きの辺に沿って、角丸のぶん内へ */
  const land = (k: number): P => horizontal
    ? { x: bc[k].x + Math.sign(cb.x - bc[k].x) * rr, y: bc[k].y }
    : { x: bc[k].x, y: bc[k].y + Math.sign(cb.y - bc[k].y) * rr };
  const f = (n: number) => n.toFixed(1);
  const curve = (from: P, to: P) => horizontal
    ? `C${f((from.x + to.x) / 2)} ${f(from.y)} ${f((from.x + to.x) / 2)} ${f(to.y)} ${f(to.x)} ${f(to.y)}`
    : `C${f(from.x)} ${f((from.y + to.y) / 2)} ${f(to.x)} ${f((from.y + to.y) / 2)} ${f(to.x)} ${f(to.y)}`;
  /** 周に沿う 2 通りの道のうち、途中が toward に近い方／遠い方 */
  const walk = (cs: P[], from: number, to: number, toward: P, near: boolean): number[] => {
    const go = (step: number) => { const out = [from]; for (let i = from; i !== to;) { i = (i + step) % 4; out.push(i); } return out; };
    const score = (path: number[]) => {
      const mids = path.slice(1, -1).map((k) => cs[k]);
      const use = mids.length ? mids : [{ x: (cs[from].x + cs[to].x) / 2, y: (cs[from].y + cs[to].y) / 2 }];
      return use.reduce((sum, q) => sum + (q.x - toward.x) ** 2 + (q.y - toward.y) ** 2, 0) / use.length;
    };
    const cw = go(1), ccw = go(3), s1 = score(cw), s2 = score(ccw);
    if (s1 === s2) return cw.length <= ccw.length ? cw : ccw;
    return (s1 < s2) === near ? cw : ccw;
  };
  const bPath = walk(bc, b1.b, b2.b, ca, true), aPath = walk(ac, b2.a, b1.a, cb, false);
  let d = `M${f(ac[b1.a].x)} ${f(ac[b1.a].y)}${curve(ac[b1.a], land(b1.b))}`;
  for (const k of bPath.slice(1, -1)) d += `L${f(bc[k].x)} ${f(bc[k].y)}`;
  const l2 = land(b2.b);
  d += `L${f(l2.x)} ${f(l2.y)}${curve(l2, ac[b2.a])}`;
  for (const k of aPath.slice(1)) d += `L${f(ac[k].x)} ${f(ac[k].y)}`;
  return `${d}Z`;
}

/** 前例が無いとき：開いた元の箱の中で、押した所がどちら側かから、近いマスを決める */
export function nearCellOf(box: Rect, x: number, y: number): Cell {
  const dx = (x - (box.x + box.w / 2)) / box.w, dy = (y - (box.y + box.h / 2)) / box.h;
  const c = cellOf(dx > 0.2 ? 2 : dx < -0.2 ? 0 : 1, dy > 0.2 ? 2 : dy < -0.2 ? 0 : 1);
  return c === 5 ? 6 : c;
}
