'use client';

import { FC } from "react";
import styled from "styled-components";
import type { Day } from "@bublys-org/toki-model";
import { ObjectView } from "@bublys-org/bubbles-ui";
import type { LeaveKind, LeaveWallet } from "../domain/index.js";
import { VIOLATION } from "./schedule-grid/cellSymbols.js";
import { LeaveGrains } from "./LeaveGrains.js";
import { LEAVE_KIND_LABEL, untilLabel } from "./leaveWords.js";
import { LEAVE_WALLET_VIEW_TYPE } from "./viewObjectTypes.js";
import { DepartmentName } from "./departments.js";

export type LeaveWalletRow = {
  staffId: string;
  staffName: string;
  /** 所属部署の id（空なら未所属） */
  departmentId?: string;
  /** undefined ＝ まだ読めていない（空の財布とは違う） */
  wallet: LeaveWallet | undefined;
};

type LeaveWalletListViewProps = {
  /** 並べる順のまま */
  rows: readonly LeaveWalletRow[];
  today: Day;
  walletUrl: (staffId: string) => string;
};

/**
 * 全員のおやすみ財布 ── 管理者が「誰に休みを取らせるか」を決めるための一覧。
 * 代休は数が少なく期限が近いので粒で、年休は数が多いので数字で見せる。
 */
export const LeaveWalletListView: FC<LeaveWalletListViewProps> = ({ rows, today, walletUrl }) => (
  <StyledList>
    <header className="e-head">
      <h3>おやすみ財布</h3>
      <span className="e-note">{today.label} の残り。不足のある人、消えるのが近い人の順</span>
    </header>
    <table>
      <thead>
        <tr>
          <th>スタッフ</th>
          <th>{LEAVE_KIND_LABEL.compensatory}</th>
          <th>{LEAVE_KIND_LABEL.annual}</th>
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 && (
          <tr>
            <td colSpan={3} className="e-none">スタッフがいません</td>
          </tr>
        )}
        {rows.map(({ staffId, staffName, departmentId, wallet }) => (
          <tr key={staffId}>
            <td>
              <ObjectView
                type={LEAVE_WALLET_VIEW_TYPE}
                url={walletUrl(staffId)}
                label={`${staffName}のおやすみ財布`}
                openingPosition="bubble-side-right"
              >
                <span className="e-name" title={`ダブルクリックで${staffName}の財布を開く`}>
                  {staffName}
                  {departmentId && <span className="e-dept"><DepartmentName id={departmentId} /></span>}
                </span>
              </ObjectView>
            </td>
            {wallet ? (
              <>
                <td>
                  <LeaveGrains holdings={wallet.holdingsOn("compensatory", today)} onlyLeft />
                  <Remaining wallet={wallet} kind="compensatory" today={today} />
                </td>
                <td>
                  <Remaining wallet={wallet} kind="annual" today={today} />
                </td>
              </>
            ) : (
              <td colSpan={2} className="e-none">読み込み中です</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  </StyledList>
);

/** 残りの数字と、次に消えるのはいつ・どれだけか */
const Remaining: FC<{ wallet: LeaveWallet; kind: LeaveKind; today: Day }> = ({ wallet, kind, today }) => {
  const shortage = wallet.shortage(kind);
  const next = wallet.nextExpiring(kind, today);
  return (
    <div className="e-remaining">
      {next ? (
        <>
          <strong>{wallet.balanceOn(kind, today).label}</strong>
          <span className="e-next">
            うち{next.remaining.label}は {untilLabel(next, today)}
          </span>
        </>
      ) : (
        <span className="e-none">なし</span>
      )}
      {!shortage.isZero && <span className="e-shortage">不足 {shortage.label}</span>}
    </div>
  );
};

const StyledList = styled.div`
  padding: 12px 16px 16px;
  min-width: 460px;
  color: #263238;
  font-size: 13px;

  .e-head {
    h3 {
      margin: 0;
      font-size: 15px;
    }
  }

  .e-note,
  .e-next,
  .e-dept {
    color: #78909c;
    font-size: 11px;
  }

  table {
    width: 100%;
    margin-top: 8px;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 6px 8px;
    border-bottom: 1px solid #eceff1;
    text-align: left;
    vertical-align: top;
    white-space: nowrap;
  }

  th {
    color: #78909c;
    font-size: 11px;
    font-weight: 500;
  }

  .e-name {
    font-weight: 600;
  }

  .e-dept {
    margin-left: 6px;
    font-weight: 400;
  }

  .e-remaining {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .e-none {
    color: #90a4ae;
  }

  .e-shortage {
    color: ${VIOLATION};
    font-weight: 600;
  }
`;
