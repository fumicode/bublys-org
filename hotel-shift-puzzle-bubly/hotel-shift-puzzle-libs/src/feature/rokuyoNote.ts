/**
 * 勤務表の日付に添える暦の注記。
 *
 * ★ **暦バブリのモデル（koyomi-model）を import するのは、シフトントンの中でここだけ。**
 *   こよみバブリの「口」（calendarNotesOf）を叩いて CalendarNote → DayNote に変換する。
 *   勤務表の表示（ScheduleGridView / ScheduleDayView）は暦を知らず、日付の注記（DayNote）を
 *   受け取るだけにしてある。
 */
import {
  calendarNotesOf,
  type CalendarNote,
  type CalendarNoteTone,
  type KoyomiColumnBook,
} from "@bublys-org/koyomi-model";
import type { WorkingDay } from "@bublys-org/hotel-shift-puzzle-model";
import type { DayNote, DayNoteTone } from "../ui/schedule-grid/cellSymbols.js";

/** CalendarNoteTone → DayNoteTone の変換（いまは同じ語彙） */
const TONE_MAP: Record<CalendarNoteTone, DayNoteTone> = {
  lucky: "lucky",
  friend: "friend",
  unlucky: "unlucky",
};

function toNote(cn: CalendarNote): DayNote {
  return {
    label: cn.label,
    tone: cn.tone ? TONE_MAP[cn.tone] : undefined,
    title: cn.title,
  };
}

/**
 * その日の暦の注記を返す。
 *
 * こよみバブリの calendarNotesOf を叩き、六曜（計算）とカテゴリ列（ユーザー入力）を
 * まとめて DayNote[] にして返す。columnBook が無ければ六曜だけ。
 */
export function dayNotesOf(day: WorkingDay, columnBook?: KoyomiColumnBook): DayNote[] {
  const date = { year: day.year, month: day.month, day: day.day };
  return calendarNotesOf(date, columnBook ? { columnBook } : undefined).map(toNote);
}

// --- 後方互換 ---

/** @deprecated dayNotesOf を使う */
export function rokuyoNoteOf(day: WorkingDay): DayNote | undefined {
  const notes = dayNotesOf(day);
  return notes.length > 0 ? notes[0] : undefined;
}
