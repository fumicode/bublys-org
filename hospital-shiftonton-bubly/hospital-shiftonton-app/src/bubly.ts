/**
 * Bublys Bubly Entry Point for hospital-shiftonton
 *
 * このファイルはスタンドアロンバンドルとしてビルドされ、
 * 動的にロードされるバブリとして動作する
 */

import React from "react";
import { registerBubly, Bubly, BublyMenuItem } from "@bublys-org/bubbles-ui";
import GridOnIcon from '@mui/icons-material/GridOn';

// Bubble Routes
import { hospitalShiftontonBubbleRoutes, leaveWalletListUrl, shiftWishListUrl, storeListUrl } from "./registration/index.js";

import PeopleIcon from "@mui/icons-material/People";
import StorefrontIcon from "@mui/icons-material/Storefront";
import { StoreFormat } from "@bublys-org/hospital-shiftonton-model";
import { availableStoreFormats } from "./registration/storeFormats.js";
import ScheduleIcon from "@mui/icons-material/Schedule";
import RuleIcon from "@mui/icons-material/Rule";
import EditCalendarIcon from "@mui/icons-material/EditCalendar";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import SaveIcon from "@mui/icons-material/Save";

/**
 * **このバブリで開けるもの。** 名乗るのはここ 1 か所。
 *
 * 単体で開いたときは脇の帯（`BublyApp`）に、OS にロードしたときは**その窓の岸**に
 * 貼った呼び出しとして出る ── 前は単体の画面にしか書いていなかったので、
 * OS の中では種しか出てこず、ほかの一覧へ辿り着けなかった。
 *
 * デバッグ用（世界線インスペクタ・クラス図・世界線 3D）は並べない。ルートは残してあるので、
 * URL を直に開けば今も見られる。
 */
export const menuItems: BublyMenuItem[] = [
  // 組織の呼び方は形態が決める（行政版なら「課」）
  { label: StoreFormat.nounFor(availableStoreFormats), url: storeListUrl(), icon: React.createElement(StorefrontIcon) },
  { label: "スタッフ一覧", url: 'hospital-shiftonton/staffs', icon: React.createElement(PeopleIcon) },
  { label: "勤務帯", url: 'hospital-shiftonton/work-shifts', icon: React.createElement(ScheduleIcon) },
  { label: "制約", url: 'hospital-shiftonton/constraints', icon: React.createElement(RuleIcon) },
  { label: "シフト希望", url: shiftWishListUrl(), icon: React.createElement(EditCalendarIcon) },
  { label: "おやすみ財布", url: leaveWalletListUrl(), icon: React.createElement(AccountBalanceWalletIcon) },
  { label: "勤務表", url: 'hospital-shiftonton/schedules', icon: React.createElement(CalendarMonthIcon) },
  { label: "ファイル", url: 'hospital-shiftonton/file', icon: React.createElement(SaveIcon) },
];

const HospitalShiftontonBubly: Bubly = {
  name: "hospital-shiftonton",
  version: "0.0.1",
  label: "病院シフトントン",
  icon: React.createElement(GridOnIcon, { color: "primary" }),
  menuItems,
  /**
   * 世界線に使う名前の頭 ── アプリ全体（`hospital`）と、勤務表 1 つにつき 1 本（`Schedule:<id>`）、
   * おやすみ財布 1 つにつき 1 本（`LeaveWallet:<staffId>`）。
   * 自分の名前と同じ世界線は名乗らなくても自分のものとして数えられる。
   */
  worldLineScopePrefixes: ["hospital", "Schedule:", "LeaveWallet:"],

  initialBubbleUrls: ["hospital-shiftonton/schedules"],
  backdropColor: "hsl(20, 40%, 22%)",

  register(context) {
    context.registerBubbleRoutes(hospitalShiftontonBubbleRoutes);
  },

  unregister() {
    // cleanup if needed
  },
};

// 公式APIを使って登録
registerBubly(HospitalShiftontonBubly);

export default HospitalShiftontonBubly;
