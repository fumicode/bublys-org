import {
  StaffMonthlyShiftWish,
  CalendarMonthPeriod,
} from "@bublys-org/hospital-shiftonton-model";

/**
 * サンプルのシフト希望（2026年7月）。デモ用。
 *
 * 7月のカレンダー:
 *   土曜: 4, 11, 18, 25
 *   日曜: 5, 12, 19, 26
 *   祝日: 20（海の日）
 *
 * 病院は24時間運営。土日も日勤リーダー・夜勤・準夜が必要なため、
 * 25名中12名が各土日に出勤できるよう希望を組む。
 *
 * グループ分け（土日出勤のローテーション）:
 *   常時土日休み: staff-01（師長のみ）
 *   グループ α（第1・3土日に出勤、第2・4土日に週休）: 12名
 *     02,03,05,07,09,11,14,16,18,20,23,25
 *   グループ β（第2・4土日に出勤、第1・3土日に週休）: 12名
 *     04,06,08,10,12,13,15,17,19,21,22,24
 *
 * 各土日の出勤可能人数:
 *   第1(4-5), 第3(18-19): α 12名出勤、β 12名+01=13名休み
 *   第2(11-12), 第4(25-26): β 12名出勤、α 12名+01=13名休み
 *
 * 勤務帯の希望は「入りたい」のみ（avoid は入れない）。
 */
export function createSampleWishes(): StaffMonthlyShiftWish[] {
  const period = CalendarMonthPeriod.of(2026, 7);
  const days = period.days();
  const d = (day: number) => days.find((w) => w.day === day)!;

  const wishes: StaffMonthlyShiftWish[] = [];

  const weekly = "day-off:週休";
  const annual = "day-off:年休";
  const substitute = "day-off:代休指定";
  const holiday = "day-off:祝日";

  const set = (
    w: StaffMonthlyShiftWish,
    dayNums: number[],
    key: string,
  ): StaffMonthlyShiftWish =>
    dayNums.reduce((acc, day) => acc.setPreference(d(day), key, "want"), w);

  // ════════════════════════════════════════════════════════════
  // 常時土日休み: 1名（師長のみ）
  // ════════════════════════════════════════════════════════════

  // ── staff-01 山田 和子（師長）: 管理職。全土日に週休 ──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-01", period });
    w = set(w, [4, 5, 11, 12, 18, 19, 25, 26], weekly);
    wishes.push(w);
  }

  // ════════════════════════════════════════════════════════════
  // グループ α（第1・3土日に出勤 → 第2・4土日に週休）: 12名
  //   平日に週休を散らして月8日確保
  // ════════════════════════════════════════════════════════════

  // ── staff-02 中村 由美（副師長）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-02", period });
    w = set(w, [11, 12, 25, 26], weekly);           // 第2・4土日に週休
    w = set(w, [1, 8, 15, 23], weekly);              // 平日に4日
    w = set(w, [20], holiday);
    wishes.push(w);
  }

  // ── staff-03 田中 花子（Aリーダー）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-03", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [2, 8, 15, 23], weekly);
    wishes.push(w);
  }

  // ── staff-05 鈴木 太郎（A中堅）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-05", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [1, 9, 16, 22], weekly);
    w = set(w, [15], substitute);
    wishes.push(w);
  }

  // ── staff-07 渡辺 健太（A中堅・夜勤要員）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-07", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [1, 8, 16, 23], weekly);
    wishes.push(w);
  }

  // ── staff-09 吉田 裕也（A一般）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-09", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [2, 9, 17, 24], weekly);
    w = set(w, [22], annual);
    wishes.push(w);
  }

  // ── staff-11 松本 大輝（A新人）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-11", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [3, 10, 16, 23], weekly);
    wishes.push(w);
  }

  // ── staff-14 高橋 健一（Bリーダー）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-14", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [1, 8, 21, 28], weekly);
    w = set(w, [20], holiday);
    wishes.push(w);
  }

  // ── staff-16 林 拓也（B中堅・夜勤要員）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-16", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [2, 9, 16, 23], weekly);
    wishes.push(w);
  }

  // ── staff-18 山本 翔太（B一般・夜勤要員）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-18", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [7, 14, 24, 31], weekly);
    wishes.push(w);
  }

  // ── staff-20 橋本 雄介（B一般）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-20", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [10, 15, 23, 29], weekly);
    w = set(w, [20], holiday);
    wishes.push(w);
  }

  // ── staff-23 藤田 優子（日勤専従）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-23", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [1, 8, 17, 24], weekly);
    wishes.push(w);
  }

  // ── staff-25 西村 さくら（日勤専従・新人）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-25", period });
    w = set(w, [11, 12, 25, 26], weekly);
    w = set(w, [2, 9, 16, 23], weekly);
    wishes.push(w);
  }

  // ════════════════════════════════════════════════════════════
  // グループ β（第2・4土日に出勤 → 第1・3土日に週休）: 12名
  //   平日に週休を散らして月8日確保
  // ════════════════════════════════════════════════════════════

  // ── staff-04 小林 恵子（Aリーダー）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-04", period });
    w = set(w, [4, 5, 18, 19], weekly);              // 第1・3土日に週休
    w = set(w, [9, 14, 22, 29], weekly);
    wishes.push(w);
  }

  // ── staff-06 伊藤 真理（A中堅）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-06", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [8, 14, 22, 30], weekly);
    w = set(w, [7], "work:日勤");
    wishes.push(w);
  }

  // ── staff-08 加藤 明美（A一般）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-08", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [7, 14, 23, 30], weekly);
    wishes.push(w);
  }

  // ── staff-10 山口 千秋（A一般）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-10", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [1, 7, 15, 22], weekly);
    wishes.push(w);
  }

  // ── staff-12 井上 彩花（A新人）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-12", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [8, 15, 24, 31], weekly);
    w = set(w, [30], annual);
    wishes.push(w);
  }

  // ── staff-13 佐藤 美咲（Bリーダー）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-13", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [9, 16, 23, 30], weekly);
    wishes.push(w);
  }

  // ── staff-15 木村 直子（B中堅）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-15", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [1, 10, 22, 29], weekly);
    wishes.push(w);
  }

  // ── staff-17 清水 幸恵（B中堅）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-17", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [8, 15, 23, 29], weekly);
    w = set(w, [24], annual);
    wishes.push(w);
  }

  // ── staff-19 池田 麻衣（B一般）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-19", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [2, 9, 16, 24], weekly);
    w = set(w, [20], holiday);
    wishes.push(w);
  }

  // ── staff-21 石川 愛（B新人）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-21", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [3, 9, 17, 24], weekly);
    wishes.push(w);
  }

  // ── staff-22 前田 航平（B新人）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-22", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [1, 10, 21, 28], weekly);
    wishes.push(w);
  }

  // ── staff-24 岡田 美穂（日勤専従）──
  {
    let w = StaffMonthlyShiftWish.create({ staffId: "staff-24", period });
    w = set(w, [4, 5, 18, 19], weekly);
    w = set(w, [7, 14, 22, 29], weekly);
    w = set(w, [28], annual);
    wishes.push(w);
  }

  return wishes;
}
