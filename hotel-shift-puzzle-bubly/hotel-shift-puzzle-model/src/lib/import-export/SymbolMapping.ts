/**
 * SymbolMapping — 記号↔ドメイン概念の変換テーブル
 *
 * Excelの勤務表で使われる記号（「週」「年」「B」「①」など）と、
 * ドメインの概念（DAY_OFF・シフト希望のオプションキー）を対応づける。
 *
 * 形態（StoreFormat）がデフォルトのテーブルを出し、課（Store）ごとに独自版を持てる。
 * 将来的にはUIで記号の追加・編集・削除ができるようにする。
 *
 * state は SymbolEntryPlain[] で、子を持たない平坦な構造なので state がそのまま plain を兼ねる。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */

import type { ShiftWishPreference } from "../schedule/StaffMonthlyShiftWish.js";
import type { DayOffType } from "../schedule/DayOffType.js";
import type { WorkShift } from "../schedule/WorkShift.js";

// ========== 記号の解釈結果 ==========

/**
 * 記号を解釈した結果。3種類:
 *   - confirmed-day-off: 確定した休み（週休・祝日）→ ShiftAssignment に DAY_OFF
 *   - wish: 希望 → StaffMonthlyShiftWish に入れる
 *   - empty: 空欄（希望なし）→ 何もしない
 */
export type SymbolInterpretation =
  | { kind: "confirmed-day-off"; reason: ConfirmedDayOffReason }
  | { kind: "wish"; options: WishOption[] }
  | { kind: "empty" };

/** 確定休みの理由（集計で区別するため。schedule/dayOffReason の DayOffReason とは別） */
export type ConfirmedDayOffReason = "weekly" | "holiday";

/** 1つの希望オプション */
export type WishOption = {
  optionKey: string;
  preference: ShiftWishPreference;
};

// ========== 記号定義（plain = state。子を持たないのでそのまま） ==========

export type SymbolEntryPlain = {
  /** Excel上の記号（"週"、"年"、"B"、"①or②" など） */
  symbol: string;
  /** 解釈 */
  interpretation: SymbolInterpretation;
  /** 人が読む説明 */
  label: string;
};

/** @deprecated SymbolEntryPlain を使う */
export type SymbolEntry = SymbolEntryPlain;

// ========== state ==========

export type SymbolMappingState = {
  entries: SymbolEntryPlain[];
};

/** シリアライズ用（state がそのまま plain） */
export type SymbolMappingPlain = SymbolMappingState;

// ========== SymbolMapping ==========

export class SymbolMapping {
  private readonly bySymbol: ReadonlyMap<string, SymbolEntryPlain>;

  constructor(readonly state: SymbolMappingState) {
    const map = new Map<string, SymbolEntryPlain>();
    for (const entry of state.entries) {
      map.set(entry.symbol, entry);
    }
    this.bySymbol = map;
  }

  get entries(): readonly SymbolEntryPlain[] {
    return this.state.entries;
  }

  // ========== 読み取り ==========

  /** 記号を解釈する。見つからなければ undefined */
  interpret(symbol: string): SymbolInterpretation | undefined {
    return this.bySymbol.get(symbol.trim())?.interpretation;
  }

  /** 確定休みの記号か */
  isConfirmedDayOff(symbol: string): boolean {
    const interp = this.interpret(symbol);
    return interp?.kind === "confirmed-day-off";
  }

  /** 空欄か */
  isEmpty(symbol: string): boolean {
    return symbol.trim() === "" || this.interpret(symbol)?.kind === "empty";
  }

  /**
   * ドメインの値から記号へ逆引き（エクスポート用）。
   * 確定休みは reason で、希望は optionKey で探す。
   * 見つからなければ undefined。
   */
  symbolForDayOff(reason: ConfirmedDayOffReason): string | undefined {
    for (const entry of this.state.entries) {
      if (
        entry.interpretation.kind === "confirmed-day-off" &&
        entry.interpretation.reason === reason
      ) {
        return entry.symbol;
      }
    }
    return undefined;
  }

  symbolForWish(optionKey: string): string | undefined {
    for (const entry of this.state.entries) {
      if (
        entry.interpretation.kind === "wish" &&
        entry.interpretation.options.length === 1 &&
        entry.interpretation.options[0].optionKey === optionKey
      ) {
        return entry.symbol;
      }
    }
    return undefined;
  }

  // ========== 更新（不変。新インスタンスを返す） ==========

  /** 記号を追加する。同じ symbol がすでにあれば上書き */
  addEntry(entry: SymbolEntryPlain): SymbolMapping {
    const filtered = this.state.entries.filter((e) => e.symbol !== entry.symbol);
    return new SymbolMapping({ entries: [...filtered, entry] });
  }

  /** 記号を削除する */
  removeEntry(symbol: string): SymbolMapping {
    return new SymbolMapping({
      entries: this.state.entries.filter((e) => e.symbol !== symbol),
    });
  }

  /** 記号の解釈やラベルを更新する */
  updateEntry(
    symbol: string,
    update: Partial<Omit<SymbolEntryPlain, "symbol">>,
  ): SymbolMapping {
    return new SymbolMapping({
      entries: this.state.entries.map((e) =>
        e.symbol === symbol ? { ...e, ...update } : e,
      ),
    });
  }

  // ========== シリアライズ ==========

  toPlain(): SymbolMappingPlain {
    return {
      entries: this.state.entries.map((e) => ({
        symbol: e.symbol,
        interpretation: e.interpretation,
        label: e.label,
      })),
    };
  }

  static fromPlain(plain: SymbolMappingPlain): SymbolMapping {
    return new SymbolMapping({ entries: plain.entries ?? [] });
  }
}

// ========== DayOffTypeSet + WorkShiftSet → 記号テーブル生成 ==========

const want = (optionKey: string): WishOption => ({
  optionKey,
  preference: "want",
});

/**
 * DayOffTypeSet と WorkShiftSet から SymbolEntry を組み立てる。
 * shortName を Excel 記号として使い、wish option key に変換する。
 * ユーザーが設定した内容がそのまま記号辞書になる。
 */
export function buildSymbolEntries(
  dayOffTypes: readonly DayOffType[],
  workShifts: readonly WorkShift[],
): SymbolEntryPlain[] {
  const entries: SymbolEntryPlain[] = [];

  for (const t of dayOffTypes) {
    entries.push({
      symbol: t.shortName,
      interpretation: { kind: "wish", options: [want(`day-off:${t.shortName}`)] },
      label: t.name,
    });
  }

  for (const s of workShifts) {
    if (!s.shortName) continue;
    entries.push({
      symbol: s.shortName,
      interpretation: { kind: "wish", options: [want(`work:${s.name}`)] },
      label: s.endTimeLabel
        ? `${s.name}（${s.startTimeLabel}〜${s.endTimeLabel}）`
        : `${s.name}（${s.startTimeLabel}〜）`,
    });
  }

  return entries;
}

/**
 * buildSymbolEntries の結果 + 追加エントリから SymbolMapping を作る。
 * extraEntries は複合記号（"①ｏｒ②" 等）のようにセットから導出できないものを渡す。
 */
export function buildSymbolMapping(
  dayOffTypes: readonly DayOffType[],
  workShifts: readonly WorkShift[],
  extraEntries?: readonly SymbolEntryPlain[],
): SymbolMapping {
  const entries = buildSymbolEntries(dayOffTypes, workShifts);
  if (extraEntries) entries.push(...extraEntries);
  return new SymbolMapping({ entries });
}

// ========== 行政版の特殊記号（セットから導出できないもの） ==========

/**
 * セットから導出できない特殊エントリ（複合記号・曖昧記号・確定休み）。
 * 将来はユーザーが SymbolMapping バブルで追加・編集できるようにする。
 */
export const GOVERNMENT_EXTRA_SYMBOL_ENTRIES: readonly SymbolEntryPlain[] = [
  // 曖昧な希望（複数の want）
  {
    symbol: "①ｏｒ②",
    interpretation: { kind: "wish", options: [want("work:①勤務"), want("work:②勤務")] },
    label: "①または②勤務",
  },
  {
    symbol: "①or②",
    interpretation: { kind: "wish", options: [want("work:①勤務"), want("work:②勤務")] },
    label: "①または②勤務",
  },
  {
    symbol: "年or週",
    interpretation: {
      kind: "wish",
      options: [want("day-off:年")],
    },
    label: "年休または週休",
  },
  {
    symbol: "週か代",
    interpretation: { kind: "confirmed-day-off", reason: "weekly" },
    label: "週休または代休",
  },
];

/**
 * @deprecated buildSymbolMapping(dayOffTypes, workShifts, extraEntries) を使う。
 * 既存コードの互換用に残す。
 */
export { GOVERNMENT_EXTRA_SYMBOL_ENTRIES as GOVERNMENT_SYMBOL_ENTRIES };

// ========== 互換用: プリセットから組み立てた行政版デフォルト ==========

import { createGovernmentDayOffTypeSet } from "../schedule/DayOffTypeSet.js";
import { createGovernmentWorkShiftSet } from "../schedule/WorkShiftSet.js";

/**
 * @deprecated 呼び出し側で buildSymbolMapping(dayOffTypes, workShifts, extraEntries) を使う。
 * テスト・既存コードの移行完了まで残す。
 */
export const GOVERNMENT_SYMBOL_MAPPING: SymbolMapping = buildSymbolMapping(
  createGovernmentDayOffTypeSet("").types,
  createGovernmentWorkShiftSet("").shifts,
  GOVERNMENT_EXTRA_SYMBOL_ENTRIES,
);
