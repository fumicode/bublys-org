import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { RootState } from "../store.js";
import type { UrlCommentPlain } from "../comment/UrlComment.domain.js";

/**
 * URL に付けたコメントの置き場（OS の機能。ポケットと同じ並び）。
 *
 * ★ **リポジトリに徹する。** 書き直す・空なら消す、の判断は集約（`UrlComment`）と
 *   feature 層（`useUrlComment`）が持つ。ここは URL をキーに丸ごと置く・消すだけ。
 * ★ localStorage へは redux-persist が書く（blacklist に入れない）。
 */
type CommentsState = {
  byUrl: Record<string, UrlCommentPlain>;
};

const initialState: CommentsState = {
  byUrl: {},
};

export const commentsSlice = createSlice({
  name: "comments",
  initialState,
  reducers: {
    /** 1 件を URL で丸ごと置く（無ければ足す） */
    saveComment: (state, action: PayloadAction<UrlCommentPlain>) => {
      state.byUrl[action.payload.url] = action.payload;
    },
    removeComment: (state, action: PayloadAction<string>) => {
      delete state.byUrl[action.payload];
    },
    /**
     * `urls` に当てはまる URL のコメントを、渡したものに全部置き換える。
     * 書類（ファイル）を開く・白紙にするときに使う ── 書類に属さないコメントは触らない。
     * 当てはまるかどうかは関数で渡せない（action は plain）ので、URL の頭で言う。
     */
    replaceCommentsUnder: (
      state,
      action: PayloadAction<{ prefixes: string[]; comments: UrlCommentPlain[] }>
    ) => {
      const { prefixes, comments } = action.payload;
      for (const url of Object.keys(state.byUrl)) {
        if (prefixes.some((p) => url.startsWith(p))) delete state.byUrl[url];
      }
      for (const c of comments) state.byUrl[c.url] = c;
    },
  },
});

export const { saveComment, removeComment, replaceCommentsUnder } = commentsSlice.actions;

export const selectCommentPlainOf = (url: string) => (state: RootState) =>
  state.comments?.byUrl[url];
export const selectAllCommentPlains = (state: RootState) => state.comments?.byUrl ?? {};
