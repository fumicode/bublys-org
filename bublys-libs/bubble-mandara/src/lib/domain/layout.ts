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
): Map<string, Tracks> {
  // 画面の割り方を決めるのは「舞台」。内の泡に入っていても、舞台（その親）が今いる泡として広がる
  const stage = m.stageOf(v.currentId);
  const onStage = stage === v.currentId;
  const path = m.ancestorsOf(stage);                          // 舞台 → 根
  const out = new Map<string, Tracks>();
  for (const b of m.all()) {
    const depth = path.findIndex((p) => p.id === b.id);       // 0 = 今いる泡, 1.. = 先祖, -1 = それ以外
    let gain = 1, fx = 1, fy = 1;
    if (depth === 0) {
      gain = v.isOpen ? LAYOUT.openGain : LAYOUT.currentGain;
      // 内の輪を指している間・内の泡に入っている間は、舞台の中心が広がったまま
      const cursor = onStage && !v.isAroundObject ? v.cursor : 5;
      fx = pan ? pan.x : colOf(cursor);
      fy = pan ? pan.y : rowOf(cursor);
    } else if (depth > 0) {
      gain = LAYOUT.ancestorGains[Math.min(depth - 1, LAYOUT.ancestorGains.length - 1)]
        * (v.isOpen ? LAYOUT.openAncestorBoost : 1);
      fx = colOf(path[depth - 1].cell);
      fy = rowOf(path[depth - 1].cell);
    }
    const empty = depth === 0 ? LAYOUT.emptyWeight : 0;
    const cols = [empty, empty, empty], rows = [empty, empty, empty];
    for (const c of m.around(b.id, null)) { cols[colOf(c.cell)] = 1; rows[rowOf(c.cell)] = 1; }
    if (b.hasSelf) { cols[1] = LAYOUT.selfWeight; rows[1] = LAYOUT.selfWeight; }
    if (depth >= 0) {                                         // 焦点の列・行は空でも開く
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
 */
export function fitTracks(
  origin: number, length: number, needs: Triple, weights: Triple, greedy: number | null = null, lean = 0,
): readonly [number, number, number, number] {
  const total = needs[0] + needs[1] + needs[2];
  const z = [0, 0, 0];
  let start = origin;
  if (total <= length) {
    z[0] = needs[0]; z[1] = needs[1]; z[2] = needs[2];
    if (greedy !== null) z[greedy] += length - total;
    else start = origin + ((length - total) * (1 + lean)) / 2;
  } else {
    let free = [0, 1, 2].filter((j) => needs[j] > 0);
    let rest = length;
    for (;;) {
      const sw = free.reduce((a, j) => a + weights[j], 0);
      if (!free.length || sw <= 0) break;
      const fixed = free.filter((j) => (rest * weights[j]) / sw >= needs[j]);
      if (!fixed.length) { for (const j of free) z[j] = (rest * weights[j]) / sw; break; }
      for (const j of fixed) { z[j] = needs[j]; rest -= needs[j]; }
      free = free.filter((j) => !fixed.includes(j));
    }
  }
  return [start, start + z[0], start + z[0] + z[1], start + z[0] + z[1] + z[2]];
}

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
      const slots = c.id === stageId ? cn.filter((v) => v === 0).length * LAYOUT.slot : 0;
      n[j] = Math.max(n[j], cn[0] + cn[1] + cn[2] + slots);
    }
    needMemo.set(key, n);
    return n;
  };
  /** 舞台が「広がる中身」なら、舞台へ向かうマスが余りを受け取る（舞台のマスは自分の中身のマス） */
  const stageGrows = !!stageId && !!sizeOf(stageId)?.grow;
  const towardStage = new Map<string, { col: number; row: number }>();
  if (stageId) {
    towardStage.set(stageId, { col: 1, row: 1 });
    const path = m.ancestorsOf(stageId);
    for (let d = 1; d < path.length; d++) towardStage.set(path[d].id, { col: colOf(path[d - 1].cell), row: rowOf(path[d - 1].cell) });
  }

  const lay = (id: string, region: Rect) => {
    const b = m.get(id), t = tracks.get(id);
    if (!t || region.w < LAYOUT.minDraw || region.h < LAYOUT.minDraw) { hide(id, region); return; }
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
     * マスに余りがあれば、泡は親の側に寄る（親の右のマスなら左寄せ、上のマスなら下寄せ）── 泡同士を離さない。
     * 人が寄りを決めていれば、それが勝つ。
     */
    const hug = (axis: 'x' | 'y'): number => {
      const own = axis === 'x' ? b.lean.x : b.lean.y;
      if (own !== 0 || !b.parentId || b.center !== null) return own;
      const k = axis === 'x' ? colOf(b.cell) : rowOf(b.cell);
      return k === 0 ? 1 : k === 2 ? -1 : 0;
    };
    const toward = stageGrows ? towardStage.get(id) : undefined;
    const nx = eff(trackNeeds(id, 'x'), t.cols), ny = eff(trackNeeds(id, 'y'), t.rows);
    const xs = fitTracks(region.x, region.w, nx, weights(nx, t.fx), toward ? toward.col : null, hug('x'));
    const ys = fitTracks(region.y, region.h, ny, weights(ny, t.fy), toward ? toward.row : null, hug('y'));
    let box: Placement['box'] = null;
    if (size) {
      // 自分の中身は中心のマスへ。上端はヘッダーのぶん空ける。寄りはマスの余りの中で効く
      const cx = xs[1], cy = ys[1], cw = xs[2] - xs[1], ch = ys[2] - ys[1];
      const head = b.parentId ? LAYOUT.header : 0;
      const pad = Math.min(LAYOUT.gap, 0.06 * Math.min(cw, ch)), aw = cw - 2 * pad, ah = ch - 2 * pad - head;
      const fit = here ? LAYOUT.fitHere : LAYOUT.fit;
      const roomW = fit * aw, roomH = fit * ah;
      let scale = Math.max(0, Math.min(LAYOUT.maxScale, roomW / size.w, roomH / size.h));
      let bw = size.w, bh = size.h;
      if (here && roomW >= 120 && roomH >= 90) {
        if (size.grow) { scale = 1; bw = roomW; bh = roomH; }
        else if (scale < 1) { scale = 1; bw = Math.min(size.w, roomW); bh = Math.min(size.h, roomH); }
      }
      const w = bw * scale, h = bh * scale;
      if (Math.min(w, h) >= LAYOUT.minDraw) {
        box = {
          x: cx + cw / 2 - w / 2 + (b.lean.x * (aw - w)) / 2,
          y: cy + pad + head + ah / 2 - h / 2 + (b.lean.y * (ah - h)) / 2,
          w, h, scale, cw: bw, ch: bh,
        };
      }
    }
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
    const p: Placement = { region, xs, ys, box, visible: true, lite: !!box && box.scale < LAYOUT.liteScale, objects };
    out.set(id, p);
    for (const c of m.around(id, null)) lay(c.id, cellRect(p, c.cell));
    /**
     * 物を中心に座る泡は、その物の 9 マスに浮く ── **手前の面**に出る（面の広さは海。親の箱には閉じ込めない）。
     * 泡どうし・物とは重ねない ──
     * **あとから開いたほうが退く**（先に居た泡は 1px も動かさない）。退く先は下。下に入らなければ右。
     */
    const seated: Rect[] = [...objects.values()];
    const order = (b: { id: string }) => Number(b.id.replace(/\D/g, '')) || 0;
    for (const c of m.childrenOf(id).filter((k) => k.center !== null).sort((a, b) => order(a) - order(b))) {
      const obj = c.center ? objects.get(c.center) : undefined;
      if (!box || !obj) { hide(c.id, region); continue; }
      float(c.id, box, obj);
      let r = out.get(c.id);
      if (!r?.visible) continue;
      const gap = 6 * box.scale;
      /** 泡が取る場所（ヘッダーのぶん上へ伸ばす） */
      const extent = (q: Rect) => ({ ...q, y: q.y - LAYOUT.header, h: q.h + LAYOUT.header });
      for (let tries = 0; tries < 8; tries++) {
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
  /**
   * 物を中心に座る泡：物の 4 辺で切った 9 マスのうち、自分のマスに置く。物に接して、物を避ける。
   * ★ **手前の面に出る。** 面の広さは海（`rootRect`）── 親の箱の中に閉じ込めない。親と同じ縮尺で、自前の大きさのまま
   *   （切るのは海より大きいときだけ）。奥の面（泡のまわりのマスの割り方）には一切関わらない。
   */
  const plane = rootRect;
  const float = (id: string, host: NonNullable<Placement['box']>, obj: Rect) => {
    const b = m.get(id);
    const gap = 6 * host.scale, edge = 4 * host.scale;
    /** 物のどの辺に接するかはマスで決まる（列：左・物にそろえる・右／段：上・物にそろえる・下） */
    const anchor = (w: number, h: number) => {
      const col = colOf(b.cell), row = rowOf(b.cell);
      const x = col === 0 ? obj.x - gap - w : col === 1 ? obj.x : obj.x + obj.w + gap;
      // ヘッダー（箱のすぐ上）も泡の一部なので、物の上下に座るときはヘッダーのぶんも空ける
      const y = row === 0 ? obj.y - gap - h : row === 1 ? obj.y : obj.y + obj.h + gap + LAYOUT.header;
      return {
        x: Math.max(plane.x + edge, Math.min(x, plane.x + plane.w - w - edge)),
        y: Math.max(plane.y + edge + LAYOUT.header, Math.min(y, plane.y + plane.h - h - edge)),
      };
    };
    const seat = (cid: string, box: NonNullable<Placement['box']>) => {
      out.set(cid, {
        region: box, xs: [box.x, box.x, box.x + box.w, box.x + box.w], ys: [box.y, box.y, box.y + box.h, box.y + box.h],
        box, visible: true, lite: box.scale < LAYOUT.liteScale,
      });
      // 浮いている泡は自分のまわりに席を持たない（そこから開いたものは、同じ物のまわりに出る）
      for (const c of m.childrenOf(cid)) hide(c.id, box);
    };
    /** 面に入る大きさ（中身の px）。ヘッダーのぶんは空ける */
    const roomW = (plane.w * 0.94) / host.scale, roomH = (plane.h * 0.94 - LAYOUT.header) / host.scale;
    const natural = (cid: string) => {
      const size = sizeOf(cid);
      return size ? { cw: Math.min(size.w, roomW), ch: Math.min(size.h, roomH) } : null;
    };

    if (b.isGroup) {
      // 並び：中の泡を、席（列・段）どおりに詰めて並べ、ひとかたまりで浮かせる。親の箱に入らなければ、並びごと縮める
      const kids = m.around(id, null).map((k) => ({ k, n: natural(k.id) })).filter((x) => x.n);
      if (!kids.length) { hide(id, host); return; }
      const colW = [0, 0, 0], rowH = [0, 0, 0];
      for (const { k, n } of kids) {
        colW[colOf(k.cell)] = Math.max(colW[colOf(k.cell)], n?.cw ?? 0);
        rowH[rowOf(k.cell)] = Math.max(rowH[rowOf(k.cell)], n?.ch ?? 0);
      }
      const g = 8, used = (a: number[]) => a.filter((v) => v > 0).length;
      const rawW = colW[0] + colW[1] + colW[2] + g * Math.max(0, used(colW) - 1);
      const rawH = rowH[0] + rowH[1] + rowH[2] + g * Math.max(0, used(rowH) - 1);
      const scale = host.scale * Math.min(1, roomW / rawW, roomH / rawH);
      const W = rawW * scale, H = rawH * scale;
      if (Math.min(W, H) < LAYOUT.minDraw) { hide(id, host); return; }
      const at = anchor(W, H);
      const edges = (start: number, sizes: number[]): [number, number, number, number] => {
        const e = [start];
        for (let j = 0; j < 3; j++) {
          const more = sizes.slice(j + 1).some((v) => v > 0);
          e.push(e[j] + (sizes[j] + (sizes[j] > 0 && more ? g : 0)) * scale);
        }
        return [e[0], e[1], e[2], e[3]];
      };
      const xs = edges(at.x, colW), ys = edges(at.y, rowH);
      out.set(id, { region: { x: at.x, y: at.y, w: W, h: H }, xs, ys, box: null, visible: true, lite: false });
      for (const { k, n } of kids) {
        if (!n) continue;
        seat(k.id, { x: xs[colOf(k.cell)], y: ys[rowOf(k.cell)], w: n.cw * scale, h: n.ch * scale, scale, cw: n.cw, ch: n.ch });
      }
      for (const c of m.childrenOf(id)) if (!out.has(c.id)) hide(c.id, host);
      return;
    }

    const n = natural(id);
    if (!n) { hide(id, host); return; }
    const w = n.cw * host.scale, h = n.ch * host.scale;
    if (Math.min(w, h) < LAYOUT.minDraw) { hide(id, host); return; }
    seat(id, { ...anchor(w, h), w, h, scale: host.scale, cw: n.cw, ch: n.ch });
  };
  lay(m.rootId, rootRect);
  return out;
}

/** 帯：開いた元の箱 a から、開いた先の箱 b へ。重なっていれば引かない（空文字） */
export function bandPath(a: Rect, b: Rect, half = 5): string {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  if (b.x >= a.x + a.w) { const y = cl(cy, a.y + half, a.y + a.h - half), x = a.x + a.w;
    return `M${x} ${y - half}L${b.x} ${b.y + b.h * 0.2}V${b.y + b.h * 0.8}L${x} ${y + half}Z`; }
  if (b.x + b.w <= a.x) { const y = cl(cy, a.y + half, a.y + a.h - half), x = a.x;
    return `M${x} ${y - half}L${b.x + b.w} ${b.y + b.h * 0.2}V${b.y + b.h * 0.8}L${x} ${y + half}Z`; }
  if (b.y >= a.y + a.h) { const x = cl(cx, a.x + half, a.x + a.w - half), y = a.y + a.h;
    return `M${x - half} ${y}L${b.x + b.w * 0.2} ${b.y}H${b.x + b.w * 0.8}L${x + half} ${y}Z`; }
  if (b.y + b.h <= a.y) { const x = cl(cx, a.x + half, a.x + a.w - half), y = a.y;
    return `M${x - half} ${y}L${b.x + b.w * 0.2} ${b.y + b.h}H${b.x + b.w * 0.8}L${x + half} ${y}Z`; }
  return '';
}

/** 前例が無いとき：開いた元の箱の中で、押した所がどちら側かから、近いマスを決める */
export function nearCellOf(box: Rect, x: number, y: number): Cell {
  const dx = (x - (box.x + box.w / 2)) / box.w, dy = (y - (box.y + box.h / 2)) / box.h;
  const c = cellOf(dx > 0.2 ? 2 : dx < -0.2 ? 0 : 1, dy > 0.2 ? 2 : dy < -0.2 ? 0 : 1);
  return c === 5 ? 6 : c;
}
