/**
 * **人が日常で扱う時間を、そのままの形で持つ lib。**（純粋 TypeScript。React も Redux も使わない）
 *
 * `Date` は特定の瞬間をミリ秒で言う。人の言い方はそうとは限らない ── 「2026年12月」
 * 「6時」「3時間ぐらい」「22時から翌日の5時まで」。それを 1 つのタイムスタンプに
 * 押し込まず、粒度・位置・区間・長さ・曖昧さを別々のものとして持つ。
 *
 * 入口は README（`toki-bubly/CLAUDE.md`）。前提（タイムゾーン無し・半開区間・ISO 週）は
 * `civil.ts` と各クラスの註に書いてある。
 */
export * from './lib/granularity.js';
export * from './lib/TemporalValue.js';
export * from './lib/Duration.js';
export * from './lib/Instant.js';
export * from './lib/TimeSpan.js';
export * from './lib/TimeOfDay.js';
export * from './lib/uncertainty.js';
export * from './lib/plain.js';
export * from './lib/notation.js';
export * from './lib/readJapanese.js';
