/**
 * 空間スリップの波紋（描くだけ。ずれの計算は domain の slip.ts）。
 *
 * 空間がずれている間、指の所から輪が外へ広がる。指を空間の戻る向きへ動かすと輪は速く・こまめに、
 * 逆へ動かすと遅く・まばらに、止まっていればぽつ、ぽつ、と穏やかに出る（ドップラー）。
 * 輪は空間に貼りつく ── ずれが解けて空間が動けば、輪も一緒に動く。
 * 自分でコマを回す（指が止まっていても輪は広がるので、海の描画のコマには乗らない）。
 */
import { RIPPLE, type Vec, rippleTuning, slipDoppler } from '@bublys-org/bubble-mandara';

type Ring = { x: number; y: number; r: number };

/** 輪 1 本の帯の幅（px）：外側の明るい山と、内側の色のついた谷 */
const BAND = 26;
const MAX_RINGS = 24;

export class SlipRipples {
  private rings: Ring[] = [];
  private slip: Vec = { x: 0, y: 0 };
  private pointer: Vec | null = null;
  private doppler = 0;
  private pace = 0;
  private movedAt = -1e9;
  private emittedAt = -1e9;
  private last = 0;
  private raf = 0;
  private size = { w: 0, h: 0, dpr: 1 };

  constructor(private readonly canvas: HTMLCanvasElement, private readonly still: boolean) {}

  /** いまのずれ。変われば、出ている輪は空間と一緒に動く。0 から始まったら、輪を消して 1 つ出す */
  setSlip(slip: Vec): void {
    const was = this.slip;
    if (was.x === slip.x && was.y === slip.y) return;
    const began = !was.x && !was.y;
    for (const g of this.rings) { g.x += slip.x - was.x; g.y += slip.y - was.y; }
    this.slip = slip;
    if (began) { this.rings = []; this.pace = 0; this.emittedAt = -1e9; }
    this.wake();
  }

  /** 指が動いた（海の中の座標と、前からの動き） */
  pointerMoved(at: Vec, by: Vec): void {
    this.pointer = at;
    if (!by.x && !by.y) return;
    this.doppler = slipDoppler(this.slip, by);
    this.movedAt = performance.now();
    this.wake();
  }

  dispose(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private get active(): boolean { return Math.hypot(this.slip.x, this.slip.y) >= 1; }

  private wake(): void {
    if (this.raf || this.still) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (t: number): void => {
    this.raf = 0;
    const dt = Math.min(0.04, Math.max(0, (t - this.last) / 1000));
    this.last = t;
    const resting = t - this.movedAt > RIPPLE.restAfter;
    this.pace += ((resting ? 0 : this.doppler) - this.pace) * Math.min(1, dt * 16);
    const tune = rippleTuning(this.pace, Math.hypot(this.slip.x, this.slip.y), resting);
    for (const g of this.rings) g.r += tune.speed * dt;
    this.rings = this.rings.filter((g) => g.r < RIPPLE.reach);
    if (this.active && this.pointer && t - this.emittedAt >= tune.interval) {
      this.rings.push({ x: this.pointer.x, y: this.pointer.y, r: 2 });
      if (this.rings.length > MAX_RINGS) this.rings.shift();
      this.emittedAt = t;
    }
    this.draw();
    if (this.active || this.rings.length) this.raf = requestAnimationFrame(this.frame);
  };

  private draw(): void {
    const c = this.canvas, dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    if (w !== this.size.w || h !== this.size.h || dpr !== this.size.dpr) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      this.size = { w, h, dpr };
    }
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    for (const ring of this.rings) {
      // 生まれたては薄く、広がるほど薄れて、届く所で消える
      const a = Math.min(1, ring.r / 14) * Math.pow(Math.max(0, 1 - ring.r / RIPPLE.reach), 0.85);
      if (a <= 0.01) continue;
      const r0 = Math.max(0, ring.r - BAND), r1 = ring.r;
      const grad = g.createRadialGradient(ring.x, ring.y, r0, ring.x, ring.y, r1);
      // 内から外へ：何もない → 谷（色のついた影）→ 山（白い光）→ 何もない。線ではなく、波の面の濃淡
      grad.addColorStop(0, 'rgba(160,140,255,0)');
      grad.addColorStop(0.45, `rgba(230,120,200,${(0.16 * a).toFixed(3)})`);
      grad.addColorStop(0.72, `rgba(160,190,255,${(0.1 * a).toFixed(3)})`);
      grad.addColorStop(0.9, `rgba(255,255,255,${(0.7 * a).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(ring.x, ring.y, r1, 0, Math.PI * 2);
      g.arc(ring.x, ring.y, r0, 0, Math.PI * 2, true);
      g.fill();
    }
  }
}
