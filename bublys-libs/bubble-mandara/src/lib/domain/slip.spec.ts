import { describe, expect, it } from 'vitest';
import { RIPPLE, easeSlip, rippleTuning, slipDoppler } from './slip.js';

describe('空間スリップ', () => {
  it('指が動いたぶんだけ、向きを変えずに解ける', () => {
    const s = easeSlip({ x: 30, y: 40 }, 20, 0.5);
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(40);
    expect(s.x / s.y).toBeCloseTo(30 / 40);
  });
  it('指が止まっていれば進まない', () => {
    const slip = { x: 30, y: 40 };
    expect(easeSlip(slip, 0)).toBe(slip);
  });
  it('本来の位置を行き過ぎない', () => {
    expect(easeSlip({ x: 3, y: 4 }, 1000)).toEqual({ x: 0, y: 0 });
  });
  it('右にずれた空間：左へ動かすと速く（1）、右へ動かすと遅く（-1）、上下は 0', () => {
    const slip = { x: 50, y: 0 };
    expect(slipDoppler(slip, { x: -3, y: 0 })).toBeCloseTo(1);
    expect(slipDoppler(slip, { x: 3, y: 0 })).toBeCloseTo(-1);
    expect(slipDoppler(slip, { x: 0, y: 5 })).toBeCloseTo(0);
    expect(slipDoppler(slip, { x: 0, y: 0 })).toBe(0);
  });
  it('波：止まっていれば穏やか、戻る向きに沿うほど速く・こまめ', () => {
    expect(rippleTuning(1, 100, true)).toEqual({ speed: RIPPLE.speed, interval: RIPPLE.restInterval });
    const fast = rippleTuning(1, 100, false), slow = rippleTuning(-1, 100, false);
    expect(fast.speed).toBeCloseTo(RIPPLE.speed * 2.6);
    expect(slow.speed).toBeCloseTo(RIPPLE.speed * 0.3);
    expect(fast.interval).toBeLessThan(slow.interval);
  });
  it('波：ずれが解けきる所では、倍率は 1 に戻る', () => {
    expect(rippleTuning(1, 0, false).speed).toBeCloseTo(RIPPLE.speed);
  });
});
