import { describe, expect, it } from 'vitest';
import { Mandara, type ResolveUrl } from './Mandara.js';
import { Viewpoint } from './Viewpoint.js';
import { LAYOUT, cellRect, easeTracks, layOut, targetTracks } from './layout.js';
import { applyWind, windTarget } from './wind.js';
import { NEEDLE, placeSpots, touches } from './needle.js';
import { STAR, fisheye, starFloorOf, starFocus3dOf, starFocusOf, starGrid, starLook, starMap, starTree } from './starMap.js';

const STAFF = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const resolve: ResolveUrl = (url) => {
  const p = url.split('/');
  if (['home', 'staff', 'map', 'memo', 'schedule'].includes(url)) return { pattern: url };
  if (p[0] === 'staff' && STAFF.includes(p[1])) {
    if (p.length === 2) return { pattern: 'staff/:id' };
    if (p[2] === 'wishes') return { pattern: 'staff/:id/wishes' };
    if (p[2] === 'history' && p[1] !== 'b') return { pattern: 'staff/:id/history' };   // b には履歴が無い
  }
  return null;
};
const open = (m: Mandara, url: string, opener: string, opt = {}) => {
  const r = m.open(url, opener, resolve, opt);
  if (!r) throw new Error('open failed: ' + url);
  return r;
};
const urlsAt = (m: Mandara, id: string) =>
  Object.fromEntries(m.childrenOf(id).map((b) => [b.cell, b.url]));

describe('Mandara：開く', () => {
  it('前例が無ければ、右から順に近い空きマスへ出る', () => {
    let m = Mandara.create('home', resolve);
    m = open(m, 'staff', m.rootId).mandara;
    m = open(m, 'map', m.rootId).mandara;
    expect(urlsAt(m, m.rootId)).toEqual({ 6: 'staff', 3: 'map' });
  });

  it('差し替え（replace）：中心を差し替え、周りは url をたどり直す。解けないマスだけ空く', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    m = open(m, 'staff/a/wishes', a.id).mandara;
    m = open(m, 'staff/a/history', a.id, { near: 2 }).mandara;
    m = open(m, 'memo', a.id, { near: 4 }).mandara;             // 中心と関係のない泡

    const b = open(m, 'staff/b', list.id, { replace: true }); m = b.mandara;
    expect(b.how).toBe('retargeted');
    expect(b.id).toBe(a.id);
    const around = Object.values(urlsAt(m, a.id)).sort();
    expect(around).toEqual(['memo', 'staff/b/wishes']);         // 履歴は消え、メモは動かない
  });

  it('同じ関係の泡が開かれたら、同じ席に並ぶ：席は並びになり、開いた順に左から。1 つに戻れば並びは解ける', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const a = open(m, 'staff/a', list.id, { near: 2 }); m = a.mandara;
    const seat = [m.get(a.id).center, m.get(a.id).cell];
    const b = open(m, 'staff/b', list.id); m = b.mandara;
    expect(b.how).toBe('created');
    const row = m.get(m.get(a.id).parentId as string);
    expect(row.isGroup).toBe(true);
    expect([row.parentId, row.center, row.cell]).toEqual([list.id, ...seat]);   // 並びが、元の席に座る
    expect([m.get(a.id).cell, m.get(b.id).cell]).toEqual([4, 5]);
    const c = open(m, 'staff/c', list.id); m = c.mandara;
    expect([m.get(c.id).parentId, m.get(c.id).cell]).toEqual([row.id, 6]);
    expect(m.childrenOf(list.id)).toHaveLength(1);              // 周りのマスは 1 つしか使わない
    m = m.remove(b.id).remove(c.id);
    expect(m.has(row.id)).toBe(false);
    expect([m.get(a.id).parentId, m.get(a.id).center, m.get(a.id).cell]).toEqual([list.id, ...seat]);
  });

  it('keep なら並びに加えず、別のマスに置く。すでに開いていれば増やさない', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    m = open(m, 'staff/a', list.id).mandara;
    const b = open(m, 'staff/b', list.id, { keep: true }); m = b.mandara;
    expect(b.how).toBe('created');
    expect(m.childrenOf(list.id)).toHaveLength(2);
    expect(open(m, 'staff/b', list.id).how).toBe('existing');
  });

  it('並べ替えが新しい前例になり、次に開く泡はそこへ出る', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    m = m.place(a.id, 8);
    m = m.remove(a.id);
    const c = open(m, 'staff/c', list.id); m = c.mandara;
    expect(m.get(c.id).cell).toBe(8);
  });

  it('場に前例が無ければ親の場の前例を見る', () => {
    let m = Mandara.create('home', resolve);
    const a = open(m, 'staff/a', m.rootId, { cell: 7 }); m = a.mandara;   // ホームで「人は 7」と決めた
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const c = open(m, 'staff/c', list.id); m = c.mandara;
    expect(m.get(c.id).cell).toBe(7);
  });

  it('9つ目からは、古く触った泡が「その他」へ畳まれる', () => {
    let m = Mandara.create('home', resolve);
    for (const s of STAFF.slice(0, 8)) m = open(m, `staff/${s}`, m.rootId, { keep: true }).mandara;
    expect(m.childrenOf(m.rootId)).toHaveLength(8);
    m = open(m, 'staff/i', m.rootId, { keep: true }).mandara;
    const kids = m.childrenOf(m.rootId);
    expect(kids).toHaveLength(8);
    const group = kids.find((b) => b.isGroup);
    expect(group).toBeDefined();
    expect(m.childrenOf(group!.id).map((b) => b.url).sort()).toEqual(['staff/a', 'staff/b']);
    m = open(m, 'staff/j', m.rootId, { keep: true }).mandara;
    expect(m.childrenOf(group!.id)).toHaveLength(3);
    expect(m.childrenOf(m.rootId)).toHaveLength(8);
  });

  it('落としたマスに先客がいれば、先客が近くの空きへ退く', () => {
    let m = Mandara.create('home', resolve);
    const map = open(m, 'map', m.rootId); m = map.mandara;      // 6
    const memo = open(m, 'memo', m.rootId, { cell: 6 }); m = memo.mandara;
    expect(m.get(memo.id).cell).toBe(6);
    expect(m.get(map.id).cell).not.toBe(6);
  });

  it('すでに開いている泡をマスへ落とすと、消えずに子ごと移る', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    const w = open(m, 'staff/a/wishes', a.id); m = w.mandara;
    const moved = open(m, 'staff/a', m.rootId, { cell: 8, keep: true }); m = moved.mandara;
    expect(moved.id).toBe(a.id);
    expect([m.get(a.id).parentId, m.get(a.id).cell]).toEqual([m.rootId, 8]);
    expect(m.get(w.id).parentId).toBe(a.id);
    expect(open(m, 'staff/a', w.id, { cell: 4 }).mandara).toBe(m);   // 自分の子孫の中へは移せない
  });

  it('閉じると配下も一緒に閉じる。子を残す（keepChildren）と、最近触った子が席を継ぎ、残りは近くへ引き上がる。孫は付いていく', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId, { cell: 4 }); m = list.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    const w = open(m, 'staff/a/wishes', a.id); m = w.mandara;
    const c = open(m, 'staff/c', list.id, { keep: true }); m = c.mandara;   // いちばん最近
    const after = m.remove(list.id, { keepChildren: true });
    expect(after.has(list.id)).toBe(false);
    expect([after.get(c.id).parentId, after.get(c.id).cell]).toEqual([m.rootId, 4]);
    expect(after.get(a.id).parentId).toBe(m.rootId);
    expect(after.get(a.id).cell).not.toBe(4);
    expect(after.get(w.id).parentId).toBe(a.id);
    expect(after.get(a.id).openerId).toBe(m.rootId);            // 帯の根はつなぎ直される
    const gone = m.remove(list.id);
    expect(gone.size).toBe(1);                                  // 子も孫も残らない
    expect(m.remove(m.rootId)).toBe(m);
  });

  it('中へ入れても開いた元は変わらない（帯が消えない）。保存形を往復できる', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const memo = open(m, 'memo', m.rootId); m = memo.mandara;
    m = m.nest(memo.id, list.id);
    expect(m.get(memo.id).parentId).toBe(list.id);
    expect(m.get(memo.id).openerId).toBe(m.rootId);
    const back = Mandara.fromPlain(JSON.parse(JSON.stringify(m.toPlain())));
    expect(back.toPlain()).toEqual(m.toPlain());
    expect(m.nest(list.id, memo.id)).toBe(m);                   // 自分の子孫の中へは入れない
  });
});

describe('最初の子：道筋が、新しく開いた泡と一緒に開く子を言う', () => {
  /** 人を開くと、希望が上（8）、履歴が右上（9）に一緒に開く。希望には最初の子は無い */
  const withKids: ResolveUrl = (url) => {
    const r = resolve(url);
    if (r?.pattern !== 'staff/:id') return r;
    const id = url.split('/')[1];
    return { ...r, firstChildren: [{ url: `staff/${id}/wishes`, cell: 8 }, { url: `staff/${id}/history`, cell: 9 }] };
  };
  const openK = (m: Mandara, url: string, opener: string, opt = {}) => {
    const r = m.open(url, opener, withKids, opt);
    if (!r) throw new Error('open failed: ' + url);
    return r;
  };

  it('新しく開くと、言うマスにふつうの子として開く。開いた結果は親で、いちばん最近触ったのも親', () => {
    let m = Mandara.create('home', resolve);
    const a = openK(m, 'staff/a', m.rootId); m = a.mandara;
    expect(a.how).toBe('created');
    expect(m.get(a.id).url).toBe('staff/a');
    expect(urlsAt(m, a.id)).toEqual({ 8: 'staff/a/wishes', 9: 'staff/a/history' });
    expect(m.childrenOf(a.id).every((c) => c.openerId === a.id && !c.isGroup)).toBe(true);
    const newest = m.all().reduce((x, y) => (y.touched > x.touched ? y : x));
    expect(newest.id).toBe(a.id);
  });

  it('中心の物を言う子は、泡のまわりではなく、その物のまわり（手前）に浮く', () => {
    const floating: ResolveUrl = (url) => {
      const r = resolve(url);
      return r?.pattern === 'staff/:id' ? { ...r, firstChildren: [{ url: 'staff/a/wishes', cell: 2, center: 'staff/a/wishes' }] } : r;
    };
    const m = Mandara.create('home', resolve);
    const a = m.open('staff/a', m.rootId, floating)!;
    const wishes = a.mandara.findByUrl('staff/a/wishes')!;
    expect(wishes.parentId).toBe(a.id);
    expect(wishes.center).toBe('staff/a/wishes');
    expect(wishes.cell).toBe(2);
    expect(a.mandara.isFloating(wishes.id)).toBe(true);
    expect(a.mandara.around(a.id, null)).toHaveLength(0);
  });

  it('解けない子は開かない（b には履歴が無い）', () => {
    let m = Mandara.create('home', resolve);
    const b = openK(m, 'staff/b', m.rootId); m = b.mandara;
    expect(urlsAt(m, b.id)).toEqual({ 8: 'staff/b/wishes' });
  });

  it('すでに開いている泡をもう一度開いても、子は増えない。閉じた子は開き直さない', () => {
    let m = Mandara.create('home', resolve);
    const a = openK(m, 'staff/a', m.rootId); m = a.mandara;
    const wishes = m.findByUrl('staff/a/wishes');
    m = m.remove(wishes!.id);
    const again = openK(m, 'staff/a', m.rootId);
    expect(again.how).toBe('existing');
    expect(urlsAt(again.mandara, a.id)).toEqual({ 9: 'staff/a/history' });
  });

  it('最初の子の席は前例にすぎない：並べ替えればそちらを覚え、次に開く同じ関係の泡はそこへ出る', () => {
    let m = Mandara.create('home', resolve);
    const a = openK(m, 'staff/a', m.rootId); m = a.mandara;
    const wishes = m.findByUrl('staff/a/wishes')!;
    m = m.place(wishes.id, 2);
    m = m.remove(wishes.id);
    m = openK(m, 'staff/a/wishes', a.id).mandara;
    expect(m.findByUrl('staff/a/wishes')!.cell).toBe(2);
  });

  it('針の印：印を付けた泡の配下も、一緒に消える予定になる（深さつき）。1 度に閉じる', () => {
    let m = Mandara.create('home', resolve);
    const a = openK(m, 'staff/a', m.rootId); m = a.mandara;
    const b = openK(m, 'staff/b', m.rootId); m = b.mandara;
    const wishes = m.findByUrl('staff/a/wishes')!;
    const doomed = m.doomedBy([a.id]);
    expect(doomed.get(a.id)).toBe(0);
    expect(doomed.get(wishes.id)).toBe(1);
    expect(doomed.has(b.id)).toBe(false);
    expect(m.doomedBy([m.rootId]).size).toBe(0);                 // 根は消えない
    expect(m.doomedBy([a.id, wishes.id]).get(wishes.id)).toBe(0); // いちばん近い印から数える
    const after = m.removeAll([a.id, wishes.id, b.id]);          // 親と一緒に消えた子は飛ばす
    expect(after.size).toBe(1);
  });

  it('親を閉じると子も閉じる（決まり 8 の改め）。Shift なら子は残る', () => {
    let m = Mandara.create('home', resolve);
    const a = openK(m, 'staff/a', m.rootId); m = a.mandara;
    const after = m.remove(a.id, { keepChildren: true });
    expect(after.findByUrl('staff/a/wishes')?.parentId).toBe(m.rootId);
    expect(after.findByUrl('staff/a/history')?.parentId).toBe(m.rootId);
    expect(m.remove(a.id).size).toBe(1);
  });
});

describe('物を中心にした 9 マス（泡の中身の中の ObjectView のまわり）', () => {
  const setup = () => {
    let m = Mandara.create('home', resolve);
    const sch = open(m, 'schedule', m.rootId, { cell: 6 }); m = sch.mandara;
    return { m, sch: sch.id };
  };
  const screen = { x: 0, y: 0, w: 1200, h: 800 };
  const sizeOf = (sch: string) => (id: string) => (id === sch ? { w: 900, h: 600, grow: true } : { w: 200, h: 120 });
  /** 勤務表の中の物：早責・予責・休日の札（中身の px） */
  const OBJECTS: Record<string, { x: number; y: number; w: number; h: number }> = {
    'staff/a': { x: 40, y: 40, w: 60, h: 30 },
    'staff/b': { x: 110, y: 40, w: 60, h: 30 },
    memo: { x: 400, y: 40, w: 60, h: 30 },
  };
  const objectRectOf = (_id: string, url: string) => OBJECTS[url] ?? null;
  /** `carrying`：泡を運んでいる間（空きマスが落とし先として場所を取る） */
  const placeOf = (m: Mandara, at: string, sch: string, carrying = false) =>
    layOut(m, targetTracks(m, Viewpoint.at(at).enter(m), null, carrying), screen, sizeOf(sch), at, objectRectOf);

  it('押した物を中心にした 9 マスに座る。泡のまわりのマスは埋まらない', () => {
    const { m: m0, sch } = setup();
    const r = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const b = r.mandara.get(r.id);
    expect([b.parentId, b.center, b.cell]).toEqual([sch, 'staff/a', 2]);   // 前例が無ければ下
    expect(r.mandara.around(sch, null)).toHaveLength(0);
    expect(r.mandara.isFloating(r.id)).toBe(true);
    expect(r.mandara.stageOf(r.id)).toBe(sch);
  });

  it('手前の面に出る：親の箱より大きくても切られず、親の箱からはみ出てよい。海からは出ない', () => {
    let m = Mandara.create('home', resolve);
    const memo = open(m, 'memo', m.rootId, { cell: 8 }); m = memo.mandara;      // 横長で低い泡（制約の帯のような）
    const r = open(m, 'staff/a', memo.id, { center: 'staff/a' }); m = r.mandara;
    const size = (id: string) => (id === memo.id ? { w: 900, h: 150 } : id === r.id ? { w: 400, h: 380 } : { w: 600, h: 300 });
    const p = layOut(m, targetTracks(m, Viewpoint.at(r.id).enter(m)), screen, size, r.id, objectRectOf);
    const host = p.get(memo.id)!.box!, pop = p.get(r.id)!.box!;
    expect([pop.cw, pop.ch]).toEqual([400, 380]);                              // 自前の大きさのまま
    expect(pop.y + pop.h).toBeGreaterThan(host.y + host.h);                    // 親の箱の外へ出ている
    expect(pop.x).toBeGreaterThanOrEqual(0);
    expect(pop.x + pop.w).toBeLessThanOrEqual(1200);
    expect(pop.y + pop.h).toBeLessThanOrEqual(800);
  });

  it('物に接して、物を避ける：下のマスなら物の下辺の下、左をそろえる。物とは重ならない', () => {
    const { m: m0, sch } = setup();
    const r = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const p = placeOf(r.mandara, r.id, sch);
    const obj = p.get(sch)!.objects!.get('staff/a')!, pop = p.get(r.id)!.box!;
    // 泡のまわりのマスと同じ置き方：マスの内側に余白（gap）、上にヘッダーのぶん
    expect(pop.x).toBeCloseTo(obj.x + LAYOUT.gap);
    expect(pop.y).toBeGreaterThan(obj.y + obj.h);
    expect(pop.scale).toBe(p.get(sch)!.box!.scale);
    const right = placeOf(r.mandara.place(r.id, 6), r.id, sch).get(r.id)!.box!;   // 右のマス
    expect(right.x).toBeGreaterThan(obj.x + obj.w);
    expect(right.y).toBeCloseTo(obj.y + LAYOUT.gap + LAYOUT.header);
  });

  it('同じ関係が続けて開かれたら、別の物から開いても同じ席に並ぶ（並びは先客の中心を受け継ぐ）', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const b = open(a.mandara, 'staff/b', sch, { center: 'staff/b' });
    const m = b.mandara;
    const row = m.get(m.get(b.id).parentId as string);
    expect([row.isGroup, row.center, row.cell, row.parentId]).toEqual([true, 'staff/a', 2, sch]);
    const p = placeOf(m, b.id, sch);
    const ba = p.get(a.id)!.box!, bb = p.get(b.id)!.box!;
    expect(bb.y).toBeCloseTo(ba.y);                             // 横に並ぶ
    expect(bb.x).toBeGreaterThan(ba.x + ba.w);
  });

  it('物のまわりの泡から開いたものも、ふつうの泡と同じ：その泡を中心にした 9 マスに出て、場所をもらう', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const w = open(a.mandara, 'staff/a/wishes', a.id);
    const b = w.mandara.get(w.id);
    expect([b.parentId, b.center, b.openerId]).toEqual([a.id, null, a.id]);
    const p = placeOf(w.mandara, a.id, sch);
    const pa = p.get(a.id)!.box!, pw = p.get(w.id)!.box!;
    expect(pw.scale).toBe(pa.scale);
    expect(pw.x).toBeGreaterThanOrEqual(pa.x + pa.w);                          // 右のマス（6）：重ならない
    // その中の物を押して開けば、その物のまわり
    const h = open(w.mandara, 'staff/a/history', a.id, { center: 'memo' });
    expect([h.mandara.get(h.id).parentId, h.mandara.get(h.id).center]).toEqual([a.id, 'memo']);
  });

  it('物を押さずに開いた前例は、物を押して開くことを妨げない（前例が決めるのはマスだけ）', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch);                                         // ボタンなどから：泡のまわり
    expect(a.mandara.get(a.id).center).toBeNull();
    const b = open(a.mandara.remove(a.id), 'staff/b', sch, { center: 'staff/b' });
    expect(b.mandara.get(b.id).center).toBe('staff/b');
  });

  it('別の物のまわりの泡どうしが重なりそうなら、あとから開いたほうが退く', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const memo = open(a.mandara, 'memo', sch, { center: 'staff/b' });   // 隣の物の下 ── そのままだと重なる
    const p = placeOf(memo.mandara, memo.id, sch);
    const pa = p.get(a.id)!.box!, pm = p.get(memo.id)!.box!;
    const overlap = pa.x < pm.x + pm.w && pm.x < pa.x + pa.w && pa.y < pm.y + pm.h && pm.y < pa.y + pa.h;
    expect(overlap).toBe(false);
    expect(placeOf(memo.mandara, memo.id, sch).get(a.id)!.box).toEqual(placeOf(a.mandara, a.id, sch).get(a.id)!.box);
  });

  it('中心は風で替えられ、それが前例になる（物のまわりから泡のまわりへ引き出せば、次も泡のまわり）', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    let m = a.mandara.place(a.id, 2, undefined, null);
    expect([m.get(a.id).center, m.get(a.id).cell]).toEqual([null, 2]);
    m = m.remove(a.id);
    const c = open(m, 'staff/c', sch, { center: 'staff/b' });
    expect([c.mandara.get(c.id).center, c.mandara.get(c.id).cell]).toEqual([null, 2]);
  });

  it('風：中身の上では、そばの物を中心にした 9 マスへ。物そのものの上には座れない。外へ出せば泡のまわり', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const m = a.mandara;
    const p = placeOf(m, a.id, sch, true);
    const objB = p.get(sch)!.objects!.get('staff/a')!;
    const objectAt = () => ({ url: 'memo', rect: { x: objB.x + 360 * p.get(sch)!.box!.scale, y: objB.y, w: objB.w, h: objB.h } });
    const memoRect = objectAt().rect;
    // 泡のまわりに居る泡を、中身の上へ持ってきたとき
    const around = m.place(a.id, 2, undefined, null);
    const t1 = windTarget(around, p, a.id, memoRect.x + memoRect.w + 20, memoRect.y + 5, objectAt)!;
    expect(t1).toMatchObject({ kind: 'move', center: 'memo', cell: 6 });
    expect(applyWind(around, a.id, t1, 0, 0).get(a.id)).toMatchObject({ center: 'memo', cell: 6 });
    expect(windTarget(around, p, a.id, memoRect.x + 2, memoRect.y + 2, objectAt)).toBeNull();
    const outer = cellRect(p.get(sch)!, 2);
    const t2 = windTarget(m, p, a.id, outer.x + outer.w / 2, outer.y + outer.h * 0.8, objectAt);
    expect(t2).toMatchObject({ center: null });
  });

  it('風：浮いている泡は、中身の上なら落とした所に留まる（物の上でもよい。席・中心は変わらず、保存形を往復できる）', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const p = placeOf(a.mandara, a.id, sch, true);
    const body = p.get(sch)!.box!, was = p.get(a.id)!.box!;
    const objectAt = () => ({ url: 'memo', rect: { x: body.x, y: body.y, w: body.w, h: body.h } });
    const t = windTarget(a.mandara, p, a.id, body.x + 5, body.y + 5, objectAt)!;
    expect(t.kind).toBe('float');
    const moved = applyWind(a.mandara, a.id, t, 0, 0, { x: 0.1, y: 0.2 });
    expect(moved.get(a.id)).toMatchObject({ center: 'staff/a', cell: a.mandara.get(a.id).cell, floatAt: { x: 0.1, y: 0.2 } });
    const now = placeOf(moved, a.id, sch, true).get(a.id)!.box!;
    expect([now.x, now.y]).not.toEqual([was.x, was.y]);
    expect([now.w, now.h]).toEqual([was.w, was.h]);
    expect(Mandara.fromPlain(JSON.parse(JSON.stringify(moved.toPlain()))).get(a.id).floatAt).toEqual({ x: 0.1, y: 0.2 });
    // 席に着き直せば、置いた所は忘れる
    expect(moved.place(a.id, 2, undefined, null).get(a.id).floatAt).toBeNull();
  });

  it('浮いている泡が開いている間、浮かせている泡も開いたまま。視点も「中心＋マス」で動く', () => {
    const { m: m0, sch } = setup();
    const a = open(m0, 'staff/a', sch, { center: 'staff/a' });
    const m = a.mandara;
    let v = Viewpoint.at(sch).enter(m);                         // 膜を開く
    v = v.enter(m);                                             // 物のまわりへ
    expect([v.center, v.cursor, v.isOpen]).toEqual(['staff/a', 2, true]);
    expect(v.move(0, -1).cursor).toBe(2);                       // 物そのもの（中心）へは動かない
    v = v.enter(m);
    expect(v.currentId).toBe(a.id);
    expect(v.openIds(m)).toEqual([a.id, sch]);
    v = v.exit(m);
    expect([v.currentId, v.isOpen, v.center]).toEqual([sch, true, null]);
    expect(Viewpoint.at(m.rootId).tap(m, a.id).openIds(m)).toEqual([a.id, sch]);
  });

  it('中心を持つ前の記録も読める（内の輪だった泡は、自分の url の物を中心にする）', () => {
    const { m: m0, sch } = setup();
    const m = open(m0, 'staff/a', sch, { center: 'staff/a' }).mandara;
    const plain = JSON.parse(JSON.stringify(m.toPlain()));
    for (const b of plain.bubbles) {
      b.ring = b.center ? 'inner' : 'outer'; delete b.center; b.origin = { x: 0.1, y: 0.1 };
      b.precedents = { memo: 4, 'staff/:id': { ring: 'inner', cell: 2 } };
    }
    const back = Mandara.fromPlain(plain);
    expect(back.root.center).toBeNull();
    expect(back.all().find((b) => b.url === 'staff/a')?.center).toBe('staff/a');
    expect(back.root.precedentFor('memo')).toEqual({ cell: 4, aroundObject: false });
    expect(back.root.precedentFor('staff/:id')).toEqual({ cell: 2, aroundObject: true });
  });
});

describe('Viewpoint：視点だけが動く', () => {
  const setup = () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId, { cell: 4 }); m = list.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    return { m, list: list.id, a: a.id };
  };

  it('4 → 5 → 5 で、送る・入る・膜が開く。0 → 0 で、閉じる・出る', () => {
    const { m, list } = setup();
    let v = Viewpoint.at(m.rootId).move(-1, 0);
    expect(v.cursor).toBe(4);
    v = v.enter(m);
    expect([v.currentId, v.cursor, v.isOpen]).toEqual([list, 5, false]);
    v = v.enter(m);
    expect(v.isOpen).toBe(true);
    v = v.exit(m);
    expect([v.currentId, v.isOpen]).toEqual([list, false]);
    v = v.exit(m);
    expect([v.currentId, v.cursor]).toEqual([m.rootId, 4]);
  });

  it('カーソルを中心から動かすと膜は閉じる。端では止まる。空のマスへは入れない', () => {
    const { m } = setup();
    let v = Viewpoint.at(m.rootId).enter(m);
    expect(v.isOpen).toBe(true);
    v = v.move(1, 0);
    expect([v.cursor, v.isOpen]).toEqual([6, false]);
    expect(v.move(1, 0).cursor).toBe(6);
    expect(v.enter(m)).toBe(v);
  });

  it('膜を押す：今いる泡なら開く／カーソルの子なら入って開く／ほかの子ならカーソルが行く', () => {
    const { m, list, a } = setup();
    let v = Viewpoint.at(m.rootId);
    v = v.tap(m, list);
    expect([v.currentId, v.cursor, v.isOpen]).toEqual([m.rootId, 4, false]);
    v = v.tap(m, list);
    expect([v.currentId, v.isOpen]).toEqual([list, true]);
    v = v.tap(m, a);
    expect([v.currentId, v.cursor, v.isOpen]).toEqual([list, 6, false]);
    v = v.tap(m, m.rootId);
    expect([v.currentId, v.cursor]).toEqual([m.rootId, 5]);
  });

  it('今いる泡が消えたら、残っている先祖へ出て、消えた枝のマスを指す', () => {
    const { m, list, a } = setup();
    const v = Viewpoint.at(a).reconcile(m, m.remove(list));
    expect([v.currentId, v.cursor]).toEqual([m.rootId, 4]);
  });

  it('中身を持たない泡（並び）の中心で 5 を押すと、中心に座っている泡へ入る', () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId); m = list.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    const b = open(m, 'staff/b', list.id); m = b.mandara;       // 並びができ、b は中心（5）に座る
    const rowId = m.get(b.id).parentId as string;
    expect(m.get(b.id).cell).toBe(5);
    const v = Viewpoint.at(rowId).enter(m);
    expect([v.currentId, v.cursor]).toEqual([b.id, 5]);
  });
});

describe('配置：列幅・行幅の比', () => {
  const screen = { x: 0, y: 0, w: 1200, h: 800 };
  const sizeOf = () => ({ w: 300, h: 300 });
  const setup = () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId, { cell: 4 }); m = list.mandara;
    const map = open(m, 'map', m.rootId, { cell: 6 }); m = map.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    return { m, list: list.id, map: map.id, a: a.id };
  };

  const sizeOfAt = (m: Mandara) => (id: string) => (m.get(id).hasSelf ? { w: 300, h: 200 } : null);

  it('入りきる間は、マスは中身が要る分だけ。余りはまとまりの外側に回り、まとまりは真ん中に寄る', () => {
    const { m } = setup();
    const small = (id: string) => (m.get(id).hasSelf ? { w: 200, h: 150 } : null);
    const p = layOut(m, targetTracks(m, Viewpoint.at(m.rootId)), screen, small);
    const root = p.get(m.rootId)!;
    const used = root.xs[3] - root.xs[0];
    expect(used).toBeLessThan(1200);
    expect(root.xs[0] - 0).toBeCloseTo(1200 - root.xs[3]);      // 左右の余白が同じ
    for (const b of m.all()) {
      const q = p.get(b.id)!;
      if (!q.box) continue;
      const c = cellRect(q, 5);
      expect(q.box.scale).toBe(1);                              // 原寸
      expect(q.box.x).toBeGreaterThanOrEqual(c.x - 1e-6);
      expect(q.box.x + q.box.w).toBeLessThanOrEqual(c.x + c.w + 1e-6);
    }
    // 泡と泡は隣り合う：一覧（4）とホーム（5）のあいだは、余白 2 つぶんだけ
    const list = p.get([...m.all()].find((b) => b.url === 'staff')!.id)!.box!;
    expect(root.box!.x - (list.x + list.w)).toBeLessThanOrEqual(2 * 8 + 1e-6 + 216);   // 一覧の右には一覧の子（staff/a）のマス
  });

  it('入りきる間は、カーソルを動かしても開いても、ほかの泡の大きさは変わらない', () => {
    const { m, list, map } = setup();
    const small = (mm: Mandara) => (id: string) => (mm.get(id).hasSelf ? { w: 200, h: 150 } : null);
    const boxOf = (mm: Mandara, v: Viewpoint, id: string) => layOut(mm, targetTracks(mm, v), screen, small(mm)).get(id)!.box!;
    const home = Viewpoint.at(m.rootId);
    expect(boxOf(m, home.pointAt(4), map).w).toBeCloseTo(boxOf(m, home, map).w);
    const opened = open(m, 'memo', m.rootId, { cell: 2 }).mandara;
    expect(boxOf(opened, home, map).w).toBeCloseTo(boxOf(m, home, map).w);
    expect(boxOf(opened, home, list).w).toBeCloseTo(boxOf(m, home, list).w);
  });

  it('入りきらないときだけ縮め合う：カーソルのマス・入った泡が広く、親と兄弟は消えずに縁に残る', () => {
    const { m, list, map } = setup();
    const big = sizeOfAt(m);
    const narrow = { x: 0, y: 0, w: 700, h: 500 };
    const width = (v: Viewpoint, id: string) => layOut(m, targetTracks(m, v), narrow, big).get(id)!.region.w;
    const home = Viewpoint.at(m.rootId);
    expect(width(home.pointAt(4), list)).toBeGreaterThan(width(home, list));
    const inside = Viewpoint.at(list);
    expect(width(inside, list)).toBeGreaterThan(width(home.pointAt(4), list));
    const p = layOut(m, targetTracks(m, inside), narrow, big);
    expect(p.get(map)!.visible).toBe(true);
    expect(p.get(m.rootId)!.box).not.toBeNull();
  });

  it('縮め合うのは本当に入りきらないぶんだけ：縦が詰まって縮んだ泡が使わない横は、隣に回る', () => {
    // 表（背が高く幅も広い）の上に今いる泡、右上にもう 1 つ。縦が足りないので表は縮み、幅を使いきらない
    let m = Mandara.create('home', resolve);
    const sch = open(m, 'schedule', m.rootId); m = sch.mandara;
    const top = open(m, 'memo', sch.id, { cell: 8 }); m = top.mandara;
    const side = open(m, 'map', sch.id, { cell: 9 }); m = side.mandara;
    const size = (id: string) => (id === sch.id ? { w: 1400, h: 1200 } : id === m.rootId ? { w: 40, h: 40 } : { w: 600, h: 150 });
    const wide = { x: 0, y: 0, w: 1700, h: 800 };                            // 横の要る分（表 1400 ＋ 右上 600）は入らないが…
    const p = layOut(m, targetTracks(m, Viewpoint.at(top.id)), wide, size, top.id);
    expect(p.get(sch.id)!.box!.scale).toBeLessThan(0.6);                     // 表は縦に合わせて縮む（幅は 1400 も使わない）
    expect(p.get(top.id)!.box!.scale).toBe(1);
    expect(p.get(side.id)!.box!.scale).toBeCloseTo(1);                       // …ので、右上は縮む理由が無い。原寸で出る
  });

  it('今いる泡を原寸で切っても、ペシャンコにはしない：場所が狭ければ、各軸 keep ぶんの中身が見えるまで縮める', () => {
    let m = Mandara.create('home', resolve);
    const sch = open(m, 'schedule', m.rootId); m = sch.mandara;
    const size = (id: string) => (id === sch.id ? { w: 1400, h: 1200 } : { w: 40, h: 40 });
    // 横は広いが、縦はとても狭い画面（原寸で切ると 100px ほどの帯になる）
    const flat = layOut(m, targetTracks(m, Viewpoint.at(sch.id)), { x: 0, y: 0, w: 1600, h: 160 }, size, sch.id).get(sch.id)!.box!;
    expect(flat.ch).toBeGreaterThanOrEqual(LAYOUT.keep - 1e-6);           // 中身は 240px ぶん見えている（細い帯に切られない）
    expect(flat.scale).toBeLessThan(1);                                      // そのぶん縮む
    // 場所が十分なら、今まで通り原寸で切る
    const roomy = layOut(m, targetTracks(m, Viewpoint.at(sch.id)), { x: 0, y: 0, w: 1600, h: 700 }, size, sch.id).get(sch.id)!.box!;
    expect(roomy.scale).toBe(1);
    expect(roomy.ch).toBeLessThan(1200);
  });

  it('空きマスは場所を取らない。運んでいる間（風・外からのドラッグ）だけ、落とし先として少し取る', () => {
    const m = Mandara.create('home', resolve);
    const at = Viewpoint.at(m.rootId);
    const quiet = layOut(m, targetTracks(m, at), screen, sizeOfAt(m)).get(m.rootId)!;
    for (const c of [1, 2, 3, 4, 6, 7, 8, 9] as const) expect(cellRect(quiet, c).w * cellRect(quiet, c).h).toBe(0);
    // カーソルが空きマスを指しても、場所は取らない（どこを指しているかは曼荼羅九枡が示す）
    const pointing = layOut(m, targetTracks(m, at.pointAt(4)), screen, sizeOfAt(m)).get(m.rootId)!;
    expect(cellRect(pointing, 4).w).toBe(0);
    const p = layOut(m, targetTracks(m, at, null, true), screen, sizeOfAt(m));
    const root = p.get(m.rootId)!;
    expect(cellRect(root, 4).w).toBeGreaterThan(0);
    expect(cellRect(root, 4).w).toBeLessThanOrEqual(40 + 1e-6);
    expect(root.box!.x + root.box!.w / 2).toBeCloseTo(600);
  });

  it('今いる泡は縮めない：入らなければ箱を切り、広がる中身は余りを受け取って箱ごと広がる', () => {
    const { m, list, map } = setup();
    const big = (id: string) => (id === list ? { w: 2000, h: 1500 } : m.get(id).hasSelf ? { w: 300, h: 300 } : null);
    const v = Viewpoint.at(list);
    const shrunk = layOut(m, targetTracks(m, v), screen, big).get(list)!.box!;
    expect(shrunk.scale).toBeLessThan(1);                       // 誰が今いる泡か言わなければ、縮めて収める
    const kept = layOut(m, targetTracks(m, v), screen, big, list).get(list)!.box!;
    expect(kept.scale).toBe(1);
    expect(kept.cw).toBeLessThan(2000);
    expect(kept.w).toBeCloseTo(kept.cw);
    const grow = (id: string) => (id === list ? { w: 300, h: 300, grow: true } : m.get(id).hasSelf ? { w: 200, h: 150 } : null);
    const p = layOut(m, targetTracks(m, v), screen, grow, list);
    const grown = p.get(list)!.box!;
    expect(grown.scale).toBe(1);
    expect(grown.cw).toBeGreaterThan(300);                      // 余りを受け取った
    expect(p.get(map)!.box!.w).toBeCloseTo(200);                // ほかの泡は原寸のまま
  });

  it('マスが中身より広いとき、泡はふだん親の側に寄り、寄りを決めればその余りの中で動く', () => {
    const { m: m0, map } = setup();
    const m = open(m0, 'memo', m0.rootId, { cell: 9 }).mandara;   // 地図（6）と同じ列に、幅の広いメモ
    const wide = (id: string) => (m.get(id).url === 'memo' ? { w: 500, h: 150 } : m.get(id).hasSelf ? { w: 200, h: 150 } : null);
    const boxX = (mm: Mandara) => layOut(mm, targetTracks(mm, Viewpoint.at(mm.rootId)), screen, wide).get(map)!.box!.x;
    expect(boxX(m.lean(map, { x: -1, y: 0 }))).toBeCloseTo(boxX(m));   // 親（右の列の左側）へ寄っている
    expect(boxX(m.lean(map, { x: 1, y: 0 }))).toBeGreaterThan(boxX(m));
  });

  it('動きは比の補間：途中の値は前後の間にあり、いずれ目標に着く', () => {
    const { m } = setup();
    const from = targetTracks(m, Viewpoint.at(m.rootId)).get(m.rootId)!;
    const to = targetTracks(m, Viewpoint.at(m.rootId).pointAt(6)).get(m.rootId)!;
    const mid = easeTracks(from, to, 0.5);
    expect(mid.moving).toBe(true);
    expect(mid.tracks.fx).toBeCloseTo(1.5);
    let t = from, moving = true, n = 0;
    while (moving && n++ < 200) ({ tracks: t, moving } = easeTracks(t, to, 0.3));
    expect(t).toEqual(to);
  });

  it('風：同じマスなら寄り、別のマスなら入れ替え、泡の真ん中なら中へ', () => {
    const { m, list, map } = setup();
    const p = layOut(m, targetTracks(m, Viewpoint.at(m.rootId), null, true), screen, sizeOf);
    const own = cellRect(p.get(m.rootId)!, 6);
    const t1 = windTarget(m, p, map, own.x + own.w * 0.95, own.y + own.h / 2)!;
    expect(t1.kind).toBe('lean');
    const leaned = applyWind(m, map, t1, own.x + own.w * 0.95, own.y + own.h / 2).get(map).lean;
    expect(leaned.x).toBeCloseTo(0.9);
    expect(leaned.y).toBe(0);

    const other = cellRect(p.get(m.rootId)!, 4);
    const t2 = windTarget(m, p, map, other.x + 3, other.y + 3)!;
    expect(t2.kind).toBe('swap');
    const swapped = applyWind(m, map, t2, other.x + 3, other.y + 3);
    expect([swapped.get(map).cell, swapped.get(list).cell]).toEqual([4, 6]);

    const box = p.get(list)!.box!;
    const t3 = windTarget(m, p, map, box.x + box.w / 2, box.y + box.h / 2)!;
    expect(t3.kind).toBe('nest');
    expect(applyWind(m, map, t3, 0, 0).get(map).parentId).toBe(list);
  });

  it('風：親の外へ引くと、先祖の空きマスへ持ち出せる。自分の枝へは落とせない', () => {
    const { m, list, map, a } = setup();
    const p = layOut(m, targetTracks(m, Viewpoint.at(m.rootId), null, true), screen, sizeOf);
    const free = cellRect(p.get(m.rootId)!, 8);
    const t = windTarget(m, p, a, free.x + free.w / 2, free.y + free.h / 2)!;
    expect(t.kind).toBe('out');
    const out = applyWind(m, a, t, free.x + free.w / 2, free.y + free.h / 2);
    expect([out.get(a).parentId, out.get(a).cell]).toEqual([m.rootId, 8]);
    expect(out.get(a).openerId).toBe(list);
    const uncle = p.get(map)!.box!;
    expect(windTarget(m, p, a, uncle.x + 2, uncle.y + 2)!.kind).toBe('nest');
  });
});

describe('配置：今いる泡の空きマス', () => {
  it('運んでいる間、入った泡は、空きマス（落とし先）のぶんも親に場所を求める ── 中身が切れない', () => {
    let m = Mandara.create('home', resolve);
    const memo = open(m, 'memo', m.rootId, { cell: 8 }); m = memo.mandara;
    const sizeOf = (id: string) => (id === memo.id ? { w: 600, h: 150 } : m.get(id).hasSelf ? { w: 1500, h: 1100, grow: true } : null);
    const v = Viewpoint.at(memo.id).enter(m);
    const box = layOut(m, targetTracks(m, v, null, true), { x: 0, y: 0, w: 1200, h: 800 }, sizeOf, memo.id).get(memo.id)!.box!;
    expect(box.scale).toBe(1);
    expect(box.ch).toBeGreaterThanOrEqual(150 * LAYOUT.fitHere - 1e-6);
  });
});

describe('地図：8 分木をまるごと星の形で描き、今いる泡を中心にした魚眼で見る', () => {
  const setup = () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId, { cell: 4 }); m = list.mandara;
    const map = open(m, 'map', m.rootId, { cell: 6 }); m = map.mandara;
    const a = open(m, 'staff/a', list.id, { near: 2 }); m = a.mandara;
    return { m, list: list.id, map: map.id, a: a.id };
  };
  const at = (s: ReturnType<typeof starMap>, id: string) => s.nodes.find((n) => n.id === id)!;

  it('中心は今いる泡。子は、マスの方角へ伸びた枝の先（テンキーの数字を持つ）', () => {
    const { m, list, map } = setup();
    const s = starMap(m, m.rootId);
    expect([at(s, m.rootId).x, at(s, m.rootId).y, at(s, m.rootId).size]).toEqual([0, 0, 1]);
    expect(at(s, list).x).toBeCloseTo(-fisheye(1));
    expect([at(s, list).y, at(s, list).key, at(s, list).parentId]).toEqual([0, 4, m.rootId]);
    expect(at(s, map).x).toBeCloseTo(fisheye(1));
    expect(at(s, map).key).toBe(6);
  });

  it('立体：子は親の段に並び、段は縮みと同じ比で奥へ下がる。焦点を孫の親へ移せば、同じ形で寄って見える', () => {
    const { m, list, a } = setup();
    const tree = starTree(m), root = tree.get(m.rootId)!, child = tree.get(list)!, grand = tree.get(a)!;
    expect(root.z).toBe(0);
    expect(child.z).toBeCloseTo(starFloorOf(root));
    expect(grand.z - child.z).toBeCloseTo((child.z - root.z) * STAR.shrink);
    // 奥の段ほど画面の下（吊った木）
    const f = starFocus3dOf(tree, m.rootId);
    expect(starLook(f, root.x, root.y, starFloorOf(root)).y).toBeGreaterThan(starLook(f, root.x, root.y, root.z).y);
    // クローズアップ：子に寄ったときの「子と、その段の中心」は、根に居たときの「根と、その段の中心」と同じ見え方
    const g = starFocus3dOf(tree, list);
    const near = starLook(g, child.x, child.y, starFloorOf(child)), far = starLook(f, root.x, root.y, starFloorOf(root));
    expect(near.x).toBeCloseTo(far.x);
    expect(near.y).toBeCloseTo(far.y);
  });

  it('孫は、子からまた同じ星が縮んで出る（下のマス ＝ 下へ）。数字は持たない', () => {
    const { m, list, a } = setup();
    const s = starMap(m, m.rootId);
    expect(m.get(a).cell).toBe(2);
    expect(at(s, a).x).toBeLessThan(0);
    expect(at(s, a).y).toBeGreaterThan(at(s, list).y);
    expect(at(s, a).size).toBeLessThan(at(s, list).size);
    expect([at(s, a).key, at(s, a).distance, at(s, a).parentId]).toEqual([null, 2, list]);
  });

  it('どこにいても木はまるごと見える：親は逆の方角、遠い点は縁へ寄って小さくなる（縁は越えない）', () => {
    const { m, list, map, a } = setup();
    const s = starMap(m, a);
    expect(s.nodes.map((n) => n.id).sort()).toEqual([m.rootId, list, map, a].sort());
    expect([at(s, a).x, at(s, a).y]).toEqual([0, 0]);
    expect(at(s, list).y).toBeLessThan(0);                                    // a は一覧の下（2）にいる → 一覧は上
    expect(at(s, map).x).toBeGreaterThan(at(s, m.rootId).x);                  // 方角は保たれる
    for (const n of s.nodes) expect(Math.hypot(n.x, n.y)).toBeLessThan(STAR.rim);
    expect(at(s, map).distance).toBe(3);
  });

  it('9 マスの入れ子：子の 9 マスは、親の 1 マスにちょうど収まる', () => {
    const { m, list } = setup();
    const tree = starTree(m), root = tree.get(m.rootId)!, child = tree.get(list)!;
    expect(3 * child.reach).toBeCloseTo(root.reach);                           // 子の 9 マスの 1 辺 ＝ 親のマスの 1 辺
    expect(child.x).toBeCloseTo(root.x - root.reach);                          // 子は親のマスの真ん中
    // 今いる泡の 9 マスの線：焦点のそばではほぼまっすぐで、マスの 1 辺は枝の長さ
    const lines = starGrid(tree, starFocusOf(tree, m.rootId), m.rootId);
    expect(lines).toHaveLength(8);
    const xs = lines.flat().map((p) => p.x);
    expect(Math.max(...xs)).toBeLessThan(STAR.rim);
    expect(Math.max(...xs)).toBeGreaterThan(1);
  });

  it('物から開いた泡（手前の面）も地図に出る。物のまわりを見ている間は、数字はそちらへ付く', () => {
    let m = Mandara.create('home', resolve);
    const sch = open(m, 'schedule', m.rootId, { cell: 6 }); m = sch.mandara;
    const pop = open(m, 'staff/a', sch.id, { center: 'staff/a' }); m = pop.mandara;
    const kid = open(m, 'memo', sch.id, { cell: 8 }); m = kid.mandara;
    const s = starMap(m, sch.id);
    expect(at(s, pop.id).front).toBe(true);
    expect([at(s, pop.id).key, at(s, kid.id).key]).toEqual([null, 8]);
    const around = starMap(m, sch.id, 'staff/a');
    expect([at(around, pop.id).key, at(around, kid.id).key]).toEqual([m.get(pop.id).cell, null]);
  });
});

describe('針の急所：触れた泡でなく、急所に触れた泡だけが消える', () => {
  const box = (id: string, x: number, y: number, w = 300, h = 200, layer = 0) => ({ id, rect: { x, y, w, h }, layer });
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it('急所は泡の中で、針に近い所に出る。ただし針の先には出さない（現れた瞬間に刺さらない）', () => {
    const needle = { x: 600, y: 100 };                                        // 泡の右に針
    const s = placeSpots([box('a', 0, 0)], needle, new Map()).get('a')!;
    expect(s.x).toBeGreaterThan(250);                                          // 針のある右側
    expect(s.x).toBeLessThanOrEqual(300);
    const inner = placeSpots([box('a', 0, 0)], { x: 150, y: 100 }, new Map()).get('a')!;
    expect(d(inner, { x: 150, y: 100 })).toBeGreaterThanOrEqual(NEEDLE.radius * NEEDLE.clear);
  });

  it('同じくらい近ければ、× のそば（右上）に寄る', () => {
    const s = placeSpots([box('a', 0, 0)], { x: 150, y: -400 }, new Map()).get('a')!;   // 真上の遠く
    expect(s.x).toBeGreaterThan(150);
    expect(s.y).toBeLessThanOrEqual(NEEDLE.radius + 3);                         // いちばん上の段（縁から急所 1 つぶん）
  });

  it('ほかの急所と重ならない。手前の泡に隠れた所にも出さない', () => {
    const needle = { x: 310, y: 100 };
    const spots = placeSpots([box('a', 0, 0), box('b', 0, 0)], needle, new Map());
    expect(d(spots.get('a')!, spots.get('b')!)).toBeGreaterThanOrEqual(NEEDLE.radius * NEEDLE.apart);
    const front = box('f', 200, 50, 120, 100, 1);
    const under = placeSpots([box('a', 0, 0), front], needle, new Map()).get('a')!;
    const r = front.rect;
    expect(under.x >= r.x - NEEDLE.radius && under.x <= r.x + r.w + NEEDLE.radius
      && under.y >= r.y - NEEDLE.radius && under.y <= r.y + r.h + NEEDLE.radius).toBe(false);
  });

  it('すでに急所を持つ泡には置き直さない（狙っている間に逃げない）', () => {
    const spots = placeSpots([box('a', 0, 0)], { x: 600, y: 100 }, new Map([['a', { x: 10, y: 10 }]]));
    expect(spots.has('a')).toBe(false);
  });

  it('速く引いても、通り過ぎた急所には刺さる', () => {
    expect(touches({ x: 50, y: 50 }, { x: 0, y: 50 }, { x: 100, y: 50 })).toBe(true);
    expect(touches({ x: 50, y: 80 }, { x: 0, y: 50 }, { x: 100, y: 50 })).toBe(false);
  });
});

describe('寄せ留めた泡：膜が開いたまま、留めたときの大きさより縮まない（泡と泡のあいだで物を運ぶため）', () => {
  const screen = { x: 0, y: 0, w: 1200, h: 800 };
  const setup = () => {
    let m = Mandara.create('home', resolve);
    const list = open(m, 'staff', m.rootId, { cell: 4 }); m = list.mandara;
    const map = open(m, 'map', m.rootId, { cell: 6 }); m = map.mandara;
    const a = open(m, 'staff/a', list.id); m = a.mandara;
    return { m, list: list.id, map: map.id, a: a.id };
  };
  /** どれも大きい：入りきらないので縮め合う */
  const big = (m: Mandara) => (id: string) => (m.get(id).hasSelf ? { w: 900, h: 600 } : null);

  it('掴む・放すは視点を動かさない。視点がどこへ動いても掴んだまま', () => {
    const { m, a, map } = setup();
    const v = Viewpoint.at(a).enter(m).toggleHold(map);
    expect(v.currentId).toBe(a);
    expect(v.isHeld(map)).toBe(true);
    expect(v.exit(m).exit(m).move(1, 0).isHeld(map)).toBe(true);
    expect(v.toggleHold(map).isHeld(map)).toBe(false);
    expect(v.hold(map)).toBe(v);                                // 寄せ留めは、もう掴んでいれば何も変えない（外れない）
    expect(Viewpoint.at(a).hold(map, 0.5).heldFloors.get(map)).toBe(0.5);
  });

  it('掴んでいる泡は、今いる泡の膜を閉じても開いたまま', () => {
    const { m, a, map } = setup();
    const v = Viewpoint.at(a).enter(m).toggleHold(map);
    expect(new Set(v.openIds(m))).toEqual(new Set([a, map]));
    expect(v.exit(m).openIds(m)).toEqual([map]);
  });

  it('掴んでいる泡が消えたら、掴むのをやめる。記録しても残る', () => {
    const { m, a, map } = setup();
    const v = Viewpoint.at(a).toggleHold(map);
    expect(v.reconcile(m, m.remove(map)).held).toEqual([]);
    expect(Viewpoint.fromPlain(v.toPlain()).held).toEqual([map]);
    expect(Viewpoint.fromPlain(v.toggleHold(map).hold(map, 0.4).toPlain()).heldFloors.get(map)).toBe(0.4);
    expect(Viewpoint.fromPlain({ currentId: a, cursor: 5, open: false }).held).toEqual([]);
  });

  it('寄せ留めはフォーカスではない：留めても割り方は変わらず、泡は広がらない', () => {
    const { m, list, map } = setup();
    const v = Viewpoint.at(m.rootId).pointAt(6);                  // 地図は縮んでいるが、読める大きさで見えている
    const before = layOut(m, targetTracks(m, v), screen, big(m), m.rootId, undefined, v.heldFloors);
    const scale = before.get(map)!.box!.scale;
    expect(scale).toBeLessThan(1);
    expect(scale).toBeGreaterThan(LAYOUT.liteScale);
    const held = v.hold(map, scale);                              // 今の縮尺で留める
    expect(targetTracks(m, held)).toEqual(targetTracks(m, v));
    const after = layOut(m, targetTracks(m, held), screen, big(m), m.rootId, undefined, held.heldFloors);
    expect(after.get(map)!.box!.w).toBeCloseTo(before.get(map)!.box!.w, 0);
    expect(after.get(list)!.box!.w).toBeCloseTo(before.get(list)!.box!.w, 0);
  });

  it('寄せ留めた泡は、視点がよそへ動いても、留めたときの大きさより縮まない', () => {
    const { m, list, map } = setup();
    const size = big(m);
    const home = Viewpoint.at(m.rootId).pointAt(6);              // 地図が広く見えている所で留める
    const at = layOut(m, targetTracks(m, home), screen, size, m.rootId).get(map)!.box!;
    const away = Viewpoint.at(list).enter(m);                    // 反対側の泡に入る：留めていなければ、地図は縁に細る
    const loose = layOut(m, targetTracks(m, away), screen, size, list).get(map)!.box;
    expect(loose?.w ?? 0).toBeLessThan(at.w * 0.5);
    const held = away.hold(map, at.scale);
    const kept = layOut(m, targetTracks(m, held), screen, size, list, undefined, held.heldFloors).get(map)!.box!;
    expect(kept.scale).toBeGreaterThanOrEqual(at.scale - 0.01);
    expect(kept.scale).toBeLessThanOrEqual(at.scale + 0.02);    // 広がりもしない
  });

  /** 枝が深く、物のまわりに浮く泡もある木（c は a/wishes の中の物のまわりに浮く） */
  const deep = () => {
    let m = Mandara.create('home', resolve);
    const o = (url: string, opener: string, opt = {}) => { const r = open(m, url, opener, opt); m = r.mandara; return r.id; };
    const list = o('staff', m.rootId, { cell: 4 }), map = o('map', m.rootId, { cell: 6 });
    o('memo', m.rootId, { cell: 8 }); o('schedule', m.rootId, { cell: 2 });
    const a = o('staff/a', list, { cell: 4 });
    const aw = o('staff/a/wishes', a, { cell: 4 }); o('staff/a/history', a, { cell: 8 });
    const b = o('staff/b', map, { cell: 6, keep: true });
    const bw = o('staff/b/wishes', b, { cell: 6 });
    const c = o('staff/c', aw, { center: 'obj1' });
    return { m, list, map, a, aw, b, bw, c };
  };
  const solve = (m: Mandara, v: Viewpoint, size: (id: string) => { w: number; h: number } | null) =>
    layOut(m, targetTracks(m, v), screen, size, v.currentId, undefined, v.heldFloors);
  const shortSide = (box: { w: number; h: number }) => Math.min(box.w, box.h);

  it('小さく見えている所で留めても、見える大きさ（短いほうの辺 heldMin・題名だけにならない）までは残る', () => {
    const { m, list, map } = setup();
    const v = Viewpoint.at(list);                                 // 一覧にいる。地図は隣で、豆粒
    const tiny = solve(m, v, big(m)).get(map)!;
    expect(tiny.box!.scale).toBeLessThan(0.1);
    const kept = solve(m, v.hold(map, tiny.box!.scale), big(m)).get(map)!;
    expect(kept.lite).toBe(false);
    expect(kept.box!.scale).toBeGreaterThanOrEqual(LAYOUT.liteScale - 0.005);
    expect(shortSide(kept.box!)).toBeGreaterThanOrEqual(LAYOUT.heldMin - 1);
    // 縮尺が分からないまま留めても（0）同じ
    expect(shortSide(solve(m, v.hold(map), big(m)).get(map)!.box!)).toBeGreaterThanOrEqual(LAYOUT.heldMin - 1);
    // 小さい中身は、短いほうの辺が heldMin になる縮尺まで
    const mid = (id: string) => (m.get(id).hasSelf ? { w: 400, h: 250 } : null);
    const crowded = { ...screen, w: 500, h: 400 };
    const k = layOut(m, targetTracks(m, v), crowded, mid, list, undefined, v.hold(map).heldFloors).get(map)!;
    expect(shortSide(k.box!)).toBeGreaterThanOrEqual(LAYOUT.heldMin - 1);
  });

  it('子を持つ泡を留めて、別の枝の深い所へ入っても、留めたときの大きさより縮まない（先に削られたマスに負けない）', () => {
    const { m, list, a, map } = deep();
    const size = big(m);
    const near = Viewpoint.at(list);
    const scale = solve(m, near, size).get(a)!.box!.scale;
    expect(scale).toBeGreaterThan(LAYOUT.liteScale);
    const away = Viewpoint.at(map).hold(a, scale);
    expect(solve(m, away, size).get(a)!.box!.scale).toBeGreaterThanOrEqual(scale - 0.01);
  });

  it('物のまわりに浮く泡を留めて、別の枝へ入っても消えない（浮く元の泡も、見える大きさで残る）', () => {
    const { m, c, aw, bw } = deep();
    const size = big(m);
    const away = Viewpoint.at(bw).enter(m);
    expect(solve(m, away, size).get(c)!.box).toBeNull();          // 留めていなければ、浮く元ごと消える
    const p = solve(m, away.hold(c, 0.3), size);
    expect(p.get(c)!.visible).toBe(true);
    expect(p.get(c)!.box!.scale).toBeGreaterThanOrEqual(0.29);
    expect(p.get(aw)!.box).not.toBeNull();
  });

  it('どの泡を留めて、視点がどこへ動いても：画面の中にいて、見える大きさがあり、題名だけにならない', () => {
    const { m } = deep();
    for (const size of [big(m), (id: string) => (m.get(id).hasSelf ? { w: 420, h: 320 } : null)]) {
      for (const hb of m.all()) for (const tb of m.all()) for (const enter of [false, true]) {
        const at = enter ? Viewpoint.at(tb.id).enter(m) : Viewpoint.at(tb.id);
        const p = solve(m, at.hold(hb.id), size).get(hb.id)!;
        const where = `held=${hb.url} at=${tb.url}${enter ? '(in)' : ''}`;
        expect(p.visible, where).toBe(true);
        expect(p.lite, where).toBe(false);
        expect(shortSide(p.box!), where).toBeGreaterThanOrEqual(LAYOUT.heldMin - 1);
        expect(p.box!.x, where).toBeGreaterThanOrEqual(-1);
        expect(p.box!.y, where).toBeGreaterThanOrEqual(-1);
        expect(p.box!.x + p.box!.w, where).toBeLessThanOrEqual(screen.w + 1);
        expect(p.box!.y + p.box!.h, where).toBeLessThanOrEqual(screen.h + 1);
      }
    }
  });

  it('いくつも留めて入りきらなければ、下限どうし（今いる泡も）が同じ割合で縮み合う。どれも消えず、画面から出ない', () => {
    const { m, map, aw, a, list, bw } = deep();
    const size = big(m);
    let v = Viewpoint.at(bw).enter(m);
    for (const id of [list, map, a, aw]) v = v.hold(id, 0.6);     // 0.6 が 4 つは入らない
    const p = solve(m, v, size);
    const scales = [list, map, a, aw].map((id) => p.get(id)!.box!.scale);
    for (const k of scales) { expect(k).toBeLessThan(0.6); expect(k).toBeGreaterThan(0.1); }
    for (const id of [list, map, a, aw, bw]) {
      const box = p.get(id)!.box!;
      expect(box).not.toBeNull();
      expect(box.x).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.w).toBeLessThanOrEqual(screen.w + 1);
      expect(box.y + box.h).toBeLessThanOrEqual(screen.h + 1);
    }
  });
});
