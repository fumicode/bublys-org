import { WorkingDay } from "@bublys-org/hospital-shiftonton-model";
import { Day } from "@bublys-org/toki-model";

/**
 * 今日（端末の現地時刻での日付）。時計を読むのは feature 層の仕事なので、ドメインには
 * この値を渡す（ドメインは時計を読まない）。
 */
export const todayWorkingDay = (now: Date = new Date()): WorkingDay =>
  WorkingDay.of(now.getFullYear(), now.getMonth() + 1, now.getDate());

/** 今日を toki の日で（おやすみ財布の残高は「その日に使えるぶん」なので、訊くときに日が要る） */
export const todayDay = (now: Date = new Date()): Day =>
  Day.of(now.getFullYear(), now.getMonth() + 1, now.getDate());
