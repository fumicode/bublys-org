import { FC } from 'react';

/** コメントの絵。左上だけ角張った吹き出し（アイコン・入力欄と同じ形） */
export const CommentIcon: FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M4 4h9a7 7 0 0 1 7 7v0a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7V4z"
      fill="currentColor"
      opacity="0.14"
    />
    <path
      d="M4 4h9a7 7 0 0 1 7 7v0a7 7 0 0 1-7 7h-2a7 7 0 0 1-7-7V4z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M8.5 9.5h7M8.5 13h4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);
