'use client';

import { FC } from "react";
import styled from "styled-components";
import type { LeaveHolding } from "../domain/index.js";

type LeaveGrainsProps = {
  /** 消えるのが近い順（財布の `holdingsOn` のまま） */
  holdings: readonly LeaveHolding[];
  /** 試す前の持ち分。渡すと、変わる粒を縁取りで示す */
  before?: readonly LeaveHolding[];
  /** 使い切った粒（□）を省く。一覧のように残りだけ見せたいとき */
  onlyLeft?: boolean;
  /** 持ち分の下に添える言葉（いつまで使えるか、など） */
  captionOf?: (holding: LeaveHolding) => string;
};

/**
 * 粒 ── 休み 1 日を四角 1 個で見せる。塗り＝まだ使える、枠だけ＝使ったぶん。
 * 同じ持ち分（＝同じ日に消える）の粒をひとかたまりにし、消えるのが近い順に左から並べる。
 */
export const LeaveGrains: FC<LeaveGrainsProps> = ({ holdings, before, onlyLeft, captionOf }) => (
  <StyledGrains>
    {holdings
      .filter((h) => !onlyLeft || !h.remaining.isZero)
      .map((holding) => {
        const id = holding.grant.id;
        const old = before?.find((h) => h.grant.id === id)?.grains;
        return (
          <div key={id} className="e-holding" title={titleOf(holding)}>
            <div
              className="e-grains"
              role="img"
              aria-label={`${titleOf(holding)}${before ? "（試し）" : ""}`}
            >
              {holding.grains.map((grain, i) => {
                if (onlyLeft && grain.left === 0) return null;
                const isChanging = before !== undefined && old?.[i]?.left !== grain.left;
                return (
                  <span
                    key={i}
                    className={`e-grain${isChanging ? " is-changing" : ""}`}
                    style={{ width: `${grain.size * GRAIN_PX}px` }}
                  >
                    {/* 使ったぶんは左から減るので、残りは右に寄せる */}
                    <span className="e-left" style={{ width: `${(grain.left / grain.size) * 100}%` }} />
                  </span>
                );
              })}
            </div>
            {captionOf && <span className="e-caption">{captionOf(holding)}</span>}
          </div>
        );
      })}
  </StyledGrains>
);

const GRAIN_PX = 16;
/** 1 行に 10 粒で折り返す（十の束で数えられるように） */
const GRAINS_PER_ROW = 10;
const GAP_PX = 3;

const titleOf = (h: LeaveHolding): string =>
  `${h.grant.amount.label}のうち残り ${h.remaining.label}${h.grant.reason ? `・${h.grant.reason}` : ""}`;

const StyledGrains = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6px 14px;

  .e-holding {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .e-grains {
    display: flex;
    flex-wrap: wrap;
    gap: ${GAP_PX}px;
    max-width: ${GRAINS_PER_ROW * GRAIN_PX + (GRAINS_PER_ROW - 1) * GAP_PX}px;
  }

  .e-grain {
    box-sizing: border-box;
    display: flex;
    justify-content: flex-end;
    height: ${GRAIN_PX}px;
    border: 1px solid #5598e7;
    border-radius: 3px;
    overflow: hidden;
  }

  .e-left {
    background: #5598e7;
  }

  /* 試しに入れた増減で変わる粒 */
  .e-grain.is-changing {
    outline: 2px solid #0d366b;
    outline-offset: 0;
  }

  .e-caption {
    color: #607d8b;
    font-size: 11px;
    white-space: nowrap;
  }
`;
