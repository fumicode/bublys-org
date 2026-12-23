/**
 * Bublys Bubly Entry Point for hotel-shift-puzzle
 *
 * このファイルはスタンドアロンバンドルとしてビルドされ、
 * 動的にロードされるバブリとして動作する
 */

import React from "react";
import { registerBubly, Bubly, BublyMenuItem } from "@bublys-org/bubbles-ui";
import GridOnIcon from '@mui/icons-material/GridOn';

// Bubble Routes
import { departmentBoardUrl, hotelShiftPuzzleBubbleRoutes, leaveWalletListUrl, shiftWishListUrl, storeListUrl } from "./registration/index.js";

import PeopleIcon from "@mui/icons-material/People";
import StorefrontIcon from "@mui/icons-material/Storefront";
import ApartmentIcon from "@mui/icons-material/Apartment";
import { StoreFormat } from "@bublys-org/hotel-shift-puzzle-model";
import { availableStoreFormats } from "./registration/storeFormats.js";
import ScheduleIcon from "@mui/icons-material/Schedule";
import RuleIcon from "@mui/icons-material/Rule";
import EditCalendarIcon from "@mui/icons-material/EditCalendar";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import SaveIcon from "@mui/icons-material/Save";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";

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
  { label: "スタッフ一覧", url: 'hotel-shift-puzzle/staffs', icon: React.createElement(PeopleIcon) },
  { label: "部署と所属", url: departmentBoardUrl(), icon: React.createElement(ApartmentIcon) },
  { label: "勤務帯", url: 'hotel-shift-puzzle/work-shifts', icon: React.createElement(ScheduleIcon) },
  { label: "制約", url: 'hotel-shift-puzzle/constraints', icon: React.createElement(RuleIcon) },
  { label: "シフト希望", url: shiftWishListUrl(), icon: React.createElement(EditCalendarIcon) },
  { label: "おやすみ財布", url: leaveWalletListUrl(), icon: React.createElement(AccountBalanceWalletIcon) },
  { label: "勤務表", url: 'hotel-shift-puzzle/schedules', icon: React.createElement(CalendarMonthIcon) },
  { label: "こよみ", url: 'koyomi/calendar', icon: React.createElement(CalendarTodayOutlinedIcon) },
  { label: "ファイル", url: 'hotel-shift-puzzle/file', icon: React.createElement(SaveIcon) },
];

const HotelShiftPuzzleBubly: Bubly = {
  name: "hotel-shift-puzzle",
  version: "0.0.1",
  label: "シフトントン",
  icon: React.createElement(GridOnIcon, { color: "primary" }),
  menuItems,
  /**
   * 世界線に使う名前の頭 ── アプリ全体（`hotel`）と、勤務表 1 つにつき 1 本（`Schedule:<id>`）、
   * おやすみ財布 1 つにつき 1 本（`LeaveWallet:<staffId>`）。
   * 自分の名前と同じ世界線は名乗らなくても自分のものとして数えられる。
   */
  worldLineScopePrefixes: ["hotel", "Schedule:", "LeaveWallet:"],

  initialBubbleUrls: ["hotel-shift-puzzle/schedules"],
  backdropColor: "hsl(20, 40%, 22%)",

  register(context) {
    context.registerBubbleRoutes(hotelShiftPuzzleBubbleRoutes);
  },

  unregister() {
    // cleanup if needed
  },
};

// 公式APIを使って登録
registerBubly(HotelShiftPuzzleBubly);

export default HotelShiftPuzzleBubly;
