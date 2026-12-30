import { UrlComment } from './UrlComment.domain.js';
import {
  commentsSlice,
  saveComment,
  removeComment,
  replaceCommentsUnder,
} from '../slices/comment-slice.js';

describe('UrlComment', () => {
  it('書き直すと本文と時刻が変わる。同じ本文なら自分のまま', () => {
    const c = UrlComment.create('a/1', 'こんにちは', 't1');
    const edited = c.edit('さようなら', 't2');
    expect(edited.body).toBe('さようなら');
    expect(edited.updatedAt).toBe('t2');
    expect(c.edit('こんにちは', 't3')).toBe(c);
  });

  it('書き始めた付箋は開いている。開け閉めしても時刻は進まない', () => {
    const c = UrlComment.create('a/1', 'x', 't1');
    expect(c.isOpen).toBe(true);
    const folded = c.fold();
    expect(folded.isOpen).toBe(false);
    expect(folded.updatedAt).toBe('t1');
    expect(folded.unfold().isOpen).toBe(true);
    expect(folded.fold()).toBe(folded);
  });

  it('開け閉めを入れる前の保存形（open が無い）は、たたんでいるとして読む', () => {
    expect(UrlComment.fromPlain({ url: 'a', body: 'x', updatedAt: 't' }).isOpen).toBe(false);
    expect(UrlComment.isPlain({ url: 'a', body: 'x', updatedAt: 't' })).toBe(true);
    expect(UrlComment.isPlain({ url: 'a', body: 'x', updatedAt: 't', open: 'yes' })).toBe(false);
  });

  it('空白だけの本文は「空」', () => {
    expect(UrlComment.create('a/1', '  \n ', 't').isBlank).toBe(true);
    expect(UrlComment.create('a/1', 'x', 't').isBlank).toBe(false);
  });

  it('保存形を往復できる', () => {
    const c = UrlComment.create('a/1', '本文', 't');
    expect(UrlComment.fromPlain(c.toPlain()).state).toEqual(c.state);
    expect(UrlComment.isPlain(c.toPlain())).toBe(true);
    expect(UrlComment.isPlain({ url: 'a' })).toBe(false);
  });
});

describe('commentsSlice', () => {
  const reduce = commentsSlice.reducer;
  const plain = (url: string, body = 'x') => UrlComment.create(url, body, 't').toPlain();

  it('URL で置く・消す', () => {
    let s = reduce(undefined, saveComment(plain('a/1')));
    s = reduce(s, saveComment(plain('a/1', 'y')));
    expect(s.byUrl['a/1'].body).toBe('y');
    s = reduce(s, removeComment('a/1'));
    expect(s.byUrl['a/1']).toBeUndefined();
  });

  it('★ 書類の置き換えは、その頭の URL だけを入れ替える（ほかのバブリのコメントは残る）', () => {
    let s = reduce(undefined, saveComment(plain('hotel/1')));
    s = reduce(s, saveComment(plain('memo/1')));
    s = reduce(s, replaceCommentsUnder({ prefixes: ['hotel/'], comments: [plain('hotel/2')] }));
    expect(Object.keys(s.byUrl).sort()).toEqual(['hotel/2', 'memo/1']);
  });
});
