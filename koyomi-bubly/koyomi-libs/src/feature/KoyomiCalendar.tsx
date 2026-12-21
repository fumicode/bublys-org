'use client';

/**
 * 暦のカレンダー（月ごと）。
 *
 * 祝日一覧とメモ帳を持ち、カレンダーに表示する。
 * いまは useState で管理（世界線やReduxには載せない）。
 * 永続化は次のステップ。
 */
import { FC, useCallback, useMemo, useState } from "react";
import {
  rokuyoOf,
  HolidayCalendar as HolidayCalendarModel,
  DayMemoBook,
  japaneseHolidayCalendar,
  isIchiryuManbai,
  isTensha,
} from "@bublys-org/koyomi-model";
import { RokuyoCalendarView, type DayInfo } from "../ui/RokuyoCalendarView.js";
import { DayDetailView } from "../ui/DayDetailView.js";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

type Props = {
  year?: number;
  month?: number;
  /** 外から祝日一覧を渡す（省略時は空） */
  holidays?: HolidayCalendarModel;
  /** 外からメモ帳を渡す（省略時は空） */
  memoBook?: DayMemoBook;
  /** メモ帳が変わったとき */
  onMemoBookChange?: (book: DayMemoBook) => void;
};

export const KoyomiCalendar: FC<Props> = ({
  year,
  month,
  holidays: externalHolidays,
  memoBook: externalMemoBook,
  onMemoBookChange,
}) => {
  const today = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }, []);

  const [shown, setShown] = useState({
    year: year ?? today.year,
    month: month ?? today.month,
  });

  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const [internalMemoBook, setInternalMemoBook] = useState(() => DayMemoBook.empty());
  const memoBook = externalMemoBook ?? internalMemoBook;
  const updateMemoBook = useCallback(
    (book: DayMemoBook) => {
      if (onMemoBookChange) {
        onMemoBookChange(book);
      } else {
        setInternalMemoBook(book);
      }
    },
    [onMemoBookChange],
  );

  const holidays =
    externalHolidays ?? japaneseHolidayCalendar(shown.year);

  const shift = (n: number) =>
    setShown(({ year: y, month: m }) => {
      const d = new Date(y, m - 1 + n, 1);
      return { year: d.getFullYear(), month: d.getMonth() + 1 };
    });

  const daysInMonth = new Date(shown.year, shown.month, 0).getDate();
  const dayInfoMap = useMemo(() => {
    const map = new Map<number, DayInfo>();
    for (let d = 1; d <= daysInMonth; d++) {
      const date = { year: shown.year, month: shown.month, day: d };
      const holiday = holidays.holidayOf(date);
      const memos = memoBook.memosOf(date);
      const ichiryu = isIchiryuManbai(date);
      const ten = isTensha(date);
      if (holiday || memos.length > 0 || ichiryu || ten) {
        map.set(d, {
          holiday,
          memos,
          ichiryuManbai: ichiryu || undefined,
          tensha: ten || undefined,
        });
      }
    }
    return map;
  }, [shown.year, shown.month, daysInMonth, holidays, memoBook]);

  const selectedDate = selectedDay
    ? { year: shown.year, month: shown.month, day: selectedDay }
    : null;
  const selectedWd = selectedDay
    ? new Date(shown.year, shown.month - 1, selectedDay).getDay()
    : 0;

  return (
    <div>
      <RokuyoCalendarView
        year={shown.year}
        month={shown.month}
        today={today}
        dayInfoMap={dayInfoMap}
        onDayClick={(day) => setSelectedDay(day === selectedDay ? null : day)}
        onPrev={() => {
          shift(-1);
          setSelectedDay(null);
        }}
        onNext={() => {
          shift(1);
          setSelectedDay(null);
        }}
      />
      {selectedDate && (
        <DayDetailView
          year={selectedDate.year}
          month={selectedDate.month}
          day={selectedDate.day}
          weekday={WEEKDAYS[selectedWd]}
          rokuyo={rokuyoOf(selectedDate) ?? undefined}
          holiday={holidays.holidayOf(selectedDate)}
          ichiryuManbai={isIchiryuManbai(selectedDate)}
          tensha={isTensha(selectedDate)}
          memos={memoBook.memosOf(selectedDate)}
          onAddMemo={(text) =>
            updateMemoBook(memoBook.addMemo(selectedDate, { text }))
          }
          onRemoveMemo={(index) =>
            updateMemoBook(memoBook.removeMemo(selectedDate, index))
          }
          onUpdateMemo={(index, text) =>
            updateMemoBook(memoBook.updateMemo(selectedDate, index, { text }))
          }
          onClose={() => setSelectedDay(null)}
        />
      )}
    </div>
  );
};
