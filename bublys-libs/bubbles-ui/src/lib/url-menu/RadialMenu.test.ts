import { describe, expect, it } from 'vitest';
import { urlMenuDirectionOf } from './RadialMenu.js';

describe('urlMenuDirectionOf（メニューの中心から見た向き）', () => {
  it('右へ動かせば東、下へ動かせば南（画面の座標。下が正）', () => {
    expect(urlMenuDirectionOf(40, 0)).toBe('e');
    expect(urlMenuDirectionOf(0, 40)).toBe('s');
    expect(urlMenuDirectionOf(-40, 0)).toBe('w');
    expect(urlMenuDirectionOf(0, -40)).toBe('n');
  });

  it('斜めは斜めの席。少しのぶれは、いちばん近い席に寄せる', () => {
    expect(urlMenuDirectionOf(30, -30)).toBe('ne');
    expect(urlMenuDirectionOf(-30, 30)).toBe('sw');
    expect(urlMenuDirectionOf(40, 10)).toBe('e');
    expect(urlMenuDirectionOf(40, -10)).toBe('e');
  });

  it('ほとんど動かしていなければ、向きは無い', () => {
    expect(urlMenuDirectionOf(3, 2)).toBeNull();
    expect(urlMenuDirectionOf(0, 0)).toBeNull();
  });
});
