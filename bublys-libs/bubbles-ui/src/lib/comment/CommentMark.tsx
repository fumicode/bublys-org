import {
  ComponentPropsWithoutRef,
  FC,
  Ref,
  SyntheticEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import styled from 'styled-components';
import { useUrlComment } from './useUrlComment.js';
import { COMMENT_ANCHOR_ATTR, finishCommentWriting, useIsWritingAt } from './commentWriting.js';

/**
 * コメントの形。**左上だけ角張らせた**紙（Figma のコメントに倣った）。
 * 角張った角が「ここに貼ってある」を指す。たたんだ印も、開いた付箋も、同じ角から出る。
 */
export const COMMENT_SHAPE_RADIUS = '0 50% 50% 50%';
/** 付箋の紙の色 */
export const COMMENT_PAPER = '#fff1a0';

type CommentMarkProps = {
  /** 付いている先の URL。無ければ何も描かない（貼り場所にもならない） */
  url?: string;
  /**
   * 貼る位置を変えたいときのクラス（既定は、包んでいる箱の右上の角）。
   * 表のセルのように角が埋まっている所では、使う側が位置（と `--comment-pin-size`）を上書きする。
   */
  className?: string;
};

/**
 * URL に付けたコメント（付箋）。名乗る側（ObjectView・バブル・勤務表のセル）が箱の中に置く。
 *
 * > **付箋は「たたんでいる（印だけ）」か「開いている（貼ってある）」かのどちらか。**
 *
 * - たたんだ印を押すと開く。開いた付箋の右上の折り返しを押すとたたむ
 * - 開いた付箋はその場で書ける。離れたら確定、空にして離れたら剥がれる（消える）
 * - 余計なものは載せない（URL・日時・ボタンは出さない）。日時はホバーで読める
 *
 * これ自体が**貼り場所**（`data-comment-anchor`）でもある。右クリックの「コメント」は、
 * この印がある所にだけ出る。包んでいる箱は `position` を持っていること。
 *
 * ★ **bubble-mandara-ui が統合されたら、開いた姿はその「手前へのポップアップ」で作り直す。**
 *   それまで自前で浮かせる吹き出しは作らない。貼り場所・印・右クリックの口・`comments` スライスはそのまま使う。
 */
export const CommentMark: FC<CommentMarkProps> = ({ url, className }) => {
  // 貼り場所の要素。書き始めの合図はこの要素を名指しで来る
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
  const { comment, save, fold, unfold } = useUrlComment(url);
  const writing = useIsWritingAt(anchor);
  if (!url) return null;

  const showNote = writing || !!comment?.isOpen;
  return (
    <StyledAnchor
      ref={setAnchor}
      className={['e-comment-anchor', className].filter(Boolean).join(' ')}
      {...{ [COMMENT_ANCHOR_ATTR]: url }}
    >
      {showNote ? (
        <StickyNote
          body={comment?.body ?? ''}
          updatedAt={comment?.updatedAt}
          autoFocus={writing}
          onCommit={(body) => {
            save(body);
            // 書いた付箋は貼ったまま（たたんでいたものに書き足したときも開く）。空なら剥がれている
            unfold();
            if (anchor) finishCommentWriting(anchor);
          }}
          onFold={fold}
        />
      ) : comment ? (
        <button
          type="button"
          className="e-comment-pin"
          data-comment-mark=""
          title={comment.body}
          aria-label={`コメント（開く）: ${comment.body}`}
          draggable={false}
          {...isolate}
          onClick={(e) => {
            e.stopPropagation();
            unfold();
          }}
        />
      ) : null}
    </StyledAnchor>
  );
};

/** 付箋に触れたことを、外（セルの選択・ドラッグ・開く・表のキー操作・貼り付け）へ渡さない */
const stop = (e: SyntheticEvent) => e.stopPropagation();
const isolate = {
  onMouseDown: stop,
  onPointerDown: stop,
  onDoubleClick: stop,
  onKeyDown: stop,
  onCopy: stop,
  onCut: stop,
  onPaste: stop,
  onDragStart: (e: SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  },
};

const StickyNote: FC<{
  body: string;
  updatedAt?: string;
  autoFocus: boolean;
  onCommit: (body: string) => void;
  onFold: () => void;
}> = ({ body, updatedAt, autoFocus, onCommit, onFold }) => {
  const [draft, setDraft] = useState(body);
  const [focused, setFocused] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // 書いていない間は、よそ（同じ URL の別の場所）で書き直された本文に揃える
  useEffect(() => {
    if (!focused) setDraft(body);
  }, [body, focused]);

  useLayoutEffect(() => {
    if (!autoFocus) return;
    const el = textRef.current;
    // 海（泡を並べている箱）を送らせない。送られると、泡の並びごとずれたままになる
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);

  // 打つたびに高さを中身に合わせる（付箋は中身の分だけ伸びる）
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  return (
    <div
      className="e-sticky"
      data-comment-mark=""
      title={updatedAt ? `${formatTime(updatedAt)} に書いた` : undefined}
      draggable={false}
      {...isolate}
      onClick={(e) => {
        e.stopPropagation();
        textRef.current?.focus({ preventScroll: true });
      }}
    >
      <textarea
        ref={textRef}
        value={draft}
        rows={1}
        placeholder="書く…"
        aria-label="コメント"
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onCommit(draft);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          // IME で変換中の Enter / Esc は変換のもの
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
      {body !== '' && (
        <button
          type="button"
          className="e-fold"
          title="たたむ"
          aria-label="たたむ"
          // 押した瞬間に textarea の blur（確定）が先に走るので、たたむのはその後
          onClick={(e) => {
            e.stopPropagation();
            onFold();
          }}
        />
      )}
    </div>
  );
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * 貼り場所。大きさを持たない点で、印も付箋もこの点から右下へ出る。
 * 既定の点は、包んでいる箱の右上の角（少し内側）。
 */
const StyledAnchor = styled.span<ComponentPropsWithoutRef<'span'> & { ref?: Ref<HTMLSpanElement> }>`
  --comment-pin-size: 14px;
  position: absolute;
  left: calc(100% - 5px);
  top: -5px;
  width: 0;
  height: 0;
  z-index: 3;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }

  /* たたんだ印。小さく折った付箋 */
  .e-comment-pin {
    position: absolute;
    left: 0;
    top: 0;
    width: var(--comment-pin-size);
    height: var(--comment-pin-size);
    padding: 0;
    border: 1px solid rgba(150, 112, 0, 0.55);
    border-radius: ${COMMENT_SHAPE_RADIUS};
    background: linear-gradient(160deg, #fff6c2, #ffd64a);
    box-shadow: 0 1px 2px rgba(70, 50, 0, 0.3);
    cursor: pointer;
    transform-origin: top left;
    transition: transform 0.12s ease;

    &:hover,
    &:focus-visible {
      transform: scale(1.3);
      outline: none;
    }
  }

  /* 開いた付箋 */
  .e-sticky {
    position: absolute;
    left: 0;
    top: 0;
    box-sizing: border-box;
    width: 164px;
    padding: 9px 12px 11px;
    background: linear-gradient(180deg, #fff6b8 0%, ${COMMENT_PAPER} 40%, #ffeb85 100%);
    border-radius: 0 3px 3px 3px;
    box-shadow:
      0 1px 1px rgba(70, 50, 0, 0.12),
      0 10px 18px -10px rgba(70, 50, 0, 0.45);
    /* 手で貼ったくらいの、わずかな傾き */
    transform: rotate(-0.6deg);
    transform-origin: top left;
    cursor: text;
    animation: sticky-unfold 160ms cubic-bezier(0.2, 0.8, 0.3, 1);

    @keyframes sticky-unfold {
      from {
        opacity: 0;
        transform: rotate(-0.6deg) scale(0.15);
      }
      to {
        opacity: 1;
        transform: rotate(-0.6deg) scale(1);
      }
    }

    textarea {
      display: block;
      width: 100%;
      min-height: 1.5em;
      margin: 0;
      padding: 0;
      border: none;
      outline: none;
      resize: none;
      overflow: hidden;
      background: transparent;
      /* 付け先の字（表の太字など）を引き継がない。付箋は付箋の字で書く */
      font-family: inherit;
      font-size: 12px;
      font-weight: 400;
      font-style: normal;
      letter-spacing: normal;
      text-align: left;
      line-height: 1.5;
      color: #3b3315;
      cursor: text;

      &::placeholder {
        color: rgba(59, 51, 21, 0.38);
      }
    }

    /* 右上の折り返し。触れたときだけ見える（押すとたたむ） */
    .e-fold {
      position: absolute;
      top: 0;
      right: 0;
      width: 14px;
      height: 14px;
      padding: 0;
      border: none;
      border-radius: 0 3px 0 3px;
      background: linear-gradient(225deg, rgba(255, 255, 255, 0.9) 0 45%, #e9cf55 50%, #f6e27a 100%);
      box-shadow: -1px 1px 2px rgba(70, 50, 0, 0.2);
      cursor: pointer;
      opacity: 0;
      transition: opacity 0.12s ease, width 0.12s ease, height 0.12s ease;
    }
    &:hover .e-fold,
    &:focus-within .e-fold {
      opacity: 1;
    }
    .e-fold:hover {
      width: 18px;
      height: 18px;
    }
  }

  @media print {
    .e-comment-pin,
    .e-sticky {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      animation: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .e-sticky {
      animation: none;
    }
  }
`;
