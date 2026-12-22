/**
 * @vitest-environment jsdom
 */
import { findCommentAnchor } from './commentWriting.js';

const html = (s: string) => {
  document.body.innerHTML = s;
  return (sel: string) => document.querySelector(sel) as Element;
};

describe('付箋を貼れるのは、貼り場所を持つ所だけ', () => {
  it('名乗る要素の中の、同じ URL の貼り場所', () => {
    const $ = html(`<span id="t" data-url="a/1"><b></b><span data-comment-anchor="a/1" id="a"></span></span>`);
    expect(findCommentAnchor($('#t'), 'a/1')).toBe($('#a'));
  });

  it('名乗る箱と貼り場所が兄弟（新しい海のバブル）でも見つかる', () => {
    const $ = html(`<div class="bub"><span data-comment-anchor="b/1" id="a"></span><div id="t" data-bubble-url="b/1"></div></div>`);
    expect(findCommentAnchor($('#t'), 'b/1')).toBe($('#a'));
  });

  it('★ 右クリックした側に貼る（同じ URL が 2 か所にあっても）', () => {
    const $ = html(`
      <div><span id="t1" data-url="a/1"><span data-comment-anchor="a/1" id="a1"></span></span></div>
      <div><span id="t2" data-url="a/1"><span data-comment-anchor="a/1" id="a2"></span></span></div>`);
    expect(findCommentAnchor($('#t2'), 'a/1')).toBe($('#a2'));
  });

  it('貼り場所の無い所（ただ名乗っているだけの span）には貼れない', () => {
    const $ = html(`<div><span id="t" data-url="v/1"></span><span data-comment-anchor="other"></span></div>`);
    expect(findCommentAnchor($('#t'), 'v/1')).toBeNull();
  });
});
