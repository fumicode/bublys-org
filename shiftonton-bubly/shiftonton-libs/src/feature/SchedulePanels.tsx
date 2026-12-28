'use client';
/**
 * 勤務表のまわりに座る泡 ── 制約・シフトコマンド。
 *
 * 曼荼羅UIでは、勤務表の泡の中身はシフト表だけにし、表とは別に読める・触れるものは
 * 勤務表を中心にした 9 マスに座る別の泡にする。中身は勤務表の中（表の上の段）に置くときと同じ部品で、
 * 選択とメッセージは勤務表の作業台で表と分け合う（`useSchedulePanels`）。
 */
import { FC } from "react";
import styled from "styled-components";
import { BubbleHeader } from "@bublys-org/bubbles-ui";
import { ScheduleConstraintsBar } from "../ui/ScheduleConstraintsBar.js";
import { ShiftCommandsBar } from "../ui/ShiftCommandsBar.js";
import { ScheduleWorld } from "./ScheduleWorld.js";
import { useSchedulePanels, type SchedulePanelsOptions } from "./useSchedulePanels.js";

type Props = SchedulePanelsOptions & { scheduleId: string };

const ConstraintsBody: FC<Props> = (props) => {
  const { schedule, constraintsBar } = useSchedulePanels(props);
  return (
    <StyledPanel>
      <BubbleHeader title={schedule ? `${schedule.period.label}の制約` : "制約"} />
      <ScheduleConstraintsBar {...constraintsBar} />
    </StyledPanel>
  );
};

const CommandsBody: FC<Props> = (props) => {
  const { schedule, commandsBar } = useSchedulePanels(props);
  return (
    <StyledPanel>
      <BubbleHeader title={schedule ? `${schedule.period.label}のシフトコマンド` : "シフトコマンド"} />
      <ShiftCommandsBar {...commandsBar} />
    </StyledPanel>
  );
};

/** 勤務表に効く制約（稼働日ごと・人ごと・全体）。責任者を押すと、表でその人たちが選ばれる */
export const ScheduleConstraintsPanel: FC<Props> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <ConstraintsBody {...props} />
  </ScheduleWorld>
);

/** 勤務表に打つシフトコマンド。表で選んだ人（選んでいなければ全員）に効く */
export const ShiftCommandsPanel: FC<Props> = (props) => (
  <ScheduleWorld scheduleId={props.scheduleId}>
    <CommandsBody {...props} />
  </ScheduleWorld>
);

const StyledPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;
