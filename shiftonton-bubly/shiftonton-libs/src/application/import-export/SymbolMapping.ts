/**
 * SymbolMapping — 記号↔ドメイン概念の変換テーブル
 *
 * Excelの勤務表で使われる記号（「週」「年」「B」「①」など）と、
 * ドメインの概念（DAY_OFF・シフト希望のオプションキー）を対応づける。
 *
 * 行政版では AttendanceKindSet から自動生成する（buildSymbolMappingFromAttendanceKindSet）。
 * 個別の AttendanceKind からは導出できない曖昧希望（①ｏｒ②）や確定休み（週か代）は
 * extraEntries として追加する。
 *
 * state は SymbolEntryPlain[] で、子を持たない平坦な構造なので state がそのまま plain を兼ねる。
 * 不変。更新メソッドは新しいインスタンスを返す。
 */

import type { ShiftWishPreference, AttendanceKindSet, AttendanceKind } from "@bublys-org/shiftonton-model";

// ========== 記号の解釈結果 ==========

/**
 * 記号を解釈した結果。3種類:
 *   - confirmed-day-off: 確定した休み（週休・祝日）→ ShiftAssignment に DAY_OFF
 *   - wish: 希望 → StaffPeriodShiftWish に入れる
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
    const trimmed = symbol.trim();

    // 完全一致
    const exact = this.bySymbol.get(trimmed)?.interpretation;
    if (exact) return exact;

    // カンマ・or・か 区切りで複数の shortName を並べた希望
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

  /** 空欄か */
  isEmpty(symbol: string): boolean {
    return symbol.trim() === "" || this.interpret(symbol)?.kind === "empty";
  }

  /** ドメインの値から記号へ逆引き（エクスポート用）。見つからなければ undefined */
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

// ========== 複数希望の区切り ==========

/** カンマ・or・ｏｒ・か で区切って各 shortName を返す。区切れなければ空配列 */
function splitMultiWish(text: string): string[] {
  // カンマ区切り（半角・全角）
  if (text.includes(",") || text.includes("，")) {
    return text.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
  }
  // or / ｏｒ 区切り
  if (/(?:or|ｏｒ)/.test(text)) {
    return text.split(/or|ｏｒ/).map((s) => s.trim()).filter(Boolean);
  }
  // 「か」区切り（日本語の「AかB」）
  if (text.includes("か")) {
    return text.split("か").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

// ========== AttendanceKindSet からの自動生成 ==========

/**
 * AttendanceKind から希望オプションキーを作る。
 * category で分岐: work → `work:<id>`, dayOff/leave → `day-off:<id>`（指すのは id）
 */
export function wishKeyForAttendanceKind(kind: AttendanceKind): string {
  return kind.category === "work"
    ? `work:${kind.id}`
    : `day-off:${kind.id}`;
}

function entryFromAttendanceKind(kind: AttendanceKind): SymbolEntryPlain {
  const timeNote = kind.timeRangeLabel ? `（${kind.timeRangeLabel}）` : "";
  return {
    symbol: kind.shortName,
    interpretation: {
      kind: "wish",
      options: [
        { optionKey: wishKeyForAttendanceKind(kind), preference: "want" },
      ],
    },
    label: `${kind.name}${timeNote}`,
  };
}

export function buildSymbolEntriesFromAttendanceKindSet(
  set: AttendanceKindSet,
): SymbolEntryPlain[] {
  const entries: SymbolEntryPlain[] = [];
  for (const kind of set.kinds) {
    const primary = entryFromAttendanceKind(kind);
    entries.push(primary);
    for (const alias of kind.aliases) {
      entries.push({ ...primary, symbol: alias });
    }
  }
  return entries;
}

export function buildSymbolMappingFromAttendanceKindSet(
  set: AttendanceKindSet,
  extraEntries: readonly SymbolEntryPlain[] = [],
): SymbolMapping {
  return new SymbolMapping({
    entries: [
      ...buildSymbolEntriesFromAttendanceKindSet(set),
      ...extraEntries,
    ],
  });
}

// ========== 行政版のデフォルト ==========

import { createGovernmentAttendanceKindSet, createHospitalAttendanceKindSet } from "@bublys-org/shiftonton-model";

/** 行政版のデフォルト SymbolMapping。AttendanceKindSet から自動生成する */
export const GOVERNMENT_SYMBOL_MAPPING =
  buildSymbolMappingFromAttendanceKindSet(
    createGovernmentAttendanceKindSet("_symbol-mapping"),
  );

// ========== 病院版のデフォルト ==========

/** 病院版のデフォルト SymbolMapping。AttendanceKindSet から自動生成する */
export const HOSPITAL_SYMBOL_MAPPING =
  buildSymbolMappingFromAttendanceKindSet(
    createHospitalAttendanceKindSet("_symbol-mapping"),
  );
