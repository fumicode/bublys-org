/**
 * @vitest-environment node
 *
 * 生成した図が**ソースと食い違っていないか**を見張る。
 *
 * 図をソースから起こすことにしたのは、手で書いた宣言だとモデルを直したときに
 * 図だけが黙って古いまま残るから。ところが生成物をコミットする以上、
 * **生成し直し忘れれば結局同じことが起きる**。だからここで機械に見張らせる。
 *
 * 落ちたら生成し直すこと:
 *   npm --workspace @bublys-org/model-graph run build
 *   node bublys-libs/model-graph/dist/lib/extract/cli.js \
 *     --source   hospital-shiftonton-bubly/hospital-shiftonton-model/src/lib \
 *     --registry hospital-shiftonton-bubly/hospital-shiftonton-libs/src/objects/hospitalObjects.tsx \
 *     --out      hospital-shiftonton-bubly/hospital-shiftonton-libs/src/model-graph/modelGraph.generated.ts
 *
 * jsdom ではなく node 環境で走らせる（fs と TypeScript のコンパイラ API を使うため）。
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  extractModelGraph,
  extractRegistry,
  renderGeneratedModule,
} from "@bublys-org/model-graph/extract";

const REPO = join(__dirname, "../../../..");
const SOURCE = join(REPO, "hospital-shiftonton-bubly/hospital-shiftonton-model/src/lib");
const REGISTRY = join(
  REPO,
  "hospital-shiftonton-bubly/hospital-shiftonton-libs/src/objects/hospitalObjects.tsx"
);
const GENERATED = join(__dirname, "modelGraph.generated.ts");
const DISPLAY_ROOT = "hospital-shiftonton-bubly/hospital-shiftonton-model/src/lib";

function regenerate() {
  const info = extractRegistry(REGISTRY, "HOSPITAL_OBJECTS");
  return renderGeneratedModule(
    extractModelGraph({
      sourceRoot: SOURCE,
      displayRoot: DISPLAY_ROOT,
      aggregateTypes: info.aggregateClasses,
      typeAliases: info.aliases,
    })
  );
}

describe("モデル図の生成物", () => {
  it("★ ソースと食い違っていない（食い違ったら生成し直す）", () => {
    // Windows の checkout（core.autocrlf=true）では生成物が CRLF になるので、改行を揃えて比べる
    const committed = readFileSync(GENERATED, "utf-8").replace(/\r\n/g, "\n");
    expect(regenerate()).toBe(committed);
    // TypeScript のコンパイラでソースを読み直すので重い（単独で約 5 秒）。
    // 既定の 5 秒では、他のプロジェクトと並列で流したときに時間切れになる
  }, 30_000);

  it("記述子の登録が、そのまま集約の根になっている", () => {
    const info = extractRegistry(REGISTRY, "HOSPITAL_OBJECTS");
    // 登録名とクラス名がずれている型があること自体が、別名の仕組みが要る理由
    expect(info.aliases["Schedule"]).toBe("MonthlyStaffSchedule");
    expect(info.aggregateClasses).toContain("Staff");
  });
});
