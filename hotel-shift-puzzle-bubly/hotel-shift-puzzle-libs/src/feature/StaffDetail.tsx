'use client';

import { FC, useCallback, useMemo } from "react";
import {
  Staff,
  ConfirmedSchedule,
  EmojiTag,
  MonthlyStaffSchedule,
  StaffAffinity,
  StaffMonthlyShiftWish,
  type AffinityKind,
  type DayOffStyle,
  type SchedulePeriod,
} from "@bublys-org/hotel-shift-puzzle-model";
import { StaffDetailView } from "../ui/StaffDetailView.js";
import { useObject, useObjects, useObjectRepo } from "../objects/repository.js";
import {
  STAFF_TYPE,
  CONFIRMED_SCHEDULE_TYPE,
  SCHEDULE_TYPE,
  STAFF_SHIFT_WISH_TYPE,
} from "../objects/hotelObjects.js";
import { staffReviewSummaries } from "./staffReviews.js";
import { precedingConfirmedOf } from "./precedingMonth.js";
import { periodSummariesOf } from "./shiftWishMonths.js";

type StaffDetailProps = {
  staffId?: string;
  /**
   * どの勤務表から開いたか。渡されたときだけ、その勤務表の前月の振り返りを出す
   * （勤務表と関係なく開いたスタッフ詳細には出さない）。
   */
  scheduleId?: string;
  /** この人の希望入力表バブルの URL（ObjectView に渡す。app 層から注入） */
  shiftWishUrl?: (period: SchedulePeriod) => string;
};


export const StaffDetail: FC<StaffDetailProps> = ({ staffId, scheduleId, shiftWishUrl }) => {
  const staff = useObject<Staff>(STAFF_TYPE, staffId);
  const actions = useObjectRepo<Staff>(STAFF_TYPE);

  // 希望を集める月は「勤務表がある月」。この人のぶんだけ状況を並べる。
  const schedules = useObjects<MonthlyStaffSchedule>(SCHEDULE_TYPE);
  const wishes = useObjects<StaffMonthlyShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const shiftWishMonths = useMemo(
    () => periodSummariesOf(schedules, wishes, staffId ?? ""),
    [schedules, wishes, staffId]
  );

  // 開いた勤務表が引き継いだ前月の確定版の振り返りから、このスタッフに関係する分だけを取り出す
  // （★・譲歩/繁忙日・配慮メモ）。引き継いだ版と違う版（取り込んでいない新しい確定版）は
  // 今月の前提ではないので出さない。
  const allReports = useObjects<ConfirmedSchedule>(CONFIRMED_SCHEDULE_TYPE);
  const precedingReviews = useMemo(() => {
    const schedule = schedules.find((s) => s.id === scheduleId);
    const inherited = schedule?.precedingTail;
    if (!schedule || !inherited) return [];
    const confirmed = precedingConfirmedOf(allReports, schedule);
    return confirmed?.isVersion(inherited.source) ? [confirmed] : [];
  }, [scheduleId, schedules, allReports]);
  const reviewSummaries = useMemo(
    () => staffReviewSummaries(staffId ?? "", precedingReviews),
    [staffId, precedingReviews]
  );

  // タグ操作
  const handleAddTag = useCallback(
    (tag: EmojiTag) => { if (staff) actions.save(staff.addTag(tag)); },
    [staff, actions]
  );
  const handleRemoveTag = useCallback(
    (emoji: string) => { if (staff) actions.save(staff.removeTag(emoji)); },
    [staff, actions]
  );

  // 相性操作
  const handleAddAffinity = useCallback(
    (affinity: StaffAffinity) => { if (staff) actions.save(staff.addAffinity(affinity)); },
    [staff, actions]
  );
  const handleRemoveAffinity = useCallback(
    (targetStaffId: string, kind: AffinityKind) => {
      if (staff) actions.save(staff.removeAffinity(targetStaffId, kind));
    },
    [staff, actions]
  );

  // 相性の対象に選べるスタッフ（自分を除く）
  const allStaff = useObjects<Staff>(STAFF_TYPE);
  const availableStaff = useMemo(
    () =>
      allStaff
        .filter((s) => s.id !== staffId)
        .map((s) => ({ id: s.id, name: s.name })),
    [allStaff, staffId]
  );

  if (!staff) {
    return (
      <div style={{ padding: 16, color: "#666" }}>
        スタッフを選択してください
      </div>
    );
  }

  const handleChangeDepartment = (department: string) => {
    actions.save(staff.changeDepartment(department));
  };

  const handleChangeDayOffStyle = (style: DayOffStyle) => {
    const next = staff.changeDayOffStyle(style);
    if (next !== staff) actions.save(next);
  };

  return (
    <StaffDetailView
      staff={staff}
      onChangeDepartment={handleChangeDepartment}
      onChangeDayOffStyle={handleChangeDayOffStyle}
      onAddTag={handleAddTag}
      onRemoveTag={handleRemoveTag}
      onAddAffinity={handleAddAffinity}
      onRemoveAffinity={handleRemoveAffinity}
      availableStaff={availableStaff}
      shiftWishMonths={shiftWishMonths}
      shiftWishUrl={shiftWishUrl}
      reviewSummaries={reviewSummaries}
    />
  );
};

// コメントアウト
