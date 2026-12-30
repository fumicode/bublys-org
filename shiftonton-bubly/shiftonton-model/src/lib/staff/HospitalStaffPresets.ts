/**
 * 病院固有のチーム・役割の定数
 *
 * フリーフォームの string フィールドに対して、病院で共通に使う値を定数で提供する。
 * UI のドロップダウンや合成データの作成に使う。
 */

/** 病院のチーム */
export const HOSPITAL_TEAM = {
  A: "A",
  B: "B",
} as const;

export type HospitalTeam = (typeof HOSPITAL_TEAM)[keyof typeof HOSPITAL_TEAM];

export const HOSPITAL_TEAMS: readonly string[] = Object.values(HOSPITAL_TEAM);

/** 病院の役割（上から順に責任が重い） */
export const HOSPITAL_ROLE = {
  HEAD_NURSE: "師長",
  DEPUTY_HEAD_NURSE: "副師長",
  LEADER: "リーダー",
  SENIOR: "中堅",
  GENERAL: "一般",
  JUNIOR: "新人",
} as const;

export type HospitalRole = (typeof HOSPITAL_ROLE)[keyof typeof HOSPITAL_ROLE];

export const HOSPITAL_ROLES: readonly string[] = Object.values(HOSPITAL_ROLE);
