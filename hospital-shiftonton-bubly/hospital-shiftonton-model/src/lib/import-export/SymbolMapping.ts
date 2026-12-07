/**
 * SymbolMapping — 記号↔ドメイン概念の変換テーブル
 *
 * Excelの勤務表で使われる記号（「週」「年」「B」「①」など）と、
 * ドメインの概念（DAY_OFF・シフト希望のオプションキー）を対応づける。
 *
 * 行政版では DutyTypeSet から自動生成する（buildSymbolMappingFromDutyTypeSet）。
 * 個別の DutyType からは導出できない曖昧希望（①ｏｒ②）や確定休み（週か代）は
 * extraEntries として追加する。
 *
 * state は SymbolEntryPlain[] で、子を持たない平坦な構造なので state がそのまま plain を兼ねる。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */

import type { ShiftWishPreference } from "../schedule/StaffMonthlyShiftWish.js";
import type { DutyTypeSet } from "../schedule/DutyTypeSet.js";
import type { DutyType } from "../schedule/DutyType.js";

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

// ========== 記号定義 ==========

export type SymbolEntryPlain = {
  /** Excel上の記号（"週"、"年"、"B"、"①or②" など） */
  symbol: string;
  /** 解釈 */
  interpretation: SymbolInterpretation;
  /** 人が読む説明 */
  label: string;
};

// ========== state ==========

export type SymbolMappingState = {
  entries: SymbolEntryPlain[];
};

/** シリアライズ用（state がそのまま plain） */
export type SymbolMappingPlain = SymbolMappingState;

// ========== SymbolMapping ==========

export class SymbolMapping {
  private readonly bySymbol: ReadonlyMap<string, SymbolEntryPlain>;
  private readonly dutyNameToSymbolMap: ReadonlyMap<string, string>;

  constructor(
    readonly state: SymbolMappingState,
    nameToSymbol?: ReadonlyMap<string, string>,
  ) {
    const map = new Map<string, SymbolEntryPlain>();
    for (const entry of state.entries) {
      map.set(entry.symbol, entry);
    }
    this.bySymbol = map;
    this.dutyNameToSymbolMap = nameToSymbol ?? new Map();
  }

  get entries(): readonly SymbolEntryPlain[] {
    return this.state.entries;
  }

  // ========== 読み取り ==========

  /** 記号を解釈する。見つからなければ undefined */
  interpret(symbol: string): SymbolInterpretation | undefined {
    const trimmed = symbol.trim();

    // 完全一致（1つの記号 or 事前登録された確定休み）
    const exact = this.bySymbol.get(trimmed)?.interpretation;
    if (exact) return exact;

    // カンマ区切り・or 区切りで複数の DutyType shortName を並べた希望
    const parts = splitMultiWish(trimmed);
    if (parts.length < 2) return undefined;

    const options: WishOption[] = [];
    for (const part of parts) {
      const entry = this.bySymbol.get(part);
      if (!entry || entry.interpretation.kind !== "wish") return undefined;
      options.push(...entry.interpretation.options);
    }
    return { kind: "wish", options };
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

  symbolForDutyName(name: string): string | undefined {
    return this.dutyNameToSymbolMap.get(name);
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
    return new SymbolMapping({ entries: [...filtered, entry] }, this.dutyNameToSymbolMap);
  }

  /** 記号を削除する */
  removeEntry(symbol: string): SymbolMapping {
    return new SymbolMapping({
      entries: this.state.entries.filter((e) => e.symbol !== symbol),
    }, this.dutyNameToSymbolMap);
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
    }, this.dutyNameToSymbolMap);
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

// ========== 複数希望の区切り ==========

/** カンマ・or・ｏｒ で区切って各 shortName を返す。区切れなければ空配列 */
function splitMultiWish(text: string): string[] {
  // カンマ区切り（半角・全角）
  if (text.includes(",") || text.includes("，")) {
    return text.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
  }
  // or / ｏｒ 区切り（旧形式の互換）
  if (/(?:or|ｏｒ)/.test(text)) {
    return text.split(/or|ｏｒ/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

// ========== DutyTypeSet からの自動生成 ==========

/** DutyType の id から希望オプションキーを作る。行政版の希望は全部この形式。セルの dayOffReason は name で持つ */
export const dutyWishKey = (dutyTypeId: string): string => `duty:${dutyTypeId}`;

/**
 * DutyType 1つから SymbolEntryPlain を生成する。
 * optionKey は在席/不在を問わず `duty:<id>` で統一する。
 */
function entryFromDutyType(dt: DutyType): SymbolEntryPlain {
  const timeNote = dt.timeRangeLabel ? `（${dt.timeRangeLabel}）` : "";
  return {
    symbol: dt.shortName,
    interpretation: {
      kind: "wish",
      options: [{ optionKey: dutyWishKey(dt.id), preference: "want" }],
    },
    label: `${dt.name}${timeNote}`,
  };
}

/**
 * DutyTypeSet から SymbolEntryPlain[] を自動生成する。
 * 各 DutyType の shortName が記号になり、aliases があればそれも同じ解釈で追加する。
 */
export function buildSymbolEntriesFromDutyTypeSet(
  set: DutyTypeSet,
): SymbolEntryPlain[] {
  const entries: SymbolEntryPlain[] = [];
  for (const dt of set.types) {
    const primary = entryFromDutyType(dt);
    entries.push(primary);
    for (const alias of dt.aliases) {
      entries.push({ ...primary, symbol: alias });
    }
  }
  return entries;
}

/**
 * DutyTypeSet から SymbolMapping を生成する。
 * 各 DutyType の shortName が記号になる。カンマ/or 区切りの複数希望は
 * interpret が自動で分割するので、組み合わせエントリの事前登録は不要。
 * extraEntries には確定休み（週か代）など DutyType の希望では表せないものだけ渡す。
 */
export function buildSymbolMappingFromDutyTypeSet(
  set: DutyTypeSet,
  extraEntries: readonly SymbolEntryPlain[] = [],
): SymbolMapping {
  const nameToSymbol = new Map<string, string>();
  for (const dt of set.types) {
    nameToSymbol.set(dt.name, dt.shortName);
  }
  return new SymbolMapping(
    { entries: [...buildSymbolEntriesFromDutyTypeSet(set), ...extraEntries] },
    nameToSymbol,
  );
}

// ========== 行政版のデフォルト ==========

/**
 * DutyTypeSet からは導出できない追加エントリ。
 * 組み合わせ希望（①or②）は interpret のカンマ/or 区切り解釈で自動処理されるため、
 * ここには確定休みなど DutyType の希望では表せないエントリだけを置く。
 */
export const GOVERNMENT_EXTRA_SYMBOL_ENTRIES: readonly SymbolEntryPlain[] = [
  {
    symbol: "週か代",
    interpretation: { kind: "confirmed-day-off", reason: "weekly" },
    label: "週休または代休",
  },
];

/**
 * 行政版のデフォルト SymbolMapping。
 * createGovernmentDutyTypeSet のプリセットから自動生成し、追加エントリを足す。
 */
import { createGovernmentDutyTypeSet } from "../schedule/DutyTypeSet.js";

export const GOVERNMENT_SYMBOL_MAPPING = buildSymbolMappingFromDutyTypeSet(
  createGovernmentDutyTypeSet("_symbol-mapping"),
  GOVERNMENT_EXTRA_SYMBOL_ENTRIES,
);

// ========== 病院版のデフォルト ==========

import { createHospitalDutyTypeSet } from "../schedule/DutyTypeSet.js";

export const HOSPITAL_SYMBOL_MAPPING = buildSymbolMappingFromDutyTypeSet(
  createHospitalDutyTypeSet("_symbol-mapping"),
);
