'use client';

import { FC } from "react";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import styled from "styled-components";
import {
  MonthlyStaffSchedule,
  DailyReservationInfo,
} from "@bublys-org/hotel-shift-puzzle-model";
import { ScheduleReservationInfoView } from "../ui/ScheduleReservationInfoView.js";
import { useObject, useObjectRepo } from "../objects/repository.js";
import { useStore } from "./useStore.js";
import { SCHEDULE_TYPE, SCHEDULE_RESERVATION_INFO_TYPE } from "../objects/hotelObjects.js";

type ScheduleReservationInfoDetailProps = {
  scheduleId?: string;
};

/**
 * 稼働日ごとの予約状況（宿泊人数・部屋数）を入力するバブル。
 * 勤務表グリッドの予約行（日付ヘッダの上）をダブルクリックして開く。
 *
 * 予約状況は勤務表に紐づく姉妹集約 DailyReservationInfo（id=scheduleId）。まだ無ければ
 * 最初の入力時に空から作って保存する（ConstraintSet と同じ遅延生成パターン）。
 * 予約は外部の実データなので勤務表の世界線には載せない（アプリ全体スコープのみ）。
 */
export const ScheduleReservationInfoDetail: FC<ScheduleReservationInfoDetailProps> = ({
  scheduleId,
}) => {
  // 稼働日は勤務表（年月）から導出するので勤務表本体も読む
  const schedule = useObject<MonthlyStaffSchedule>(SCHEDULE_TYPE, scheduleId);
  // storeId は人に見せない。見せるのは店舗の名前（記録が無ければ ID のまま）
  const storeName = useStore(schedule?.storeId)?.name ?? "";
  const reservationInfo = useObject<DailyReservationInfo>(
    SCHEDULE_RESERVATION_INFO_TYPE,
    scheduleId
  );
  const repo = useObjectRepo<DailyReservationInfo>(SCHEDULE_RESERVATION_INFO_TYPE);

  // ここには undo を置かない。
  //
  // 以前は ⌘Z を useCasScope(APP_SCOPE_ID).moveBack に割り当てていたが、APP スコープは
  // 「アプリ全体の平坦な変更ログ」なので、直前にアプリのどこで起きた変更でも巻き戻る
  // （予約を戻したつもりでスタッフの改名が戻る）。さらに勤務表の世界線は APP の現在値を
  // 起点として生まれるので、APP を巻き戻した状態で勤務表を作ると「当時の名簿」が
  // 焼き付いてしまう。グローバル台帳は常に最新、を規則にする。
  //
  // 予約単位の undo が要るなら、予約を自分の世界線スコープの持ち主にするのが筋
  // （いまは「実際の予約」なので勤務表の世界線には載せない、という整理になっている）。

  if (!schedule) {
    return <div style={{ padding: 16, color: "#666" }}>勤務表を読み込み中…</div>;
  }

  const sid = schedule.id;
  const days = schedule.workingDays();

  // 現在値（未作成なら空）を起点に渡し、View 側が集約メソッドで作った新インスタンスを保存する。
  const info = reservationInfo ?? DailyReservationInfo.empty(sid);
  const handleSave = (next: DailyReservationInfo) => repo.save(next);

  return (
    <StyledContainer>
      <div className="e-header">
        <BubbleHeader
          title={
            <>
              予約状況{" "}
              <span style={{ fontWeight: "normal", fontSize: "0.8em", color: "#777" }}>
                {schedule.period.label} / {storeName}
              </span>
            </>
          }
        />
        <p className="e-note">
          稼働日ごとの中・夕・泊（人数・部屋数）・備考・婚礼を入力します。
        </p>
      </div>
      <ScheduleReservationInfoView days={days} info={info} onSave={handleSave} />
    </StyledContainer>
  );
};

const StyledContainer = styled.div`
  /* 余白は器（バブル）が持つ（曼荼羅UI 決まり35）。中身は余白を持たない */

  .e-header {
    margin-bottom: 8px;
    h3 {
      margin: 0;
    }
    .e-note {
      margin: 4px 0 0;
      font-size: 0.8em;
      color: #999;
    }
  }
`;
