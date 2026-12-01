import { Staff } from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルのスタッフ一覧（病院版）。
 *
 * 初期データとしてシンプルに5名。チームや役割はまだ入れない（Phase 3 で追加予定）。
 */
export function createSampleStaffList(): Staff[] {
  return [
    new Staff({ id: "staff-1", name: "田中 花子", team: "A", role: "リーダー" }),
    new Staff({ id: "staff-2", name: "鈴木 太郎", team: "A", role: "中堅" }),
    new Staff({ id: "staff-3", name: "佐藤 美咲", team: "B", role: "リーダー" }),
    new Staff({ id: "staff-4", name: "高橋 健一", team: "B", role: "中堅" }),
    new Staff({ id: "staff-5", name: "伊藤 さくら", role: "新人" }),
  ];
}
