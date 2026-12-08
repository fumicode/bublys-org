'use client';

import { FC } from "react";
import styled from "styled-components";
import { Button } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import {
  Staff,
  DutyTypeSet,
  StaffMonthlyShiftWish,
  type WorkingDay,
  type SchedulePeriod,
} from "@bublys-org/hospital-shiftonton-model";
import { ShiftWishGridView } from "../ui/ShiftWishGridView.js";
import { buildWishOptions, toggleWishInput } from "../ui/shiftWishOptions.js";
import { shiftSymbolLookup } from "../ui/schedule-grid/shiftSymbol.js";
import { useObject, useObjectRepo } from "../objects/repository.js";
import {
  STAFF_TYPE,
  DUTY_TYPE_SET_TYPE,
  globalDutyTypeSetId,
  STAFF_SHIFT_WISH_TYPE,
} from "../objects/hospitalObjects.js";

type Props = {
  staffId: string;
  /** 希望を出す期 */
  period: SchedulePeriod;
  /** 形態ID（"hospital" / "government"）。対応するグローバル勤務帯セットから選択肢を作る */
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
export const ShiftWishEditor: FC<Props> = ({ staffId, period, formatId = "hospital" }) => {
  const staff = useObject<Staff>(STAFF_TYPE, staffId);
  // 希望は勤務表に紐づかない（スタッフ×期）ので、グローバルの勤務区分セットから選択肢を作る
  const dutyTypeSet = useObject<DutyTypeSet>(DUTY_TYPE_SET_TYPE, globalDutyTypeSetId(formatId));
  const presentTypes = dutyTypeSet?.presentTypes() ?? [];
  const absentTypes = dutyTypeSet?.absentTypes() ?? [];
  const wishId = StaffMonthlyShiftWish.idOf(staffId, period);
  const stored = useObject<StaffMonthlyShiftWish>(STAFF_SHIFT_WISH_TYPE, wishId);
  const repo = useObjectRepo<StaffMonthlyShiftWish>(STAFF_SHIFT_WISH_TYPE);

  // 無ければ空の希望をその場で用意（保存は最初の編集時）
  const wish = stored ?? StaffMonthlyShiftWish.create({ staffId, period });
  // 列の見出しと休暇の希望を、勤務表のセルと同じ記号で出すために勤務区分を添える（名前で引く）
  const symbolOf = shiftSymbolLookup(dutyTypeSet?.types ?? []);
  const options = buildWishOptions(
    presentTypes.map((dt) => dt.name),
    absentTypes.map((dt) => dt.name),
  ).map((o) => ({ ...o, symbol: symbolOf(o.label) }));

  const handleToggle = (day: WorkingDay, optionKey: string) => {
    repo.save(toggleWishInput(wish, day, optionKey, options.map((o) => o.key)));
  };

  // 回収は「いつ回収したか」を残す。現在時刻はドメインではなくこの層が渡す。
  const handleSubmit = () => repo.save(wish.submit(new Date().toISOString()));
  const handleWithdraw = () => repo.save(wish.withdraw());

  return (
    <StyledContainer>
      <div className="e-header">
        <h3>
          シフト希望{" "}
          <span className="e-sub">
            {staff?.name ?? staffId} / {period.label}
          </span>
        </h3>
        {wish.isSubmitted ? (
          <p className="e-note">
            回収済みです。直すには「回収を取り消して編集」を押してください。
          </p>
        ) : (
          <p className="e-note">
            本人から聞き取った希望を入力します。<b>休暇の記号</b>（年休なら「{absentTypes[0]?.shortName ?? "休"}」など）＝その日にこの休暇を取りたい／<b>×</b>＝この勤務帯には入れない／<b>○</b>
            ＝この勤務帯に入りたい。休暇区分列は押すたびに 空欄→記号→空欄、勤務帯列は 空欄→×→○→空欄
            と変わります。 1日に出せるのは休暇区分か勤務帯の希望かどちらか一方で、休暇の日の勤務帯は
            斜線になります（斜線を押すと休暇が外れます）。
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
  padding: 8px;

  .e-header {
    margin-bottom: 8px;
    h3 {
      margin: 0;
    }
    .e-sub {
      font-weight: normal;
      font-size: 0.8em;
      color: #777;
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
