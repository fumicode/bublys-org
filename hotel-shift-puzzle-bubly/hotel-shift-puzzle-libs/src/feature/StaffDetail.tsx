'use client';

import { FC, useCallback, useMemo } from "react";
import {
  Staff,
  ConfirmedSchedule,
  ConstraintSet,
  AffinityRulesConfig,
  AffinityRule,
  EmojiTag,
  SchedulingTable,
  StaffPeriodShiftWish,
  type SchedulePeriod,
  LeaveWallet,
} from "@bublys-org/hotel-shift-puzzle-model";
import { StaffDetailView } from "../ui/StaffDetailView.js";
import { useObject, useObjectAtHome, useObjects, useObjectRepo } from "../objects/repository.js";
import {
  STAFF_TYPE,
  CONFIRMED_SCHEDULE_TYPE,
  SCHEDULE_TYPE,
  STAFF_SHIFT_WISH_TYPE,
  CONSTRAINT_SET_TYPE,
  LEAVE_WALLET_TYPE,
} from "../objects/hotelObjects.js";
import { todayDay } from "./today.js";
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
  /** この人のおやすみ財布バブルの URL（app 層から注入）。渡すと残高の欄が出る */
  leaveWalletUrl?: string;
};


export const StaffDetail: FC<StaffDetailProps> = ({ staffId, scheduleId, shiftWishUrl, leaveWalletUrl }) => {
  const staff = useObject<Staff>(STAFF_TYPE, staffId);
  const actions = useObjectRepo<Staff>(STAFF_TYPE);

  // 希望を集める月は「勤務表がある月」。この人のぶんだけ状況を並べる。
  const schedules = useObjects<SchedulingTable>(SCHEDULE_TYPE);
  const wishes = useObjects<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);
  const shiftWishMonths = useMemo(
    () => periodSummariesOf(schedules, wishes, staffId ?? ""),
    [schedules, wishes, staffId]
  );

  // この人に関わる斥力ルール（全制約セットから集める）
  const allStaff = useObjects<Staff>(STAFF_TYPE);
  const constraintSets = useObjects<ConstraintSet>(CONSTRAINT_SET_TYPE);
  const affinityRules = useMemo(() => {
    if (!staffId) return [];
    const seen = new Set<string>();
    const result: AffinityRule[] = [];
    for (const cs of constraintSets) {
      const config = cs.getConfig<AffinityRulesConfig>(AffinityRulesConfig.KEY);
      if (!config) continue;
      for (const r of config.rules) {
        if (r.involves(staffId) && !seen.has(r.key)) {
          seen.add(r.key);
          result.push(r);
        }
      }
    }
    return result;
  }, [constraintSets, staffId]);

  const staffOf = useMemo(() => {
    const m = new Map(allStaff.map((s) => [s.id, s]));
    return (id: string) => m.get(id);
  }, [allStaff]);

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

  // おやすみ財布。まだ保存されていない人は空の財布として見せるだけ（ここでは保存しない）
  const storedWallet = useObjectAtHome<LeaveWallet>(
    LEAVE_WALLET_TYPE,
    staffId === undefined ? undefined : LeaveWallet.idFor(staffId)
  );
  const leaveWallet = useMemo(
    () => storedWallet ?? (staffId === undefined ? undefined : LeaveWallet.open({ staffId })),
    [storedWallet, staffId]
  );
  const today = useMemo(() => todayDay(), []);

  // タグ操作
  const handleAddTag = useCallback(
    (tag: EmojiTag) => { if (staff) actions.save(staff.addTag(tag)); },
    [staff, actions]
  );
  const handleRemoveTag = useCallback(
    (emoji: string) => { if (staff) actions.save(staff.removeTag(emoji)); },
    [staff, actions]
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

  return (
    <StaffDetailView
      staff={staff}
      onChangeDepartment={handleChangeDepartment}
      onAddTag={handleAddTag}
      onRemoveTag={handleRemoveTag}
      affinityRules={affinityRules}
      staffOf={staffOf}
      shiftWishMonths={shiftWishMonths}
      shiftWishUrl={shiftWishUrl}
      reviewSummaries={reviewSummaries}
      leaveWallet={leaveWallet}
      leaveWalletUrl={leaveWalletUrl}
      today={today}
    />
  );
};

// コメントアウト
