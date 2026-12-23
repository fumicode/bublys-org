import { Department, EmojiTag, Staff } from "@bublys-org/hotel-shift-puzzle-model";

/** サンプルの部署（スタッフは id で指す） */
export function createSampleDepartments(): Department[] {
  return [
    Department.create({ id: "dept-management", name: "管理部" }),
    Department.create({ id: "dept-front", name: "フロント" }),
    Department.create({ id: "dept-accounting", name: "会計" }),
    Department.create({ id: "dept-restaurant", name: "レストラン" }),
    Department.create({ id: "dept-cleaning", name: "清掃" }),
  ];
}

/**
 * サンプルのスタッフ一覧を生成する。
 *
 * 誰が早責/予責/夜責かはスタッフの属性ではなく勤務表側の制約なので、ここには持たせない
 * （ConstraintSet / data/sampleConstraints.ts が持つ）。並び順だけは責任者が上に来る
 * ようにしてある（土屋＝夜責 → 早責3人 → …）。
 *
 * 絵文字タグ（#236）は例として2人だけ付ける：伊藤＝🔰（新人）、土屋＝⭐（ベテラン）。
 * 相性（#239）は ConstraintSet 側（sampleConstraints.ts）で管理する。
 */
export function createSampleStaffList(): Staff[] {
  return [
    new Staff({
      id: "staff-tsuchiya",
      name: "土屋 健司",
      departmentId: "dept-management",
      tags: [new EmojiTag({ emoji: "⭐", label: "ベテラン" })],
    }),
    new Staff({ id: "staff-7", name: "山本 由美", departmentId: "dept-accounting" }),
    new Staff({ id: "staff-8", name: "小林 恵", departmentId: "dept-accounting" }),
    new Staff({ id: "staff-3", name: "高橋 美里", departmentId: "dept-front" }),
    new Staff({ id: "staff-1", name: "佐藤 花子", departmentId: "dept-front" }),
    new Staff({ id: "staff-2", name: "鈴木 一郎", departmentId: "dept-restaurant" }),
    new Staff({ id: "staff-4", name: "田中 健太", departmentId: "dept-cleaning" }),
    new Staff({
      id: "staff-5",
      name: "伊藤 さくら",
      departmentId: "dept-restaurant",
      tags: [new EmojiTag({ emoji: "🔰", label: "新人" })],
    }),
    new Staff({ id: "staff-6", name: "中村 大輔", departmentId: "dept-front" }),
  ];
}
