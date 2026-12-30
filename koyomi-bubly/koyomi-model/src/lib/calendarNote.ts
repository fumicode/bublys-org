/**
 * カレンダー注記 — こよみバブリが外へ渡す「この日に何がある」の口。
 *
 * 六曜（計算で出る）も、祝日も、カテゴリ列・メモ（ユーザー入力）も同じ形で出す。
 * 使う側（シフトントンなど）はこの型だけ知っていればよく、
 * 六曜の計算やカテゴリ列の中身を知る必要はない。
 */
import type { CalendarDate } from "./kyureki.js";
import { rokuyoOf, type RokuyoId } from "./rokuyo.js";
import type { KoyomiColumnBook } from "./koyomiColumn.js";
import type { DayMemoBook } from "./dayMemo.js";
import type { HolidayCalendar } from "./holiday.js";

/** 注記の色の意味 */
export type CalendarNoteTone = "lucky" | "friend" | "unlucky";

/** こよみが返す日の注記1件 */
export type CalendarNote = {
  /** カテゴリ名（"六曜" など） */
  readonly category: string;
  /** 表示する短いテキスト（"大安" など） */
  readonly label: string;
  /** 色の意味。無ければ地の文字色 */
  readonly tone?: CalendarNoteTone;
  /** ホバーで出す説明 */
  readonly title?: string;
};

/** 注記の出どころ。渡したものだけ出る（六曜は計算で出るので、いつも出る） */
export type CalendarNoteSources = {
  readonly holidays?: HolidayCalendar;
  readonly columnBook?: KoyomiColumnBook;
  readonly memoBook?: DayMemoBook;
};

/** 色を付ける六曜 */
const ROKUYO_TONE: Partial<Record<RokuyoId, CalendarNoteTone>> = {
  taian: "lucky",
  tomobiki: "friend",
  butsumetsu: "unlucky",
};

/**
 * その日のカレンダー注記をすべて返す。
 *
 * 並びは、六曜 → 祝日 → カテゴリ列 → メモ（こよみのカレンダーと同じ）。
 * 旧暦の範囲外なら六曜は出ない。
 */
export function calendarNotesOf(
  date: CalendarDate,
  { holidays, columnBook, memoBook }: CalendarNoteSources = {},
): CalendarNote[] {
  const notes: CalendarNote[] = [];

  // 六曜（計算で出る組み込みカテゴリ）
  const rokuyo = rokuyoOf(date);
  if (rokuyo) {
    notes.push({
      category: "六曜",
      label: rokuyo.label,
      tone: ROKUYO_TONE[rokuyo.id],
      title: `六曜：${rokuyo.label}`,
    });
  }

  const holiday = holidays?.holidayOf(date);
  if (holiday) {
    notes.push({ category: "祝日", label: holiday.name, title: `祝日：${holiday.name}` });
  }

  // カテゴリ列（ユーザー入力）
  if (columnBook) {
    for (const { name, text } of columnBook.textsOf(date)) {
      notes.push({
        category: name,
        label: text,
        title: `${name}：${text}`,
      });
    }
  }

  // メモ（ユーザー入力。1日に何件でも）
  for (const memo of memoBook?.memosOf(date) ?? []) {
    notes.push({ category: "メモ", label: memo.text, title: `メモ：${memo.text}` });
  }

  return notes;
}
