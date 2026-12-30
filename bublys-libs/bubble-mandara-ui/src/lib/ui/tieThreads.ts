/**
 * 糸（決まり 85）：**同じ行・同じ列を名乗る場所は、泡をまたいで糸でつながる。**
 *
 * 表を泡に分けると（シフト表の下に日ごとの集計、右に人ごとの集計）、泡はそれぞれの大きさで伸び縮みするので、
 * 行や列の位置がそろわなくなる。そこで中身は「ここは何の列／行か」を名乗るだけにして、つなぐのは海がやる。
 *
 * - 名乗り方：`data-tie="<鍵>"` と `data-tie-axis="x"`（列）または `"y"`（行）。鍵が同じ場所どうしがつながる
 * - 糸は、泡の向かい合う辺から辺へ。列なら上下の辺を、その列の横位置で出入りする（行なら左右の辺を、その行の縦位置で）。
 *   位置がそろっていればまっすぐ、ずれていれば曲がる
 * - 見えていない場所（送って隠れた・固定の列の下に入った）からは出さない
 * - 測るのは DOM なので、泡が動いている間は出さない。落ち着いたら引く。中身を送ったとき・描き直したときも引き直す
 */
type Box = { left: number; top: number; right: number; bottom: number };
type End = { bubble: Element; box: Box; pos: number };

export class TieThreads {
  private svg: SVGSVGElement | null = null;
  private key = '';
  private raf = 0;
  private on = false;
  private readonly observer: MutationObserver | null;

  constructor(private readonly stage: HTMLElement) {
    stage.addEventListener('scroll', this.wake, true);
    this.observer = typeof MutationObserver === 'function'
      ? new MutationObserver((ms) => { if (ms.some((m) => !this.svg?.contains(m.target))) this.wake(); })
      : null;
    this.observer?.observe(stage, { childList: true, subtree: true });
  }

  /** 海が 1 コマ描くたびに呼ぶ。`settled`＝泡が動いていない */
  update(settled: boolean): void {
    this.on = settled;
    this.draw();
  }

  dispose(): void {
    this.stage.removeEventListener('scroll', this.wake, true);
    this.observer?.disconnect();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.svg?.remove();
  }

  private wake = () => {
    if (this.raf || !this.on) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); });
  };

  /** その場所が見えているか（送って箱の外・固定の列や見出しの下に入っていないか） */
  private visible(el: Element, bubble: Element, x: number, y: number): boolean {
    for (let a = el.parentElement; a && a !== bubble; a = a.parentElement) {
      const o = getComputedStyle(a);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const r = a.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return false;
    }
    // 同じ中身の中の別の物が上に乗っていれば隠れている（膜やほかの泡が手前にあるだけなら、見えているものとして扱う）
    const body = bubble.querySelector(':scope > .bl-mn-body');
    for (const hit of document.elementsFromPoint(x, y)) {
      if (el.contains(hit)) return true;
      if (body?.contains(hit) && !hit.contains(el)) return false;
    }
    return true;
  }

  private draw(): void {
    const paths = this.on ? this.paths() : '';
    if (paths === this.key) return;
    this.key = paths;
    if (!paths) { this.svg?.remove(); this.svg = null; return; }
    if (!this.svg) {
      this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.svg.setAttribute('class', 'bl-mn-ties');
      this.stage.appendChild(this.svg);
    }
    this.svg.innerHTML = paths;
  }

  private paths(): string {
    const ends = { x: new Map<string, End[]>(), y: new Map<string, End[]>() };
    for (const bubble of Array.from(this.stage.querySelectorAll<HTMLElement>('.bl-mn-b:not(.lite)'))) {
      if (bubble.style.display === 'none') continue;
      const marks = bubble.querySelectorAll<HTMLElement>(':scope > .bl-mn-body [data-tie]');
      if (!marks.length) continue;
      // 泡の形はヘッダーまで（ヘッダーは箱の上に出ている）
      const r0 = bubble.getBoundingClientRect(), h = bubble.querySelector(':scope > .bl-mn-header')?.getBoundingClientRect();
      const box: Box = { left: r0.left, right: r0.right, bottom: r0.bottom, top: h && h.height > 0 ? Math.min(r0.top, h.top) : r0.top };
      for (const el of Array.from(marks)) {
        const axis = el.dataset.tieAxis === 'y' ? 'y' : 'x', key = el.dataset.tie ?? '';
        const list = ends[axis].get(key) ?? [];
        if (!key || list.some((e) => e.bubble === bubble)) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (!this.visible(el, bubble, x, y)) continue;
        list.push({ bubble, box, pos: axis === 'x' ? x : y });
        ends[axis].set(key, list);
      }
    }
    const o = this.stage.getBoundingClientRect();
    const f = (n: number) => n.toFixed(1);
    let out = '';
    for (const axis of ['x', 'y'] as const) {
      for (const list of ends[axis].values()) {
        for (let i = 1; i < list.length; i++) {
          // 手前（上・左）にある泡から、奥（下・右）にある泡へ
          const lo = axis === 'x' ? (e: End) => e.box.top : (e: End) => e.box.left;
          const [a, b] = lo(list[0]) <= lo(list[i]) ? [list[0], list[i]] : [list[i], list[0]];
          const from = axis === 'x' ? a.box.bottom : a.box.right, to = axis === 'x' ? b.box.top : b.box.left;
          const gap = to - from;
          if (gap < 2) continue;   // 重なっている・くっついている泡には引かない
          const d = Math.max(8, gap / 2);
          out += axis === 'x'
            ? `<path d="M${f(a.pos - o.left)} ${f(from - o.top)}C${f(a.pos - o.left)} ${f(from + d - o.top)} ${f(b.pos - o.left)} ${f(to - d - o.top)} ${f(b.pos - o.left)} ${f(to - o.top)}"/>`
            : `<path d="M${f(from - o.left)} ${f(a.pos - o.top)}C${f(from + d - o.left)} ${f(a.pos - o.top)} ${f(to - d - o.left)} ${f(b.pos - o.top)} ${f(to - o.left)} ${f(b.pos - o.top)}"/>`;
        }
      }
    }
    return out;
  }
}
