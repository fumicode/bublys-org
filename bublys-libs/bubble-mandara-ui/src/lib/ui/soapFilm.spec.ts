import { describe, expect, it } from 'vitest';
import { soapFilm } from './MandaraField.js';

/** パスの点を x → y の表にする（M・L だけの折れ線） */
const pointsOf = (d: string) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }));

describe('soapFilm', () => {
  it('まっすぐ横にずれたとき、真ん中の稜線は膜の縁に重なる（外へはみ出さない）', () => {
    const home = { x: 0, y: 0, w: 100, h: 100 }, now = { x: 400, y: 0, w: 100, h: 100 };
    const { film, ridges } = soapFilm(home, now);
    const edge = pointsOf(film);
    // 縁は上と下の 2 本。同じ x での、真ん中（y = 50）からの離れ
    const reach = new Map<number, number>();
    for (const p of edge) reach.set(p.x, Math.max(reach.get(p.x) ?? 0, Math.abs(p.y - 50)));
    const inner = pointsOf(ridges).filter((p) => reach.has(p.x));
    expect(inner.length).toBeGreaterThan(10);
    for (const p of inner) expect(Math.abs(p.y - 50)).toBeLessThanOrEqual((reach.get(p.x) ?? 0) + 0.11);
  });
});
