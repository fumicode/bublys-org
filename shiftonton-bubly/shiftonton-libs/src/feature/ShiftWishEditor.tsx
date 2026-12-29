'use client';

import { useWorkShiftSet } from "../objects/attendanceDictionary.js";
import { FC } from "react";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import styled from "styled-components";
import { Button } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import {
  Staff,
  StaffPeriodShiftWish,
  type WorkingDay,
  type SchedulePeriod,
  ShiftVocabulary,
} from "@bublys-org/shiftonton-model";
import { ShiftWishGridView } from "../ui/ShiftWishGridView.js";
import { buildWishOptions, toggleWishInput } from "../ui/shiftWishOptions.js";
import { useObject, useObjectRepo } from "../objects/repository.js";
import {
  STAFF_TYPE,
  globalAttendanceKindSetId,
  STAFF_SHIFT_WISH_TYPE,
} from "../objects/shiftontonObjects.js";
import { useCurrentOrganization } from "./OrganizationContext.js";

type Props = {
  staffId: string;
  /** 希望を出す期 */
  period: SchedulePeriod;
  /** @deprecated Organization から取得する。互換のため残す */
  formatId?: string;
};

/**
 * スタッフの期ごとのシフト希望エディタ。(staffId, period) の希望をリポジトリで読み書きする。
 * 希望は店舗・勤務表に依存しないアプリ全体の集約（無ければ空から作って保存）。
 *
 * 入力するのはシフト作成者。本人から聞き取った希望をここに写し、聞き終わったら「回収済み」に
 * する（＝その内容で確定。取り消すまで書き換えられない）。対象の人・期は URL で決まるので、
 * この画面の中で対象が入れ替わることはない。
 */
export const ShiftWishEditor: FC<Props> = ({ staffId, period, formatId: formatIdProp }) => {
  const org = useCurrentOrganization();
  const formatId = formatIdProp ?? org?.formatId ?? "hotel";
  const staff = useObject<Staff>(STAFF_TYPE, staffId);
  // 希望は勤務表に紐づかない（スタッフ×期）ので、グローバルの勤務帯セットから選択肢を作る
  const workShiftSet = useWorkShiftSet(globalAttendanceKindSetId(formatId));
  const workShifts = workShiftSet?.workKinds() ?? [];
  const wishId = StaffPeriodShiftWish.idOf(staffId, period);
  const stored = useObject<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE, wishId);
  const repo = useObjectRepo<StaffPeriodShiftWish>(STAFF_SHIFT_WISH_TYPE);

  // 無ければ空の希望をその場で用意（保存は最初の編集時）
  // 名前で書かれた古い希望は id で指す形にそろえてから扱う（そろえた形で保存される）
  const wish = (stored ?? StaffPeriodShiftWish.create({ staffId, period })).canonicalizedWith(
    ShiftVocabulary.of(workShifts)
  );
  const options = buildWishOptions(workShifts);

  const handleToggle = (day: WorkingDay, optionKey: string) => {
    repo.save(toggleWishInput(wish, day, optionKey, options.map((o) => o.key)));
  };

  // 回収は「いつ回収したか」を残す。現在時刻はドメインではなくこの層が渡す。
  const handleSubmit = () => repo.save(wish.submit(new Date().toISOString()));
  const handleWithdraw = () => repo.save(wish.withdraw());

  return (
    <StyledContainer>
      <div className="e-header">
        <BubbleHeader
          title={
            <>
              シフト希望{" "}
              <span style={{ fontWeight: "normal", fontSize: "0.8em", color: "#777" }}>
                {staff?.name ?? staffId} / {period.label}
              </span>
            </>
          }
        />
        {wish.isSubmitted ? (
          <p className="e-note">
            回収済みです。直すには「回収を取り消して編集」を押してください。
          </p>
        ) : (
          <p className="e-note">
            本人から聞き取った希望を入力します。<b>休</b>＝その日は休みたい／<b>×</b>＝この勤務帯には入れない／<b>○</b>
            ＝この勤務帯に入りたい。休み列は押すたびに 空欄→休→空欄、勤務帯列は 空欄→×→○→空欄
            と変わります。 1日に出せるのは休みか勤務帯の希望かどちらか一方で、休みの日の勤務帯は
            斜線になります（斜線を押すと休みが外れます）。 すべての勤務帯に × を付けると、自動で
            休み希望になります。
          </p>
        )}
      </div>

      <ShiftWishGridView
        wish={wish}
        options={options}
        onToggle={handleToggle}
        readOnly={wish.isSubmitted}
      />

      <div className="e-actions">
        {wish.isSubmitted ? (
          <>
            <span className="e-collected">
              <CheckCircleIcon fontSize="small" />
              回収済み
            </span>
            <Button size="small" onClick={handleWithdraw}>
              回収を取り消して編集
            </Button>
          </>
        ) : (
          <>
            <span className="e-uncollected">まだ回収していません</span>
            <Button size="small" variant="contained" onClick={handleSubmit}>
              回収済みにする
            </Button>
          </>
        )}
      </div>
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
      font-size: 0.78em;
      color: #888;
    }
  }

  .e-actions {
    margin-top: 8px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8em;
  }
  .e-uncollected {
    color: #888;
  }
  .e-collected {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: #558b2f;
    font-weight: bold;
  }
`;
