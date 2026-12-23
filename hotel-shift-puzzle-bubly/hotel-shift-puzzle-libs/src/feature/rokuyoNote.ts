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
  japaneseHolidayCalendar,
  type CalendarNote,
  type CalendarNoteTone,
  type CalendarNoteSources,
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

const dateOf = (day: WorkingDay) => ({ year: day.year, month: day.month, day: day.day });

/**
 * その日の暦の注記を**全部**返す：六曜・祝日と、こよみバブリで設定した内容（カテゴリ列・メモ）。
 * こよみのカレンダーに出ているものは、勤務表の日付にも同じだけ出る。
 */
export function dayNotesOf(
  day: WorkingDay,
  koyomi?: Pick<CalendarNoteSources, "columnBook" | "memoBook">,
): DayNote[] {
  return calendarNotesOf(dateOf(day), {
    holidays: japaneseHolidayCalendar(day.year),
    columnBook: koyomi?.columnBook,
    memoBook: koyomi?.memoBook,
  }).map(toNote);
}

/** Excel の「六曜・特異日等」の行に書くもの：六曜とカテゴリ列だけ（狭い欄なので、祝日・メモは書かない） */
export function rokuyoRowNotesOf(day: WorkingDay, columnBook?: KoyomiColumnBook): DayNote[] {
  return calendarNotesOf(dateOf(day), { columnBook }).map(toNote);
}

/** その日が国民の祝日か（事実だけ。休日扱いにするかは使う側が決める） */
export function isNationalHoliday(day: WorkingDay): boolean {
  return japaneseHolidayCalendar(day.year).isHoliday(dateOf(day));
}

// --- 後方互換 ---

/** 六曜だけ。@deprecated dayNotesOf を使う */
export function rokuyoNoteOf(day: WorkingDay): DayNote | undefined {
  const notes = rokuyoRowNotesOf(day);
  return notes.length > 0 ? notes[0] : undefined;
}
