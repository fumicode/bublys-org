// Object type registration (副作用)
import "./object-type-registration.js";

// World-line graph 初期化（副作用）
import "./world-line/init.js";

// このバブリのスライス注入（副作用）
import "./slice/init.js";

// オブジェクト記述子フレームワーク + リポジトリ + このバブリのオブジェクト定義
export * from "./objects/framework.js";
export * from "./objects/repository.js";
export * from "./objects/world.js";
export * from "./objects/migrateLegacyScopes.js";
export * from "./objects/migrateLegacyReports.js";
export * from "./objects/migrateLegacyTypeNames.js";
export * from "./objects/shiftontonObjects.js";
// 例データ（デプロイの形態に合わせて選ぶ）
export { sampleItemsFor, sampleScheduleIdFor } from "./objects/seed.js";
// 世界での立場（固定メンバーか）を答える純粋なクエリ。世界線ビューが使う。
export * from "./objects/worldLineViewQueries.js";

// Domain models (re-exported from @bublys-org/shiftonton-model)
export * from './domain/index.js';

// UI components
export * from './ui/index.js';

// Application layer (import/export, persistence)
export * from './application/import-export/index.js';

// Feature components
export * from './feature/index.js';

// Redux slices
export * from './slice/index.js';

// 勤務表ファイル（世界線ごとローカルファイルへ保存・読み込み）
export * from './world-file/index.js';

// モデルのクラス図（ソースから生成した構造 ＋ 記述子の所属）
export * from './model-graph/index.js';

// Sample data
export * from './data/index.js';
