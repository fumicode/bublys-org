#!/usr/bin/env node
/**
 * 日本の国民の祝日の表を作る。
 *
 *   node koyomi-bubly/tools/generate-holidays.mjs 2020 2032 > koyomi-bubly/koyomi-model/src/lib/japaneseHolidays.ts
 *
 * 「国民の祝日に関する法律」（昭和23年法律第178号）に基づく。
 * ハッピーマンデー制度（2000年〜）・振替休日・国民の休日を含む。
 *
 * 春分の日・秋分の日は理科年表の近似式で求める（誤差は2099年まで0日）。
 * 2150年を超えると式がずれうるので、そこまでで止める。
 */

// ─── 春分・秋分の近似式（理科年表） ───

/** 春分日（3月のn日） */
function vernalEquinoxDay(year) {
  if (year <= 1979) return Math.floor(20.8357 + 0.242194 * (year - 1980) - Math.floor((year - 1983) / 4));
  if (year <= 2099) return Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  if (year <= 2150) return Math.floor(21.851 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  throw new Error(`春分の近似式は2150年まで: ${year}`);
}

/** 秋分日（9月のn日） */
function autumnalEquinoxDay(year) {
  if (year <= 1979) return Math.floor(23.2588 + 0.242194 * (year - 1980) - Math.floor((year - 1983) / 4));
  if (year <= 2099) return Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  if (year <= 2150) return Math.floor(24.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  throw new Error(`秋分の近似式は2150年まで: ${year}`);
}

/** その日の曜日（0=日…6=土） */
const weekday = (y, m, d) => new Date(y, m - 1, d).getDay();

/** n月の第m月曜日の日 */
function nthMonday(year, month, n) {
  const first = new Date(year, month - 1, 1).getDay();
  // 最初の月曜日は何日か: 月曜=1
  const firstMonday = first <= 1 ? 2 - first : 9 - first;
  return firstMonday + (n - 1) * 7;
}

// ─── 祝日の定義 ───

/**
 * ある年の国民の祝日（法律で名前が付いている日）を求める。
 * 施行日の範囲チェックは入れない（生成する範囲は呼び出し側で管理）。
 */
function fixedHolidays(year) {
  /** @type {Array<{month: number, day: number, name: string}>} */
  const list = [];
  const add = (m, d, name) => list.push({ month: m, day: d, name });

  // 1月
  add(1, 1, "元日");
  add(1, nthMonday(year, 1, 2), "成人の日"); // 2000年〜 第2月曜

  // 2月
  add(2, 11, "建国記念の日");
  if (year >= 2020) add(2, 23, "天皇誕生日");

  // 3月
  add(3, vernalEquinoxDay(year), "春分の日");

  // 4月
  add(4, 29, year >= 2007 ? "昭和の日" : "みどりの日");

  // 5月
  add(5, 3, "憲法記念日");
  if (year >= 2007) add(5, 4, "みどりの日");
  add(5, 5, "こどもの日");

  // 7月
  if (year === 2020) {
    add(7, 23, "海の日"); // 東京五輪特例
  } else if (year === 2021) {
    add(7, 22, "海の日"); // 東京五輪特例
  } else {
    add(7, nthMonday(year, 7, 3), "海の日"); // 2003年〜 第3月曜
  }

  // 8月
  if (year === 2020) {
    add(8, 10, "山の日"); // 東京五輪特例
  } else if (year === 2021) {
    add(8, 8, "山の日"); // 東京五輪特例
  } else if (year >= 2016) {
    add(8, 11, "山の日");
  }

  // 9月
  if (year === 2020) {
    add(9, 21, "敬老の日"); // 第3月曜
  } else {
    add(9, nthMonday(year, 9, 3), "敬老の日"); // 2003年〜 第3月曜
  }
  add(9, autumnalEquinoxDay(year), "秋分の日");

  // 10月
  if (year === 2020) {
    add(10, nthMonday(year, 10, 2), "スポーツの日"); // 2020年〜
  } else if (year === 2021) {
    add(7, 23, "スポーツの日"); // 東京五輪特例で7月に移動
  } else if (year >= 2020) {
    add(10, nthMonday(year, 10, 2), "スポーツの日");
  } else {
    add(10, nthMonday(year, 10, 2), "体育の日");
  }

  // 11月
  add(11, 3, "文化の日");
  add(11, 23, "勤労感謝の日");

  return list;
}

/**
 * 振替休日と国民の休日を加え、日付順にした最終的な祝日一覧を返す。
 */
function allHolidays(year) {
  const holidays = fixedHolidays(year);

  // 日付でソート
  holidays.sort((a, b) => a.month * 100 + a.day - (b.month * 100 + b.day));

  // 重複を除く（五輪特例で同日に2件入ることがある）
  const seen = new Set();
  const unique = holidays.filter((h) => {
    const key = `${h.month}-${h.day}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  /** @type {Array<{month: number, day: number, name: string}>} */
  const result = [];
  const isResult = (m, d) => result.some((h) => h.month === m && h.day === d);

  for (const h of unique) {
    result.push(h);

    // 振替休日: 祝日が日曜のとき、その後の最も近い祝日でない日を休日にする
    if (weekday(year, h.month, h.day) === 0) {
      let subDay = h.day + 1;
      let subMonth = h.month;
      // 翌日以降で祝日でない日を探す
      while (
        unique.some((u) => u.month === subMonth && u.day === subDay) ||
        isResult(subMonth, subDay)
      ) {
        subDay++;
        // 月末を超える処理（5月の連休で起こりうる）
        const daysInMonth = new Date(year, subMonth, 0).getDate();
        if (subDay > daysInMonth) {
          subDay = 1;
          subMonth++;
        }
      }
      result.push({ month: subMonth, day: subDay, name: "振替休日" });
    }
  }

  // 国民の休日: 祝日と祝日に挟まれた平日（前日と翌日がともに祝日）
  const isHolidayOrResult = (m, d) =>
    unique.some((h) => h.month === m && h.day === d) || isResult(m, d);
  for (let i = 0; i < unique.length - 1; i++) {
    const a = unique[i];
    const b = unique[i + 1];
    // 2日離れている場合のみ（間が1日）
    const dateA = new Date(year, a.month - 1, a.day);
    const dateB = new Date(year, b.month - 1, b.day);
    const diffDays = (dateB - dateA) / (24 * 60 * 60 * 1000);
    if (diffDays === 2) {
      const midDate = new Date(dateA.getTime() + 24 * 60 * 60 * 1000);
      const midMonth = midDate.getMonth() + 1;
      const midDay = midDate.getDate();
      if (
        !isHolidayOrResult(midMonth, midDay) &&
        weekday(year, midMonth, midDay) !== 0
      ) {
        result.push({ month: midMonth, day: midDay, name: "国民の休日" });
      }
    }
  }

  // 最終ソート
  result.sort((a, b) => a.month * 100 + a.day - (b.month * 100 + b.day));
  return result;
}

// ─── 出力 ───

const [, , fromArg, toArg] = process.argv;
const from = Number(fromArg);
const to = Number(toArg);
if (!Number.isInteger(from) || !Number.isInteger(to) || from > to) {
  console.error("Usage: generate-holidays.mjs <from-year> <to-year>");
  process.exit(1);
}
if (to > 2150) {
  console.error("春分・秋分の近似式は2150年まで。");
  process.exit(1);
}

const lines = [];
lines.push(`/**`);
lines.push(` * 日本の国民の祝日（${from}〜${to}年）。生成物なので手で直さない。`);
lines.push(` *`);
lines.push(` *   node koyomi-bubly/tools/generate-holidays.mjs ${from} ${to} > koyomi-bubly/koyomi-model/src/lib/japaneseHolidays.ts`);
lines.push(` *`);
lines.push(` * 「国民の祝日に関する法律」に基づく。振替休日・国民の休日を含む。`);
lines.push(` * 春分の日・秋分の日は理科年表の近似式で求めている。`);
lines.push(` */`);
lines.push(``);
lines.push(`/** [month, day, name] の配列。年をキーにする */`);
lines.push(`export const JAPANESE_HOLIDAYS: Record<number, readonly [number, number, string][]> = {`);

for (let year = from; year <= to; year++) {
  const holidays = allHolidays(year);
  lines.push(`  ${year}: [`);
  for (const h of holidays) {
    lines.push(`    [${h.month}, ${h.day}, ${JSON.stringify(h.name)}],`);
  }
  lines.push(`  ],`);
}

lines.push(`};`);
lines.push(``);
lines.push(`/** この表が持つ範囲 */`);
lines.push(`export const JAPANESE_HOLIDAYS_RANGE = { from: ${from}, to: ${to} } as const;`);
lines.push(``);

process.stdout.write(lines.join("\n") + "\n");
