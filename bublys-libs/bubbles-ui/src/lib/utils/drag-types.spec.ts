import type { DragEvent } from 'react';
import { anyObjectDragType, hasDragPayload, parseDragPayload } from './drag-types.js';

const carrying = (data: Record<string, string>) =>
  ({ dataTransfer: { types: Object.keys(data), getData: (k: string) => data[k] ?? '' } }) as unknown as DragEvent;

/** 曼荼羅の海のように url を開くだけの受け皿は、登録を知らない型でも受け取れなければならない */
describe('登録していない型の荷物', () => {
  const e = carrying({ 'type/not-registered': 'things/1', label: 'もの' });

  it('登録済みの型だけを見る判定では弾かれる', () => {
    expect(hasDragPayload(e)).toBe(false);
  });

  it('荷物が名乗っている型を使えば、url が読める', () => {
    const type = anyObjectDragType(e);
    expect(type).toBe('type/not-registered');
    expect(parseDragPayload(e, { acceptTypes: [type as string] })).toMatchObject({ url: 'things/1', label: 'もの' });
  });

  it('物ではない荷物（文字の選択など）は拾わない', () => {
    expect(anyObjectDragType(carrying({ 'text/plain': 'こんにちは' }))).toBeUndefined();
  });
});
