/**
 * @vitest-environment jsdom
 */
import { findUrlTarget, isTextEntry, OPENING_URL_SELECTOR } from './urlTarget.js';

const html = (s: string) => {
  document.body.innerHTML = s;
  return (sel: string) => document.querySelector(sel) as Element;
};

describe('右クリックの対象は「URL を名乗る、いちばん内側の場所」', () => {
  it('入れ子なら内側（指した本人）', () => {
    const $ = html(`
      <div data-bubble-url="app/b"><span data-url="app/row"><span data-url="app/badge"><i id="t"></i></span></span></div>`);
    expect(findUrlTarget($('#t'))?.url).toBe('app/badge');
  });

  it('空の data-url（URL の無い ObjectView）は名乗っていない ── 外側へ', () => {
    const $ = html(`<span data-url="app/row"><span data-url=""><i id="t"></i></span></span>`);
    expect(findUrlTarget($('#t'))?.url).toBe('app/row');
  });

  it('どこにも入っていなければ、包んでいるバブル', () => {
    const $ = html(`<div data-bubble-url="app/b"><p id="t">本文</p></div>`);
    expect(findUrlTarget($('#t'))?.url).toBe('app/b');
  });

  it('バブルの外（海）では何も無い ── ブラウザの標準メニューのまま', () => {
    const $ = html(`<div><p id="t"></p></div>`);
    expect(findUrlTarget($('#t'))).toBeNull();
  });

  it('文字を打つ場所は標準メニューに譲る', () => {
    const $ = html(`<div data-url="a"><input id="i" /><div contenteditable="true"><b id="c"></b></div></div>`);
    expect(isTextEntry($('#i'))).toBe(true);
    expect(isTextEntry($('#c'))).toBe(true);
  });

  it('★ 名乗るだけの場所（セル）は、バブルがフォーカスを譲る相手ではない', () => {
    const $ = html(`<div data-url="a/cell" data-url-address-only=""><i id="t"></i></div><div data-url="a/obj"><i id="o"></i></div>`);
    expect($('#t').closest(OPENING_URL_SELECTOR)).toBeNull();
    expect($('#o').closest(OPENING_URL_SELECTOR)).not.toBeNull();
  });
});
