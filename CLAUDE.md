# CLAUDE.md

このファイルは、このリポジトリでコードを扱う際にClaude Code (claude.ai/code) にガイダンスを提供します。

## 開発コマンド

**メイン開発:**
```bash
npx nx dev bublys-os              # メインアプリのNext.js devサーバーを起動
npx nx build bublys-os            # 本番ビルド
npx nx test bublys-os             # アプリのテスト（Vitest）を実行
npx nx lint bublys-os             # ESLintを実行
```

**テスト:**
```bash
npx nx test <project-name>        # 特定プロジェクトのテストを実行
npx nx test <project-name> --testFile=<filename>  # 単一テストファイルを実行
npx nx test --watch               # ウォッチモードでテストを実行
```

**プロジェクト管理:**
```bash
npx nx show project bublys-os     # 利用可能なターゲット/コマンドを表示
npx nx graph                      # プロジェクトの依存関係を可視化
npx nx list                       # インストール済みのNxプラグインをリスト表示
```

**新規コード生成:**
```bash
npx nx g @nx/next:app <name>      # 新しいNext.jsアプリを生成
npx nx g @nx/react:lib <name>     # 新しいReactライブラリを生成
npx nx g @nx/js:lib <name>        # 新しいTypeScriptライブラリを生成
```

**Nx規約:**
- 新しいライブラリやアプリの作成には必ず上記のNxジェネレーターコマンドを使用すること。手動でディレクトリやpackage.jsonを作成しない
- Nxターゲット設定は `project.json` を使わず、`package.json` の `"nx"` キーにまとめる
- アプリの `dev` ターゲットには必ず `"dependsOn": ["^dev"]` と `"continuous": true` を設定し、依存ライブラリが自動でビルドされるようにする
- 例:
  ```json
  "nx": {
    "targets": {
      "dev": {
        "dependsOn": ["^dev"],
        "continuous": true
      }
    }
  }
  ```

## 設計哲学

**シンプルなルールで自然な動作を実現する**

機能を実装する際は、イベントハンドラごとに個別の処理を書くのではなく、言語化しやすいシンプルなルールに基づいて動作が自然と行われるようにすることを目指す。

例：「レイヤーが変わったらフォーカスを解除する」というルールを設定すれば、popChild時に親バブルが奥に移動した際、明示的なイベント処理なしに自然とフォーカスが解除される。

**実装前の議論を重視する**

新しい機能や動作を実装する前に、どのようなルールに基づくべきかを議論し、納得した上で実装する。これにより、一貫性のある予測可能な動作を実現できる。

## アーキテクチャ概要

このリポジトリはNxモノレポで、React + Next.js + Redux Toolkitを使用したアプリケーションです。ドメイン駆動設計（DDD）の3層アーキテクチャを採用しています。

### モノレポ構造

- **apps/bublys-os**: メインのNext.js 15アプリケーション
- **apps/calculator**: 独立した電卓アプリ
- **apps/memo**: 独立したメモアプリ
- **bublys-libs/**: コアライブラリ (state-management, bubbles-ui, bubbles-ui-state,
  world-line-graph, model-graph, object-types)
  - **object-types**: 型ごとの名乗り（名前・アイコン・名前の解き方・掴んで運ぶときの型・
    どこに開くか・同じものかの見分け方）を覚えておく所。いちばん下に置いてあるので、
    `bubbles-ui` も `domain-registry` も一方通行で取りに来られる
  - **bubble-mandara / bubble-mandara-ui / bubble-mandara-feature**: 曼荼羅UI（開発中）。
    どの泡も 3×3 の 9 マスを持ち、テンキーで視点を送る。ルールは
    [docs/bubble-space-prototype/v8-mandara/RULES.md](docs/bubble-space-prototype/v8-mandara/RULES.md)。
    動かすには `npx nx dev bublys-os` → http://localhost:4000/mandara
- **memo-libs/**: メモ専用ライブラリ (memo-state, memo-feature, memo-model)

### 状態管理 (Redux Toolkit)

**ストア設定:** `bublys-libs/state-management/src/lib/store.ts`

Reduxストアは以下を統合しています:
- `counter`: シンプルなカウンター状態
- `bubbles`: 正規化されたバブルUI状態（プロセスはレイヤー、エンティティは個別のバブル）
- `worldLine`: オブジェクトごとのバージョン履歴（後述）
- `environment`: ランタイム環境状態
- `memo`: IDごとのメモエンティティ
- `comments`: URL に付けたコメント（OS の機能。後述）

**Redux Persist:**
- localStorageへの永続化を設定
- `bubbles`と`environment`スライスは永続化から除外
- `PersistGate`を使用して、再水和が完了するまでレンダリングを遅延

**型付きフック:** 常にこれらを使用してください（生のReduxフックの代わりに）:
- `useAppDispatch()` - 型付きディスパッチ
- `useAppSelector()` - 型付きセレクター
- `useAppStore()` - 型付きストアアクセス

**リスナーミドルウェア:**
`bublys-libs/bubbles-ui-state`に配置され、Redux Toolkitの`createListenerMiddleware`を使用して複雑なクロススライス副作用を実装しています。

### 世界線システム（実験的機能）

世界線システムは、アプリケーション状態のタイムトラベル・バージョン管理を可能にする実験的な機能です。

**配置場所:**
- `bublys-libs/world-line-graph` — 現行の汎用ライブラリ。DAG（`WorldLineGraph`）と
  内容アドレスのストア（CAS）、スコープ、覗くためのインスペクタ（2D / 3D）が入っている
- `apps/bublys-os/app/world-line/` — 初期の実装例（Counter / Memo / WorldLine）

**ドキュメント:**
- [docs/world-line-graph-design.md](docs/world-line-graph-design.md) — ドメインモデルとメモリ構成
- [docs/world-line-viewer.md](docs/world-line-viewer.md) — インスペクタの読み方と、バブリからの拡張

### URL に付けるもの（右クリックの 8 方向メニュー・コメント）

OS の機能。バブリは何も書かない。ルールは 4 つ:

1. **`data-url` を名乗っている場所は、右クリックで 8 方向のメニューが出る。** 入れ子ならいちばん内側。
   どれにも入っていなければ、包んでいるバブル（`data-bubble-url`）。文字を打つ場所・文字を選んでいるとき・
   Shift+右クリックはブラウザの標準メニュー（`bubbles-ui/src/lib/url-menu/`）
2. **コメントは「場所」ではなく「URL」に付く。** 同じ URL が 2 か所に出ていれば両方に見える。
   空にして離れたら剥がれる（`UrlComment` / `comments` スライス。localStorage に残る）
3. **コメントは付箋。「たたんでいる（印だけ）」か「開いている（貼ってある）」かのどちらか。**
   開閉もコメントが持つ（保存される。開け閉めでは時刻は進まない）。開いた付箋はその場で書ける。
   印を押すと開き、付箋の右上の折り返しでたたむ。URL・日時・ボタンは載せない
4. **付箋を貼れるのは、貼り場所を持つ所だけ。** 貼り場所は名乗る側（ObjectView・バブル・勤務表のセル）が
   `<CommentMark url>` を箱の中に置くだけで出来る（左上だけ角張った紙が、箱の右上の角から右下へ出る）。
   右クリックの「コメント」も貼り場所のある所にだけ出る

- メニューの席は `registerUrlMenuItem` で埋める（いまは右＝コメントだけ）。何を付けるかを選べるようにする布石
- **選ぶのは向き。** メニューを開いたあと、席のある向きへマウスを動かすとその席が光り、席の縁まで動かすと選ばれる
  （右クリック → 右へ動かす ＝ コメント）。席を押しても選べる。閉じるのは、もう 1 回押す・もう 1 回右クリック・Esc・ホイール
- **名乗るだけで何も開かない場所**（勤務表のセルなど）は `addressOnlyUrlProps(url)` で名乗る。
  `data-url` の上で押すとバブルはフォーカスを譲る（子を開く要素のため）ので、開かない場所はそれを避ける

### モデルのクラス図（`bublys-libs/model-graph`）

ドメインモデルの構造を、**TypeScript のソースそのものから**起こして図にする。
手で書いた宣言だとモデルを直したときに図だけが古いまま残るので、ソースを唯一の出所にし、
生成物が古くなったら落ちるテストで追従を保証している。
世界線での所属（live / pinned / external）だけは記述子から実行時に重ねる。

- [docs/model-class-diagram.md](docs/model-class-diagram.md) — 図の読み方・生成し直し方・拡張

**注意:** この機能は現在開発中であり、仕様が変更される可能性があります。

### コンポーネント構成（ドメイン駆動設計）

機能は3層DDD構造に従います:

```
feature-name/
  ├─ domain/     # ドメインモデル、ビジネスロジック、型（React/Redux不要）
  ├─ ui/         # 純粋なプレゼンテーショナルReactコンポーネント
  └─ feature/    # オーケストレーション、状態コネクター、プロバイダー
```

**依存関係の向き:**
```
domain (依存なし)
  ↑
  ui (domainに依存)
  ↑
feature (domain + ui + Reduxに依存)
```

**例:**
- `apps/bublys-os/app/world-line/Counter/` - 3層DDD構造の実装例
- `apps/bublys-os/app/bubble-ui/` - 複雑なバブルUIシステム

**ガイドライン:**
- **ドメイン層**: 純粋なTypeScript、不変データ構造（他の層に依存しない）
  - **重要**: ドメインオブジェクトの状態は`state`オブジェクトを介して管理する
  - 例: `constructor(readonly state: { field1: string; field2: number })`
  - **`state`が持つ子はインスタンス**にする。plain（`〜State`）を直接持たない（後述）
  - ReactもReduxもインポートしない
- **UI層**: プレゼンテーショナルReactコンポーネント（ドメイン層のみに依存）
  - コンテキストを消費してドメインモデルを表示
  - 直接的なReduxアクセスなし
- **フィーチャー層**: オーケストレーション層（ドメイン層とUI層の両方に依存）
  - Redux統合、副作用、コンテキストプロバイダー
  - ドメインモデルとRedux状態を橋渡し

### 主要なアーキテクチャパターン

1. **設計による不変性:**
   - ドメインクラスは更新時に新しいインスタンスを返す
   - 状態は`state`オブジェクトを介して管理し、イミュータブルに扱う
   - 例: `new MyFeature({ ...this.state, field: newValue })`

2. **`state`はドメインの形であって、保存形ではない（重要）:**
   - **集約が持つ子はインスタンスで持つ。** `state`に plain（`〜State`）を並べない
     ```typescript
     // NG: 子を plain で持つ（保存の都合がドメインの形を決めている）
     type GroupState = { id: string; members: MemberState[] };

     // OK: 子はインスタンス。保存形は別に定義する
     type GroupState  = { id: string; members: Member[] };
     type GroupPlain  = { id: string; members: MemberPlain[] };   // シリアライズ用
     ```
   - **plain 化は「記録する1箇所」でやる。** 集約に`toPlain()` / `static fromPlain()`を生やし、
     世界線やスライスへ渡すところだけが呼ぶ
   - 「`state`が完全 plain なら codec を書かなくて済む」は**ドメインの形を決める理由にならない**。
     codec の一手間を惜しんで plain を持つと、保存形がドメインに染み出す
   - 副産物としてクラス図も正しくなる（`members: Member[]`と出る。plain だと union の
     型エイリアスが共通フィールドしか読めず、関連が図から消える）

3. **ジェネリック型パラメータ:**
   - ドメインモデルはジェネリック型を活用して柔軟性を持たせる
   - serialize/deserialize関数がドメインモデルとRedux JSONを橋渡し

4. **プロバイダーパターン:**
   - フィーチャー層がコンポーネントをラップし、Contextを提供
   - UIコンポーネントはフックを通じてドメインロジックにアクセス
   - Redux実装からコンポーネントを分離

5. **リスナーミドルウェアによる副作用管理:**
   - `bubbles-ui-state`でクロススライスインタラクションに使用
   - 複数の状態スライスにまたがる非同期操作を処理

6. **Reduxスライスは集約のリポジトリに徹する（重要）:**
   - スライスの役割は集約（ドメインオブジェクト）の**保存・取得だけ**。
     reducerは `setList` / `add` / `update`（集約丸ごとをIDで置換）/ `remove(id)` のような
     永続化操作のみを持つ
   - **ドメインのビジネスロジック（集約に属するメソッド）は集約オブジェクトに生やす**。
     reducerの中に集約内部のロジックを書かない
   - 更新の流れ：feature層が「セレクタで集約を取得 → 集約のメソッドを呼んで新インスタンスを得る
     → `toPlain()` でplain化 → リポジトリreducer（`update`）で保存」する
   - 例（NG → OK）:
     ```typescript
     // NG: スライスに集約のロジック（setCell）を書く
     setCell: (state, { payload }) => {
       const s = SchedulingTable.fromPlain(state.list[i]);
       state.list[i] = s.assignShift(...).toPlain();  // ← ロジックがスライスに漏れている
     }

     // OK: 集約にメソッドを生やし、スライスは保存のみ
     // 集約: schedule.setCell(staffId, day, to) が新インスタンスを返す
     updateSchedule: (state, { payload }) => {          // リポジトリの save 相当
       const i = state.list.findIndex(s => s.id === payload.id);
       if (i >= 0) state.list[i] = payload;
     }
     // feature: dispatch(updateSchedule(schedule.setCell(...).toPlain()))
     ```

### 技術スタック

**コア:**
- React 19.0.0
- Next.js 15.2.4 (App Router)
- Redux Toolkit 2.9.0 with Redux Persist 6.0.0
- TypeScript 5.9.2
- Styled Components 5.3.6

**ビルドツール:**
- Nx 21.5.3 (モノレポ管理)
- SWC (高速コンパイル)
- Node 24.x, npm 10.x (package.jsonのenginesを参照)

**テスト:**
- Vitest 4（全プロジェクト。テストの設定は各プロジェクトの `vite.config.*` の `test`）
- @testing-library/react 16.1.0

### 基本的なデータフロー

1. ユーザーがUIコンポーネントで操作
2. コンポーネントがドメインモデルの更新メソッドを呼び出す
3. 新しいドメインインスタンスが作成される（不変性）
4. フィーチャー層がReduxアクションをディスパッチ
5. Redux storeが更新される
6. redux-persistを通じてlocalStorageに状態を永続化
7. コンポーネントが再レンダリングされる

### 重要な実装ファイル

**Redux設定:**
- `bublys-libs/state-management/src/lib/store.ts` - Reduxストアのセットアップ
- `bublys-libs/state-management/src/lib/slices/` - 各機能のReduxスライス

**アプリセットアップ:**
- `apps/bublys-os/app/StoreProvider.tsx` - Redux Provider + PersistGate

**実装例:**
- `apps/bublys-os/app/world-line/Counter/` - 3層DDD構造の実装例
- `apps/bublys-os/app/bubble-ui/` - 複雑な機能の実装例

### 従うべき一般的なパターン

1. **常に型付きフックを使用:**
   ```typescript
   const dispatch = useAppDispatch();  // useDispatch()ではなく
   const state = useAppSelector(selectSomething);  // useSelector()ではなく
   ```

2. **ドメインモデルは不変である必要がある（stateオブジェクトを介して状態を管理）:**
   ```typescript
   class Counter {
     constructor(readonly state: { count: number }) {}
     increment(): Counter {
       return new Counter({ count: this.state.count + 1 });  // 新しいインスタンスを返す
     }
   }
   ```

3. **テストファイルはソースと同じ場所に配置:**
   - `*.test.ts`または`*.spec.ts`を実装ファイルの隣に配置
   - 例: `memo-slice.ts`の隣に`memo-slice.test.ts`

## 残課題（world-line-graphブランチ）

1. **conversation-metaのinstanceof問題**: plain objectなので`instanceof`解決が使えず、`scope.addObject("conversation-meta", ...)` と型文字列指定が残っている。専用クラスを作るか別の解決策が必要。

2. **bubbleRouteのdomain-registry統合**: bubbleRouteの登録はまだ`BubbleRouteRegistry.registerRoutes()`で個別に行っている。domain-registryに統合して「BublyApp定義1箇所で全部」（A案方向）にするのが次のステップ。
