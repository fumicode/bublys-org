import { Staff } from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルのスタッフ一覧（病院版・8A病棟）。
 *
 * 合成データ（実在の人物ではない）。
 * 25名: 師長1 + 副師長1 + リーダー各チーム2 + 中堅各チーム3 + 一般各チーム3 + 新人各チーム2 + チームなし2
 */
export function createSampleStaffList(): Staff[] {
  return [
    // ── 管理職（チームなし） ──
    new Staff({ id: "staff-01", name: "山田 和子", role: "師長" }),
    new Staff({ id: "staff-02", name: "中村 由美", role: "副師長" }),

    // ── Aチーム ──
    new Staff({ id: "staff-03", name: "田中 花子", team: "A", role: "リーダー" }),
    new Staff({ id: "staff-04", name: "小林 恵子", team: "A", role: "リーダー" }),
    new Staff({ id: "staff-05", name: "鈴木 太郎", team: "A", role: "中堅" }),
    new Staff({ id: "staff-06", name: "伊藤 真理", team: "A", role: "中堅" }),
    new Staff({ id: "staff-07", name: "渡辺 健太", team: "A", role: "中堅" }),
    new Staff({ id: "staff-08", name: "加藤 明美", team: "A", role: "一般" }),
    new Staff({ id: "staff-09", name: "吉田 裕也", team: "A", role: "一般" }),
    new Staff({ id: "staff-10", name: "山口 千秋", team: "A", role: "一般" }),
    new Staff({ id: "staff-11", name: "松本 大輝", team: "A", role: "新人" }),
    new Staff({ id: "staff-12", name: "井上 彩花", team: "A", role: "新人" }),

    // ── Bチーム ──
    new Staff({ id: "staff-13", name: "佐藤 美咲", team: "B", role: "リーダー" }),
    new Staff({ id: "staff-14", name: "高橋 健一", team: "B", role: "リーダー" }),
    new Staff({ id: "staff-15", name: "木村 直子", team: "B", role: "中堅" }),
    new Staff({ id: "staff-16", name: "林 拓也", team: "B", role: "中堅" }),
    new Staff({ id: "staff-17", name: "清水 幸恵", team: "B", role: "中堅" }),
    new Staff({ id: "staff-18", name: "山本 翔太", team: "B", role: "一般" }),
    new Staff({ id: "staff-19", name: "池田 麻衣", team: "B", role: "一般" }),
    new Staff({ id: "staff-20", name: "橋本 雄介", team: "B", role: "一般" }),
    new Staff({ id: "staff-21", name: "石川 愛", team: "B", role: "新人" }),
    new Staff({ id: "staff-22", name: "前田 航平", team: "B", role: "新人" }),

    // ── 育児短時間・部分休業（チームなし） ──
    new Staff({ id: "staff-23", name: "藤田 優子", role: "一般" }),
    new Staff({ id: "staff-24", name: "岡田 美穂", role: "一般" }),
    new Staff({ id: "staff-25", name: "西村 さくら", role: "新人" }),
  ];
}
