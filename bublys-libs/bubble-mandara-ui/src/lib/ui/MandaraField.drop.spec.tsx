/**
 * @vitest-environment jsdom
 */
import { act, createEvent, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Mandara, Viewpoint } from '@bublys-org/bubble-mandara';
import { MandaraField } from './MandaraField.js';

/**
 * 運んできた物（HTML5 のドラッグ）を海が受ける条件の見張り。
 *
 * > 見えている枡に、そのまま落とせる。中身が受けた物は、海は受けない。
 *
 * 「落とせないことがある」は、描いている枡と、受ける範囲が別々に決まっていたのが元だった。
 */
const SEA = { w: 1200, h: 900 };
const resolve = (url: string) => ({ pattern: url.split('/')[0] });

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() { /* 測るのは最初の 1 度 */ } disconnect() { /* 何もしない */ } });
  // 動きは無し（1 コマで行き先に着く）
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  for (const [k, v] of Object.entries({ clientWidth: SEA.w, clientHeight: SEA.h })) vi.spyOn(HTMLElement.prototype, k as 'clientWidth', 'get').mockReturnValue(v);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.replaceChildren(); });

/** コマを回して、割り付けと縁の広がりを落ち着かせる */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 900)); });

const setup = async (mandara: Mandara, viewpoint: Viewpoint, content?: (id: string) => React.ReactNode) => {
  const onDropData = vi.fn();
  const { container } = render(
    <MandaraField mandara={mandara} viewpoint={viewpoint} mode="use" hud={false}
      renderBubble={(id) => content?.(id) ?? <p data-body={id}>中身</p>} titleOf={(id) => id}
      sizeOf={() => ({ w: 1100, h: 800, grow: true })}
      onViewpoint={vi.fn()} onMandara={vi.fn()} onMode={vi.fn()} onClose={vi.fn()}
      onDropData={onDropData} canDrop={(types) => types.some((t) => t.startsWith('type/'))} />,
  );
  await settle();
  const stage = container.querySelector('.bl-mn') as HTMLElement;
  const fire = (type: 'dragEnter' | 'dragOver' | 'drop' | 'dragLeave' | 'dragEnd', el: Element, x = 0, y = 0) => {
    // jsdom に DragEvent が無いので、座標は手で載せる。relatedTarget は Safari と同じく空
    const e = createEvent[type](el, { dataTransfer: { types: ['type/staff'], getData: () => 'staff/9' } });
    Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y }, relatedTarget: { value: null } });
    fireEvent(el, e);
    return e.defaultPrevented;
  };
  /** 広がっている九枡の、右の枡（6）が描かれている横の範囲。無ければ null */
  const drawnRight = () => {
    const d = container.querySelector('.bl-mn-masu.focus [data-c="6"] path')?.getAttribute('d');
    const [, from, to] = d?.match(/^M([-\d.]+) [-\d.]+H([-\d.]+)/) ?? [];     // 左の辺から始めて、右の辺まで横に引く
    return from ? { from: Number(from), to: Number(to) } : null;
  };
  const dropShown = () => (container.querySelector('.bl-mn-drop') as HTMLElement).style.display === 'block';
  const carrying = () => !!container.querySelector('.bl-mn-masu.carrying');
  return { stage, container, fire, drawnRight, dropShown, carrying, onDropData };
};

/** 勤務表に入って膜が開いている（海いっぱいの大きな中身） */
const table = () => {
  const m = Mandara.create('table/1', resolve);
  return { m, v: Viewpoint.at(m.rootId).into(m.rootId, true) };
};

describe('運んできた物を受ける', () => {
  it('見えている枡なら、端から端まで落とせる', async () => {
    const { m, v } = table();
    const f = await setup(m, v);
    f.fire('dragOver', f.stage, 600, 450);                     // 運び始めると、枡が開く
    await settle();
    const right = f.drawnRight();
    expect(right).not.toBeNull();
    if (!right) return;
    expect(right.to - right.from).toBeGreaterThan(20);
    for (const x of [right.from + 3, (right.from + right.to) / 2, right.to - 3]) {
      expect(f.fire('dragOver', f.stage, x, 450)).toBe(true);
    }
    f.fire('drop', f.stage, right.from + 3, 450);
    expect(f.onDropData).toHaveBeenCalledWith(expect.anything(), 6, m.rootId);
  });

  it('要素をまたいだ瞬間（dragenter）でも受ける。中身のある真ん中では受けない', async () => {
    const { m, v } = table();
    const f = await setup(m, v);
    expect(f.fire('dragEnter', f.stage, 600, 450)).toBe(false);
    await settle();
    const right = f.drawnRight() as { from: number; to: number };
    expect(f.fire('dragEnter', f.stage, right.from + 3, 450)).toBe(true);
  });

  it('浮いている泡に居ても、開いている枡（舞台の枡）に落とせる', async () => {
    const { m } = table();
    const opened = m.open('day/1', m.rootId, resolve, { center: 'day/1' });
    if (!opened) throw new Error('開けない');
    expect(opened.mandara.isFloating(opened.id)).toBe(true);
    const f = await setup(opened.mandara, Viewpoint.at(m.rootId).into(m.rootId, true).lookAt(opened.mandara, opened.id));
    f.fire('dragOver', f.stage, 600, 450);
    await settle();
    const right = f.drawnRight() as { from: number; to: number };
    expect(right).not.toBeNull();
    f.fire('drop', f.stage, right.from + 3, 450);
    expect(f.onDropData).toHaveBeenCalledWith(expect.anything(), 6, m.rootId);
  });

  it('中身が受けた物は海は受けず、中身がイベントを止めても枡は畳まれる', async () => {
    const { m, v } = table();
    const got = vi.fn();
    const f = await setup(m, v, () => (
      <div data-slot="" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); got(); }} />
    ));
    const slot = f.container.querySelector('[data-slot]') as HTMLElement;
    f.fire('dragOver', f.stage, 600, 450);
    await settle();
    const right = f.drawnRight() as { from: number; to: number };
    expect(f.carrying()).toBe(true);
    // 寄せ留めた泡の中身のように、枡の上に受け手が重なっていても、受け手が先
    f.fire('dragOver', slot, (right.from + right.to) / 2, 450);
    expect(f.dropShown()).toBe(false);
    f.fire('drop', slot, (right.from + right.to) / 2, 450);
    await settle();
    expect(got).toHaveBeenCalledTimes(1);
    expect(f.onDropData).not.toHaveBeenCalled();
    expect(f.carrying()).toBe(false);
  });

  it('中の要素をまたいでも枡は開いたまま。海から出たら畳まれる', async () => {
    const { m, v } = table();
    const f = await setup(m, v);
    const body = f.container.querySelector('[data-body]') as HTMLElement;
    f.fire('dragEnter', body, 600, 450);
    f.fire('dragEnter', f.stage, 610, 450);
    f.fire('dragLeave', body, 610, 450);
    await settle();
    expect(f.carrying()).toBe(true);
    f.fire('dragLeave', f.stage, 0, 450);
    await settle();
    expect(f.carrying()).toBe(false);
  });

  it('やめたら（dragend）枡は畳まれる', async () => {
    const { m, v } = table();
    const f = await setup(m, v);
    f.fire('dragOver', f.stage, 600, 450);
    await settle();
    expect(f.carrying()).toBe(true);
    f.fire('dragEnd', f.stage);
    await settle();
    expect(f.carrying()).toBe(false);
  });
});
