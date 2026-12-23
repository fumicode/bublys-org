/**
 * 「ファイルに入れる世界線スコープ」の定義。
 *
 * bublys-os では 1 つの store を全バブリで共有するので、`worldLineGraph.graphs` には
 * 他バブリ（メモ・CSV インポータ等）のスコープや、バブル配置の `root` スコープも並ぶ。
 * このバブリの書類として意味があるのは次の 3 種類だけ:
 *   - `hospital`            … アプリ全体の世界線（スタッフ・勤務表・希望・制約）
 *   - `Schedule:<id>`    … 勤務表ごとのローカル世界線（試行錯誤の履歴・分岐）
 *   - `LeaveWallet:<staffId>` … おやすみ財布ごとの世界線（残高の変わった経緯）
 *
 * `root`（バブルの配置）は書類の中身ではなく「見ている人の作業環境」なので含めない。
 * 他人のファイルを開いた瞬間に自分のウィンドウ配置が吹き飛ぶのは書類の振る舞いではない。
 */
import { APP_SCOPE_ID, localScopeId } from "../objects/commit.js";
import { LEAVE_WALLET_TYPE, SCHEDULE_TYPE } from "../objects/hospitalObjects.js";

/** 勤務表ごとのローカル世界線スコープIDの接頭辞（例 `Schedule:`） */
const SCHEDULE_SCOPE_PREFIX = localScopeId(SCHEDULE_TYPE, "");
/** おやすみ財布ごとの世界線スコープIDの接頭辞 */
const LEAVE_WALLET_SCOPE_PREFIX = localScopeId(LEAVE_WALLET_TYPE, "");

/** このスコープはファイルに保存・復元する対象か */
export function isDocumentScope(scopeId: string): boolean {
  return (
    scopeId === APP_SCOPE_ID ||
    scopeId.startsWith(SCHEDULE_SCOPE_PREFIX) ||
    scopeId.startsWith(LEAVE_WALLET_SCOPE_PREFIX)
  );
}
