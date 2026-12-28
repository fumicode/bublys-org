/**
 * URL に付けるコメント（OS の機能）。見た目は付箋。
 *
 * > **コメントは「場所」ではなく「URL」に付く。**
 *
 * 同じ URL が画面の 2 か所に出ていれば、両方に同じコメントが見える。
 * バブリは何も書かない ── URL を名乗っていれば（`data-url`）、OS が右クリックで付けられるようにし、
 * 付いていればそこに貼られる。
 *
 * > **付箋は「たたんでいる（印だけ）」か「開いている（貼ってある）」かのどちらか。**
 *
 * 開いているかどうかもコメントが持つ（保存される）。本物の付箋と同じで、貼った人が
 * たたむまでは開いたまま。開け閉めは書いたことにならないので、時刻は進めない。
 *
 * 本文はいまはプレーンテキスト（改行はそのまま）。Markdown として描くのは次の段。
 */

export type UrlCommentState = {
  /** 付いている先の URL（`data-url` の値そのもの） */
  url: string;
  /** 本文（プレーンテキスト） */
  body: string;
  /** 最後に書いた時刻（ISO 8601）。時計は呼ぶ側（feature 層）が読んで渡す */
  updatedAt: string;
  /** 開いている（付箋として貼ってある）。false なら印だけ */
  open: boolean;
};

/**
 * 保存形。子を持たないので state とほぼ同じ形。
 * `open` は開け閉めを入れる前のコメントには無い ── 無ければたたんでいる（前の見え方のまま）。
 */
export type UrlCommentPlain = Omit<UrlCommentState, 'open'> & { open?: boolean };

export class UrlComment {
  constructor(readonly state: UrlCommentState) {}

  /** 書き始めた付箋は開いている（書いている最中なので） */
  static create(url: string, body: string, now: string): UrlComment {
    return new UrlComment({ url, body, updatedAt: now, open: true });
  }

  get url(): string {
    return this.state.url;
  }

  get body(): string {
    return this.state.body;
  }

  get updatedAt(): string {
    return this.state.updatedAt;
  }

  get isOpen(): boolean {
    return this.state.open;
  }

  /** 書き直す。同じ本文なら自分を返す（時刻だけ進めて「変わった」ことにしない） */
  edit(body: string, now: string): UrlComment {
    if (body === this.state.body) return this;
    return new UrlComment({ ...this.state, body, updatedAt: now });
  }

  /** 開く（貼る）。書いたことにはならないので時刻はそのまま */
  unfold(): UrlComment {
    return this.state.open ? this : new UrlComment({ ...this.state, open: true });
  }

  /** たたむ（印だけにする） */
  fold(): UrlComment {
    return this.state.open ? new UrlComment({ ...this.state, open: false }) : this;
  }

  /**
   * 中身が無い。**空のコメントは持たない**（書きかけて消した＝付けなかった）ので、
   * 保存する側はこれを見て消す。
   */
  get isBlank(): boolean {
    return this.state.body.trim() === '';
  }

  toPlain(): UrlCommentPlain {
    return { ...this.state };
  }

  static fromPlain(plain: UrlCommentPlain): UrlComment {
    return new UrlComment({ ...plain, open: plain.open ?? false });
  }

  /** 保存形として読めるか（ファイルから読むときの検査） */
  static isPlain(value: unknown): value is UrlCommentPlain {
    if (typeof value !== 'object' || value === null) return false;
    const v = value as Record<string, unknown>;
    return (
      typeof v['url'] === 'string' &&
      typeof v['body'] === 'string' &&
      typeof v['updatedAt'] === 'string' &&
      (v['open'] === undefined || typeof v['open'] === 'boolean')
    );
  }
}
