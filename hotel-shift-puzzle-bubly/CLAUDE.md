# hotel-shift-puzzle-bubly — 開発者ガイド

shift-puzzle-bubly を複製して中身を空にした **ブランクテンプレート**。
ここからドメインモデル（まずは `Staff`）を作り込んでいく。

> 注: ドメイン固有のモデル・UI・feature・バブルルートは全て削除済み。
> 3層 DDD の骨格と bubly 登録の配線、スライス自動注入・世界線初期化の仕組みだけが残っている。

---

## モノレポ構造

```
hotel-shift-puzzle-bubly/
  hotel-shift-puzzle-model/   # ドメイン層（純粋 TypeScript、外部依存なし）
  hotel-shift-puzzle-libs/    # 機能・UI 層（React + Redux）
  hotel-shift-puzzle-app/     # アプリ層（バブルルート登録、エントリーポイント）
  hotel-shift-puzzle-electron/# デスクトップ版（EXE）。app の dist/ をネットにつながない窓で開くだけ（README 参照）
```

> デスクトップ版はオリジン（`app://shiftonton`）とデータのフォルダが Web 版と違う。
> **その識別子は一度配ったら変えない**（変えると勤務表が見えなくなる）。

### 依存方向

```
hotel-shift-puzzle-model（依存なし）
    ↑
hotel-shift-puzzle-libs（model + bubbles-ui + state-management + world-line-graph）
    ↑
hotel-shift-puzzle-app（libs + bubbles-ui + state-management）
```

---

## 現在のファイル構成（空の骨格）

```
hotel-shift-puzzle-model/src/
  index.ts                     # lib/index を再エクスポート
  lib/index.ts                 # ← ドメインモデルをここに追加（export {} のみ）

hotel-shift-puzzle-libs/src/
  index.ts                     # 各バレル + 副作用 import をまとめる
  object-type-registration.ts  # ObjectView 用の型登録（空）
  domain/index.ts              # model を再エクスポート
  ui/index.ts                  # プレゼンテーショナル component（空）
  feature/index.ts             # Redux 接続 component（空）
  slice/index.ts               # Redux スライス（空）
  data/index.ts                # サンプルデータ（空）
  world-line/init.ts           # initWorldLineGraph() のみ（汎用世界線初期化）

hotel-shift-puzzle-app/src/
  main.tsx                     # React エントリー
  app/app.tsx                  # BublyStoreProvider + BublyApp（menuItems 空）
  bubly.ts                     # スタンドアロン bubly 登録（routes/menu 空）
  registration/bubbleRoutes.tsx# バブルルート定義（空配列）
```

---

## 設計ルール（維持すべき方針）

- **ドメインクラスは不変**。更新メソッドは `new MyClass({ ...this.state, field })` を返す
- **状態は `state` オブジェクトを介して管理**する
  ```typescript
  class Staff {
    constructor(readonly state: StaffState) {}
    rename(name: string): Staff {
      return new Staff({ ...this.state, name });
    }
  }
  ```
- **`state` はドメインの形であって、保存形ではない**。集約が持つ子は**インスタンスで持つ**。
  plain（`〜State`）を並べない
  ```typescript
  // NG: 子を plain で持つ（記述子の codec を書かずに済ませたい、という保存の都合）
  type WorkingStaffGroupState = { id: string; members: WorkingStaffMemberState[] };

  // OK: 子はインスタンス。保存形（`〜Plain`）を別に定義し、toPlain/fromPlain で橋渡し
  type WorkingStaffGroupState = { id: string; members: WorkingStaffMember[] };
  type WorkingStaffGroupPlain = { id: string; members: WorkingStaffMemberPlain[] };
  ```
  - plain 化は**記録する1箇所**でやる。記述子に `serialize` を書き、そこだけが `toPlain()` を呼ぶ
    （`Schedule` / `WorkingStaffGroup` がその形）
  - 既定の「state 規約」（`toJSON: o => o.state`）が使えるのは、子を持たない集約だけ。
    **codec の一手間を惜しんで plain を持つと、保存形がドメインに染み出す**
  - 副産物としてクラス図も正しくなる（`members: WorkingStaffMember[]` と出る）
  - 子を持つ集約は全部この形になっている：`Schedule` / `WorkingStaffGroup` /
    `WorkShiftSet` / `ConstraintSet`
  - **例外は worker 境界を越える DTO**（`CellCandidateEvaluation` / `ScheduleRepair` /
    `CandidateRequest`）。structured clone で渡すので plain でなければならない。
    渡す直前に `toPlain()` する
- **層の依存方向を守る**：domain ← ui ← feature。ui は Redux を直接触らない
- スライスは `slice.injectInto(rootReducer)` を副作用で実行し、bublys-os の store に自動注入される
- **Reduxスライスは集約のリポジトリに徹する**：スライスは集約の保存・取得のみ
  （`setList` / `add` / `update`（IDで丸ごと置換）/ `remove(id)`）。
  ドメインのビジネスロジックは集約オブジェクトのメソッドに生やし、reducer には書かない。
  更新は feature 層で「集約をセレクタで取得 → 集約のメソッドで新インスタンス → `toPlain()`
  → `update` reducer で保存」する。
  例: `dispatch(updateSchedule(schedule.setCell(staffId, day, to).toPlain()))`
  （`setCell` は `SchedulingTable` のメソッド。スライスに `setCell` を書かない）
- **バブル URL スキームは app 層に置く**（オブジェクトの正規 URL も含む）。
  libs（domain/ui/feature）に `hotel-shift-puzzle/...` の URL 文字列を書かない。
  - ルート/サブビューの URL ビルダーは `registration/bubbleUrls.ts` に定義し、route の
    pattern（`bubbleRoutes.tsx`）と隣り合わせる。feature へは props で注入する
  - オブジェクトの正規 URL（Staff/Schedule 等）も app から `registerObjectUrl(type, …)`
    で登録する（記述子 `defineObjects` の `url` は使わない）。`url` は型固有の属性ではなく
    routing 束縛なので app の関心事。`getId`/`serialize` 等の intrinsic な側面だけ libs に残す
  - UI 側は `ObjectView` に URL を渡すだけ。展開・data-url・openBubble・opener 解決は
    ObjectView に一任する（自前で UrledPlace＋openBubble を組まない）
---

## 世界線スコープ：所属・誕生・読み先

このバブリのルールは3つだけ。分岐を増やさないこと。

1. **オブジェクトの住所は1つ。** 所属は型の宣言（記述子の `membership`）だけで決まり、
   読み・保存・削除が同じ解決式を共有する。
2. **世界の誕生は1回・1ノード。** 持ち主と固定メンバーの**参照**を同じ grow に混ぜて起点に置く。
   値は読まない（CAS から追い出されていても焼き付けが欠けないため）。
3. **読みは世界線を進めない。** レンダー・effect の経路は絶対に grow しない。

### メンバーの3分類（`objects/framework.tsx` の `Membership`）

| 分類 | 意味 | 例 |
|---|---|---|
| `live` | その世界で**変化する**。編集でノードが増え、時間移動で戻る | Schedule / WorkingStaffGroup / WorkShiftSet(勤務表用) / ConstraintSet(勤務表用) |
| `pinned` | 世界の**誕生時に焼き付けられ、以後動かない**。グローバル側の変更・削除は自動では波及しない | Staff |
| `external`（既定） | 世界に属さず、**世界の中から読んでも常にグローバル** | ScheduleReservationInfo / ConfirmedSchedule（確定版）/ StaffPeriodShiftWish / StaffProfileDictionary |

```typescript
Staff:    { membership: { kind: "pinned" } }
Schedule: {
  membership: { kind: "live", homeScope: (id) => localScopeId(SCHEDULE_TYPE, id) },
  scope: { pinTypes: [STAFF_TYPE] },   // この世界が生まれるとき誰を連れてくるか
}
```

- **宣言は両側に要る**。メンバー側の `membership` が「私はどう読まれるか」、
  オーナー側の `scope.pinTypes` が「誕生時に誰を連れるか」。pinned はメンバー側だけでは
  「どのスコープへ焼くか」を言えない。
- `homeScope` の引数は **obj ではなく id**。`removeObject(type, id)` はオブジェクトを
  手に持たずに呼ばれるので、obj を要求すると削除だけ住所を解決できない。
  全 live 型で id はスコープの持ち主 ID に等しい（勤務表用の `ConstraintSet.id` は `scheduleId`）。

### 読み先（`objects/world.tsx` の `readScopeOf`）

「どの世界にいるか」（`World` / `ScheduleWorld` の Context）と「その型はどう属すか」（`membership`）の
積で決まる。だから `useObjects(type)` の呼び出し側は型しか書かない。

```typescript
if (membershipOf(type).kind === "external") return APP;   // 常にグローバル
if (!world.born) return APP;              // 誕生していない世界は存在しない（安全網）
if (live && homeScope(id) === undefined) return APP;  // その id は本籍を持たない
return world.scopeId;                     // いま居る世界。参照が無ければ「無い」
```

**書き（`homeScopeOf`）と同じ (type, id) で解く。** 型だけで解くと、勤務帯セットのように
id で本籍が変わる型（グローバル固定IDのときは本籍なし）を世界の中から読んだときに
「その世界には居ない」＝ undefined になる。相方に「無ければ既定を作って保存」があると、
そのままグローバルのテンプレートを空で上書きする経路になる。

**存在の判定も同じスコープで行う**（`absentInReadScope` / `useIsAbsent`）。
読み先と判定先が違うと、過去のノードへ時間移動したときに「読み込み中です」が
永久に解けず、そのノードからは二度と編集できない（実際に踏んだ）。

**「その世界に無ければグローバルを見る」という ref 単位のフォールバックを入れてはいけない。**
起点より前のノードへ戻ったときに、そこにグローバルの最新値が現れてしまう。
`born` は**スコープ単位**なので安全（誕生前の世界には時間移動もできない）。

バブルルートは全てトップレベルで個別に Provider に包まれる（親子にならない）ので、
勤務表に属するバブルは自分で `<ScheduleWorld scheduleId={...}>` を張る（`feature/ScheduleWorld.tsx`）。

### 誕生（`objects/commit.ts` の `ensureWorldBorn`）

- 世界を作る場所は**この1関数だけ**。`saveObject` / `saveLocalBundle` / `commitCandidates` は
  全部これを通る。誕生が部分的だと、起点に載っていない型が時間移動で戻らない（#110）。
- 勤務表を作る＝その世界が生まれる。`feature/createSchedule.ts` が1 grow で
  勤務表・勤務帯セット・制約セット・勤務スタッフ群・固定メンバーをまとめて起点に置く。
  `repo.save` を複数回呼ぶと1回目で世界が生まれてしまい、起点が欠ける。
- 例データ投入・ファイル読み込みの直後は `bornWorldsOf(store, items)` で世界をまとめて誕生させる。

### 「読めない」と「無い」を分ける（`isAbsentInScope`）

メモリ上の CAS は 300 件で頭打ちなので、値が読めない理由は「本当に無い」と
「追い出された」の2つある。**既定値を作って保存してよいのは前者だけ。**
後者でやると中身のあるオブジェクトを空で上書きする（＝見ているだけでデータが壊れる）。
判定は必ず参照（グラフ）で行う。参照は追い出されない。
`useObjectsPending()` は「いま状態が揃っていない」を返すので、
「無ければ作る」effect はこれで待つこと。

### 時間移動

読みもその世界からなので、**`scope.moveTo(nodeId)` だけで画面が変わる**。
以前あった restore（ローカルの状態をアプリ全体スコープへ書き戻す橋渡し）は撤去した。
世界線ビューは共通の `WorldLineScopeView`（既定 `onSelectNode` ＋ `moveToSiblingBranch`）を
そのまま使う。囲碁など他のバブリと同じ形。

### 世界線に載せるのはドメインの状態だけ

世界の同一性は、そのノードに載っている**全オブジェクトのハッシュ**で決まる。同じ状態に
戻したら新しい世界を作らず既存の世界へ戻る（打ち消しスナップ）のは、これが一致するから。

**編集のたびに必ず変わるもの（時刻入りの操作ログなど）を同じノードに載せてはいけない。**
中身を元に戻しても世界全体のハッシュが二度と一致せず、世界線が伸び続ける。
以前は操作履歴（`ScheduleEditLog`）を勤務表と同じノードに積んでいて、セルを A→B→A と
戻しても元の世界へ戻れなかった（#137 / #155）。操作履歴は撤去した（#154）。
`objects/scopeGrowth.test.ts` が「A→B→A で元のノードへ戻る」を見張る。

撤去した型の参照は、古い世界線にそのまま残る（読まれないだけで害は無い）。
世界線3Dビューはそれを「立場が分からない」（`null`）と描く。

### 世界線ビューアに答える（`objects/worldLineViewQueries.ts`）

世界線ビューア（`docs/world-line-viewer.md`）は汎用ライブラリなので、`Staff` も
`Membership` も `APP_SCOPE_ID` も知らない。このバブリの規約は**純粋なクエリ2本**で答える。

```typescript
hotelNestedScope(ref, currentScopeId)  // この参照はどの世界に属すか（本籍がそのまま答え）
hotelCellRole(ref, currentScopeId)     // その世界でどういう立場か: live / pinned / external / null
```

- **対になる2つは同じファイルに置く。** 片方だけ app 層にあると、規約を直すときに
  片方を直し忘れる。app 層（`bubbleRoutes.tsx`）は名前を渡すだけ。
- **どちらも読むだけ。** ストアにも CAS にも触らないので module トップレベルの `const` に
  でき、ビューアの `useMemo` の依存が毎レンダー変わってレイアウトを作り直す事故が起きない。
- **`null` は「分からない／該当しない」。** グローバル台帳は「世界」ではない（誕生も
  焼き付けも無い）ので、そこでは全部 `null`。ここを `live` に倒すと、図が
  「全部この世界のもの」と断言してしまう。
- 立場の語彙は `Membership`（`live` / `pinned` / `external`）と**揃えてある**。
  ライブラリ側の `CellRole` も同じ3語。

### 古い形式の世界線の作り直し（`objects/migrateLegacyScopes.ts`）

固定メンバーを入れる前に生まれた世界線を、空に戻して誕生し直す。
**「固定メンバーが載っていない」だけでは旧形式の証拠にならない。** 名簿が空のときに
作った世界も、正しく生まれたうえで0件になる。決め手は**生まれた時刻**で、焼き付ける
べきものが世界の誕生より前から台帳にあったときだけ旧形式とみなす。
取り違えると試行錯誤の履歴が黙って消えるので、迷ったら触らない側に倒す。

### モデルのクラス図（`src/model-graph/`）

このバブリのモデルの構造を図にするバブル（`hotel-shift-puzzle/model-class-diagram`）。
読み方と生成し直し方は `docs/model-class-diagram.md`。

- 構造（クラス・フィールド・メソッド・つながり）は **TypeScript のソースから生成**する。
  `modelGraph.generated.ts` は**手で編集しない**。モデルか記述子を直したら生成し直す。
  忘れると `modelGraph.staleness.test.ts` が落ちる
- 世界線での所属（live / pinned / external）だけは**記述子から実行時に**重ねる。
  型からは分からないので、知っている側（記述子）に聞く
- 登録されていないクラス（集約の中の部品）には所属を描かない。
  「所属が無い」のではなく「所属という概念の対象ではない」ので、`external` と読ませたら嘘になる
- **焼き付けメンバー（Staff）は、枠の外と中の両方に描く。** 外の台帳にも居るので、
  片方にしか描くとどちらかが嘘になる。同じものだと分かる点線で結ぶ

### グローバル台帳（`APP_SCOPE_ID = "hotel"`）

`saveObject` は本籍のローカル世界線に加えて**必ずここにも書く**。ここは
「全世界の最新値インデックス」で、勤務表一覧やスタッフ詳細のような
**世界をまたぐ問い合わせ**がこれを読む。時間移動はしない（常に最新）。

**`removeObject` も同じ住所へ届く。** 保存が両方へ書くなら削除も両方へ書く。台帳にだけ
墓標を置くと、消したはずのオブジェクトが自分の世界では生き続け、そこで1回編集すると
台帳へ書き戻されて**復活する**（実際に踏んだ。`objects/addressSymmetry.test.ts` が見張る）。
固定メンバー（pinned）は本籍を持たないので台帳だけが動く。これは仕様どおりで、
「グローバルの名簿から消しても、焼き付けた世界からは消えない」がまさに固定の意味。

---

- **グローバル型を origin スコープへ取り込むパターン**（テンプレート → 世界線独自コピー）：
  「グローバルにもテンプレートがあり、新しい origin（勤務表など＝世界線の起点）が作られるとき、
  グローバルのものをその origin のスコープ内へコピーして独自版にする」よくある形。
  **固定メンバー（pinned）とは別物**。こちらは **id を差し替えて別オブジェクトにする**
  （勤務表ごとの独自セット）。pinned は同じオブジェクトの参照をそのまま焼き付ける
  （スタッフは勤務表ごとに別人にはならない）。
  - 取り込む型は、id が origin 用のときだけ origin のローカル世界線へ束ねるよう `homeScope` を
    宣言する（グローバル固定IDのときは `undefined`）。例（`objects/hotelObjects.tsx` の `WorkShiftSet`）:
    `homeScope: (id) => id === GLOBAL_WORKSHIFT_SET_ID ? undefined : localScopeId(SCHEDULE_TYPE, id)`
  - グローバルのテンプレートは固定ID（例 `"global"`）で1つ持ち、専用バブルで編集する。
  - origin 作成時に **`adoptGlobalValue(store, TYPE, g => g.withId(originId), GLOBAL_ID)`**
    （`objects/commit.ts`）でグローバル現在値を読み、id を origin 用へ差し替えた値を得る。
    **これは保存しない。** 得た値は `ensureWorldBorn` の seed に混ぜて、持ち主・固定メンバーと
    一緒に**1ノードで**起点に置く（`feature/createSchedule.ts` がその形）。
    ここで `saveObject` を先に呼ぶと1回目の保存で世界が生まれてしまい、起点が欠ける
    （「世界の誕生は1回・1ノード」に反する）。
  - 集約側には id を差し替えつつ中身（子の id 等）を保つコピー用メソッド（例 `WorkShiftSet.withId`）を
    生やす。ドメインは新規 id を採番しない（採番は feature 層）。
  - 例: 勤務帯は `WorkShiftSet`（勤務帯の集約）1つにまとめ、グローバル（id=`global`）と
    勤務表ごと（id=scheduleId）の2通りで存在する。勤務表は勤務帯を `workShiftIds` で持たず、
    自分の `WorkShiftSet` を唯一の真実とする。
  - **制約セット（`ConstraintSet`）も同じ形**。責任者ルール＋連勤上限・月の最低休日・
    1日の休み上限・可能勤務帯チェック・希望チェック・貢献度優先を1つにまとめ、グローバル（`hotel-shift-puzzle/constraints`
    バブルで編集）と勤務表ごとの2通りで存在する。勤務表は `constraintSetId` で指す。
    ただし**責任者の担当者はグローバルでは決めない** —— 担当者は名簿のスタッフを指し、
    名簿は勤務表が生まれるときに焼き付く（固定メンバー）ので、誰が担うかは勤務表ごとの話。
    グローバルで決めるのは「どんな役割があるか（名前・担当勤務帯・最低人数）」まで。

---

## 勤務表は「期」で区切る（`schedule/SchedulePeriod.ts`）

勤務表の範囲は月ではなく**期**が決める（#234）。ホテルは暦月、行政は日曜起点の4週で区切る。

| 期 | 起点日 | 長さ | 呼び方 |
|---|---|---|---|
| 暦月の期（`CalendarMonthPeriod`） | 毎月1日 | その月の日数 | 2026年6月 |
| 4週の期（`FourWeekPeriod`） | 店舗の起算日から4週ずつ数えた日 | 28日 | 2026/6/7〜7/4 |

- **期は起点日で見分ける**（種類＋起点日が同じなら同じ期）
- **前の期とは、自分の起点日の前日で終わる期。** 引き継ぐ確定版（`ConfirmedSchedule.precedingIdFor`）・
  前の末尾（`PrecedingPeriodTail.directlyPrecedes`）は、全部この関係で引く。`year*12+month` のような
  月の引き算を書かない。引き継ぎ元が何の期かは、勤務表の `period.previous()` が答える
- **確定版は店舗×期で1つ。** ID は `店舗:期のキー`（`ConfirmedSchedule.idFor`）。暦月の期のキーは `2026-06`
  なので、ホテルの確定版の ID は期を入れる前と同じ。4週の期は `four-week:2026-06-07`
- **期を「何月か」に換算しない。** 暦の月で数えたいもの（超過勤務の月上限など）は、稼働日が持つ暦の年月で
  日を集める。`WorkingDay` は暦の日付のまま
- 稼働日は `schedule.workingDays()`（＝`period.days()`）。勤務表も制約も期の種類を知らない
- **保存形は1箇所で書き分ける**（`periodFieldsOf` / `periodFromFields`）。暦月の期は期を入れる前と同じ
  `year`/`month` で書き、それ以外の期だけが `period` を書く。だからホテルの勤務表・確定版は内容ハッシュが
  変わらず、打ち消しスナップが効き続ける（`objects/periodHash.test.ts` が見張る）
- 振り返りの日別の帯は「期の何日目か」で並べる（`ui/review/dayStrip.ts`）。暦月の期ならそれが日付
- **希望も期ごとに集める**（`StaffPeriodShiftWish` は期を持つ）。ID は `staffId:期のキー` で、暦月の期は
  期を入れる前と同じ ID・保存形（`year`/`month`）。希望を出す期は「勤務表がある期」（`periodsWithSchedule`）。
  勤務表は `wishesOfPeriod`（`feature/shiftWishMonths.ts`）1箇所で、自分の期と同じ期の希望を引く
- 希望のバブルの URL は期のキーで作る（`shift-wishes/2026-06`・`shift-wishes/four-week:2026-06-07`）。
  期を入れる前の `shift-wishes/2026/6` も、保存済みのバブル配置に残っているので開けるようにしてある
  （app の `periodOfWishParams`）。期のキーから期へは `SchedulePeriod.fromKey`
- **期にかかわる言葉は期の種類が決める**（`SchedulePeriod.words`：「月／期」「前月／前の期」「翌月／次の期」）。
  画面・制約の文・休みの理由はこれを通す。期を持たない所（グローバルの制約セット）は、どちらにも通じる言い方にする

---

## 店舗と形態（`store/`）——勤務表の外のデータ

> **勤務表の外のデータ（店舗・形態・区切り方・起算日）は、勤務表を作るときに読むだけ。
> 勤務表の中のデータ（制約・勤務帯・名簿）は、勤務表が生まれるときに写し取って持つ。**

どちらも、できた勤務表は外の変更で動かない。勤務表は自分の期を持つので、店舗の区切り方や
起算日をあとで変えても、すでにある勤務表の期は変わらない（#234）。

| 概念 | コード | 持つもの |
|---|---|---|
| 店舗 | `Store` | 名前・形態・期の決め方。世界線では external（勤務表の世界に焼き付けない） |
| 形態 | `StoreFormat` | コードで定義する（利用者は編集しない）。区切り方の既定・起算日の初期値・言葉（「店舗」→「課」） |
| 期の決め方 | `PeriodRule` | 暦月（`CalendarMonthRule`）か4週（`FourWeekRule`）。`periodsAround` が勤務表を作るときの選択肢を出す |
| 起算日 | `FourWeekRule.anchor` | どの日でもよい（曜日は縛らない）。行政の初期値は今日を含む週の日曜 |

- **区切り方は店舗の設定。形態は既定値を決めるだけ。** 形態を変えても期の決め方はそのまま
- **形態は勤務表の外のことだけを持つ。** 最低休日などの既定値は勤務表の中のデータなので持たない（#225）
- **店舗が見つからない storeId は、ホテル形態・暦月の店舗として読む**（`Store.resolve`）。勤務表には何も書き足さない。
  見つからない理由は2つあり、名前だけが違う。見分けは参照で行う（削除は墓標として残る。`useRemovedIds`）
  - 一度も記録していない（店舗を入れる前の `"store-1"` など）… 名前は ID のまま（`Store.fallback`）
  - 削除した … 名前は「（削除された店舗）」（`Store.removed`）。勤務表を作るときの選択肢には出さない
- **勤務表が使っている店舗は、削除の前に確認を取る。** 削除しても勤務表は消えない（上の「削除した」になる）
- 勤務表を作れる店舗は `feature/storesForNewSchedule.ts` の1箇所で決める（記録された店舗＋勤務表が指すのに
  記録の無い店舗。どちらも無ければ `"store-1"`）。期の選択肢は店舗の区切り方が出す
- **storeId は人に見せない。見せるのは店舗の名前。** 店舗の ID は採番した UUID なので、画面に店舗を出すところは
  `feature/useStore.ts`（`Store.resolve`）で引いて `name` を出す
- 「今日」は feature 層が作って渡す（`feature/today.ts`）。ドメインは時計を読まない
- **組織にかかわる言葉は形態が決める**（`StoreFormat.storeNoun`：「店舗／課」）。デプロイの形態が1つなら
  その言葉、混ざるなら「店舗」（`StoreFormat.nounFor`）
- **既定の形態と選べる形態はデプロイが決める**（app の `registration/storeFormats.ts`）。環境変数
  `VITE_SHIFT_FORMATS` に形態の ID を並べ、先頭が既定（未設定はホテルだけ＝公開中のホテル版）。
  行政版（`government`）にはホテルの形態を出さない。ホテルの区切り方は暦月だけ（4週はホテル版に出さない）。
  行政版の作り方は `docs/shift-puzzle/government-deploy.md`
- ホテルを選べないデプロイ（行政版）では、勤務表を作れる店舗に既定の `"store-1"` を出さない。先に課を作る

---

## 勤務表の行は「勤務スタッフ群」が決める

勤務表はスタッフを直接持たない。間に **勤務スタッフ群（`WorkingStaffGroup`）** が入る。

```
勤務表 ──workingStaffGroupId──▶ 勤務スタッフ群 ──▶ 勤務スタッフメンバー（行1つ）
                                                    ├ staffId          : 誰か（名簿の人も臨時の人もこれで指す）
                                                    ├ staff?           : 臨時の人だけが抱える実体
                                                    └ allowedShiftIds? : 入れる勤務帯（省略＝どこでも入れる）
```

- **名簿（`Staff`）は pinned、群は live。** 名簿は世界の誕生で焼き付いて動かない。
  「誰が働くか」はその世界の中で変わるので、群は親 Schedule の世界線に相乗りする（case B）。
  id は `scheduleId`（＝`workingStaffGroupId` の既定値）。
- **臨時の人の実体はメンバーの中にしか居ない。** `Staff` を新しく作るとグローバルの名簿に
  載ってしまうので、臨時の人はメンバーが値として抱える。だから時間移動で一緒に現れ／消える。
- **見分けるルールは1つ：「実体を抱えていれば臨時の人」**（`WorkingStaffMember.isTemporary`）。
  `origin: "roster" | "temporary"` のような別の印は持たない。持つと実体の有無と印の2箇所が
  真実になり、いつか食い違う。
- 同一性は常に `staffId`。抱えた実体の `id` はそれで被せ直すので、ずれた記録が入ってきても
  行が分裂しない。
- **可能勤務帯（誰がどの勤務帯に入れるか）もメンバーが持つ。**「誰が働くか」と「その人が
  どこに入れるか」は同じ1つの参加の話なので、別の集約に分けない（`ScheduleAvailability`
  という別集約だったものを畳んだ）。
  - **省略＝まだ絞っていない＝どの勤務帯にも入れる。** 空配列（どこにも入れない）とは違う。
    入ったばかりの人に全勤務帯を書き込んで回らなくていいし、勤務帯が増えても既定で入れる
  - 絞っている人にだけ勤務帯を足すのが `allowShiftForAll`（勤務帯を1つ増やしたとき）
  - **可能勤務帯は制約として扱う（#216）。** ルールは「入れない勤務帯は、入れたら違反になる値」
    （`AllowedShiftConstraint`、scope は `cell`）。値の範囲として候補を絞る別の仕組みは持たず、
    判断を制約1箇所にまとめる。現場のヒアリングで「シフト作成の前に決めて、従うのは暗黙の
    了解」という前提が崩れたため（#67 では値の範囲として扱っていた）
    - セル・日別バブル・キーボード入力・貼り付けのどれでも、入れない勤務帯を選べる／入れられる。
      入れたら違反として出る。**入力の口で可能勤務帯を見てはじかない**（はじくと判断が2箇所になる）
    - 勤務割当のドロップダウンは、選択肢を「それを入れたときのセルの姿」で描く（後述「セルの見た目は
      1つの部品で描く」）。選択肢は消さず、並びもハイライトの初期位置（先頭）も変えない
    - `scheduleConstraintsOf` のリストに入るだけで、赤線・違反バブル・自動シフトが揃って守る
      （後述「自動シフトが置けるのは、候補集合に載る値だけ」）。自動シフトの `isAvailable` は
      希望の×／○だけを見て、可能勤務帯を名指ししない
    - 候補集合では「入れると新しい違反が出る値」として落ちるので、確定提案はそのまま出る。
      詰みの修復案には「入れない勤務帯に入れれば埋まる（代償：可能勤務帯違反）」が出る
    - すでに入れない勤務帯が入っているセルは違反として出るだけで、他のセルの候補は止めない
      （候補集合が見るのは新しく出る違反だけ）
    - 制約セットの `checkAllowedShift`（既定は入）で入／切できる。制約バーの「可能勤務帯」チップが
      その切り替え口。勤務スタッフ群がまだ無い勤務表では足さない
    - 判定は `allowedShiftIdsOf` で引く（`isAllowed` は群に居ない人に `false` を返すので使わない）。
      絞っていない人・群に居ない人は判定しない
    - 可能勤務帯だけが変わっても勤務表のセルは変わらないので、群が変わったら候補を全計算し直す
  - 編集口は**勤務スタッフバブル1つ**。可能勤務帯バブルは畳んだ（チェック欄も、列＝勤務帯
    セットの追加・改名・削除も、そちらへ移した）
- メンバーは型（`WorkingStaffMember`）にし、群は**そのインスタンスを**持つ。
  union の型エイリアスや plain のままだと、クラス図の抽出器が共通のフィールドしか読めず、
  `staffId`／`staff` が図に出ない（＝名簿の人は指す・臨時の人は抱える、という肝心の違いが
  図から消える）。保存形は `toPlain()` / `fromPlain()` と記述子の `serialize` が担う。
- 群を持たない勤務表（この集約より前に作られたもの）は、これまで通り
  「この世界に居るスタッフ全員」が行になる。**編集しようとした瞬間に**その顔ぶれから群ができる
  （読みの経路では作らない）。

### 顔ぶれが変わると連れて動くもの（`feature/membershipChange.ts`）

1回の変更で複数の集約が動く。**同じ1ノードに載せる**こと（別々だと、その間のノードへ
時間移動したときに中途半端な世界が現れる＝#110 と同じ事故）。

| 変化 | 連れて動くもの | 載せないとどうなるか |
|---|---|---|
| 人が入る | 無し（可能勤務帯は群の中。絞っていない人はどこでも入れる） | — |
| 人が外れる | 勤務表からその人の割当を消す（`clearStaff`） | 表に居ない人をフッターの集計が数え続ける |
| 人が外れる | 責任者候補から外す（`ConstraintSet.removeStaff`） | どう埋めても満たせない日ができる |

組み立ては純粋関数 `buildMembershipChange`（React も store も通さない＝テストで固定できる）、
記録は `recordMembershipEdit`（`saveLocalBundle` で1ノード）。

---

## 部署は独立したもの。スタッフは id で指す（`staff/Department.ts`）

> **スタッフは部署を id で指す。部署の名前は部署が持つ。**

だから部署の名前を直すと、そこに所属する全員の表示が変わる。スタッフが指せる部署は1つなので、
所属は排他（2つの部署に同時には居られない）。排他は別の制約としては書かない ── 持てる id が1つ、で決まる。

- **部署の名前は、どこでも部署から引く**（`ui/departments.tsx` の `useDepartmentLookup` / `DepartmentName`）。
  部署の id は人に見せない（店舗と同じ）。値を用意するのは `feature/DepartmentsScope`。
  app の `withObjects` が全ルートを包むので、どのバブルでも同じ引き方になる
- **部署は世界に属さない（external）。** 名簿のスタッフは勤務表の世界に焼き付くが、部署の名前は焼き付けない。
  名前を直せば、すでにある勤務表でも同じ名前で読める。
  **所属そのものはスタッフが持つので、名簿で所属を変えても、すでにある勤務表の所属は動かない**
  （名簿が焼き付いているため。動くのは部署の名前だけ）
- **部署を独立させる前の名前は、そのまま id として読む。** そのころスタッフは部署の名前を持っていた。
  スタッフの保存形（キー `department`）も値も変えないので、焼き付いた名簿も内容ハッシュも動かない。
  記録の無い id は「名前が id のまま」の部署として読み（`Department.fallback`。`Store.fallback` と同じ）、
  名前を直したときに初めて記録される。読んだだけでは保存しない。データの移し替えは無い
- 選べる部署は、記録された部署＋名簿のスタッフが指す記録の無い部署（`Department.listFor`）
- 削除できるのは、名簿で誰も所属していない部署だけ。焼き付いた名簿が指していた場合は「（削除された部署）」と出る
- 編集口は「部署と所属」バブル（`hotel-shift-puzzle/departments`。`DepartmentBoard` / `DepartmentBoardView`）。
  行＝スタッフ、列＝部署のラジオボタンで、1行で選べるのは1つ。部署の名前は見出しのダブルクリックで直す。
  勤務表を部署別に並べたときの見出しも、同じ部品（`EditableDepartmentName`）でダブルクリックして直せる
- スタッフ詳細・名簿の新規作成・臨時の人の入力は、部署を文字で打たずに選ぶ（`DepartmentSelect`）
- 言葉は「部署」。コードは `Department`。「グループ」は勤務スタッフ群（`WorkingStaffGroup`）と紛れるので使わない

---

## 人に絵文字タグを付ける（#236）

Discord のリアクションのように、人に **絵文字タグ**（Unicode 1文字 + 任意のラベル）を
いくつでもペタペタ貼れるようにする。分類や辞書は置かず、フリーフォームで付ける。

### 言葉

| 言葉 | 意味 | 型 |
|---|---|---|
| 絵文字タグ | 人に付ける Unicode 1文字＋任意のラベル | `EmojiTag` |

### モデル

```typescript
type EmojiTag = { emoji: string; label?: string }
// Staff.tags: EmojiTag[]
// 順序あり（並び順 = 表示順）、重複なし（同じ emoji は1つだけ）
```

- 事前登録不要。人を選んで、好きな絵文字を付けるだけ
- ラベルは任意。付ければツールチップなどで意味を補足できる
- 属性は他から持ってくることも可能にする（将来の拡張点。今は実装しない）

### 表示

- 名前の横に絵文字を並べる（勤務表・名簿の名前の横はどこも同じ）
- 組み込みの表示（リーダーバッジ・休みの形アイコン）は従来通り別の仕組みで描く。絵文字タグとは独立に並ぶ
- ★（前月から引き継いだがんばり）は計算で出るものなので、タグの外

### 編集

- **スタッフ詳細バブルで直接編集する**。個別のスタッフを開いて、絵文字タグを追加・削除できる
- 勤務表ごとのオーバーライドは今はしない（店舗レベルの値だけ）
- まとめて編集する専用画面は、必要になったら足す（YAGNI）

---

## セルの見た目は1つの部品で描く（シンボル辞書）

同じ意味には、どこでも同じ色・形を使う（Symbol Driven Software Design）。記号が繰り返し出ることで、
記号そのものが概念として覚えられる。

- **意味と記号の対応は `ui/schedule-grid/cellSymbols.ts` が唯一の出所。** 新しい表現を足す前に、
  そこにある記号で言えないかを考える。言えない新しい意味なら、辞書に足してから使う
  - 赤は「制約に反している」だけ、破線の枠は「唯一の提案」（候補集合がその値1つに絞られた）だけ、
    斜線の地は「詰み」だけに使う。候補が2つ以上残っているときは破線を使わない
- **セルの見た目は `CellFace` 1つで描く**（スタイルは `cellFaceStyles`）。勤務表のセル
  （`ScheduleDataCell` が操作だけ足す）と、勤務割当のドロップダウンの選択肢が同じ部品を使う。
  ドロップダウンは Popper で body 直下に出るので、styled の中に `cellFaceStyles` を差し込む
- **選択肢は「それを入れたときのセルの姿」。** `previewCellValues` で入れたあとの盤面を求め、
  このセルにかかる違反をそのまま描く（勤務表のセルに出る印と一致する。`optionFaceOf`）。
  「新しく出る違反」だけで描くと、すでに可能勤務帯違反のセルで別の入れない帯を選んでも、
  違反の種類・人・日が同じなので印が出ない。セルに印の出ない日単位の違反（責任者・休み上限）は、
  新しく出るものだけを添える。選択肢には違反の短い要約（`ConstraintViolation.summary`）だけを出し、
  違反の文（`message`）はホバーに任せる。要約はルール名（早責・予責…）だけにせず、どうなっているのかが
  読める言葉にする（例: 「早責が不在」「予責が1/2人」「6連勤（上限5）」「入れない勤務帯」）
- 違反の印の形の振り分けは `violationMarkPlacement.ts` の1箇所（勤務表は `violationMarksOf`、
  1セルだけ描くときは `cellFaceMarksOf`）。希望の食い違いは印ではなく希望の円が受け持つ
- **勤務と休みを併せ持つセルは上下の段**（上＝勤務、下＝休み。色も略号も1つのときと同じ）。行の高さは変えない
- 日別バブル（`ScheduleDayView`）はまだ自前で描いている。`CellFace` へ寄せるのが次の段

## セルの中身は勤怠予定（勤務と休みを併せ持てる）

午前休などは「勤務＋休暇」として1つのセルに入る。

- **セルの中身を表示する・書き換える・写すときは `AttendanceSlot`**（`CellChange.to` / `CellPaste.to` /
  `CopiedCell.slot` / `recordSetCell(s)` / `CellFace` の `slot`）。`ShiftCell` は「1つの値」で、候補・提案・選択肢・
  自動シフトだけが使う。`slotOfCell` で勤怠予定に移る。`statusOf` は畳んだ値なので、描く・写すのに使わない
  （併せ持つ休みが黙って消える）
- **入れ方は2つだけ。「これだけにする」と「足す・外す」。** クリック・Enter・打って確定は今までどおり
  「これだけ」。選択肢の「＋」「−」と Alt+Enter は、いまの中身に足し、入っていればそれだけを外す
  （`merge` / `without`）。勤務は1つなので、足すと替わる。範囲では、全セルに入っているときだけ外す。
  Delete は両方消す
- コピーの文字は「A+AM年」「7+休」と `+` でつなぐ。貼り付けも同じ形を読む
- 数え方：勤務があれば出勤。集計は入っている区分それぞれの寄与を足す（A＋AM年休 = 年休 0.5）。
  希望は入っているもののどれとも比べ、種別なしの「休み」の希望は丸1日の休みだけが叶える

## 自動シフトが置けるのは、候補集合に載る値だけ

「完成案を作る」「必要人数を埋める」「希望を叶える」の各ステップは、セルに値を置くたびに
**「置いても、勤務表の制約に新しい違反が出ないか」**を見る（`schedule/autoShiftStep.ts` の `canPlace`
→ `schedule/placementCheck.ts` の `introducesViolation`）。候補集合と同じ判定なので、
「候補に出ない値を自動シフトが置く」「候補に出る値を自動シフトが避ける」が起きない。

- **見る制約リストは違反表示と同じもの。** `feature/scheduleConstraints.ts` の `scheduleConstraintsOf`
  で組み、赤線・違反バブル・自動シフトの全部に渡す。別々に組むと「画面は違反と言うのに自動シフトは
  それを作る」がずれて起きる
- **ステップに制約ごとの判定を書かない。** 連勤・遅番明け・休日・希望…を名指しすると、名指しし忘れた
  制約だけが自動シフトから漏れる（実際に遅番明けが漏れていた＝#161）。制約を足したら、リストに
  入るだけで自動シフトも守る
- **希望より制約を優先する。** 違反になる希望は入れずに未定のまま残し、件数を結果メッセージで知らせる
- 「まだ足りない」を表す制約（責任者）は、空きを埋めても新しい違反にはならないので妨げない
- **必要人数は制約ではない。** 制約バーに出ない（＝制約として明記していない）ものは違反に数えない、
  というルールに揃えて制約リストから外した。集計行の目標として見せ、「必要人数を埋める」ステップは
  勤務表の必要人数を直接読む（`RequiredStaffingConstraint` のクラスは残してあるが、リストには入れない）
- `autoShiftLimitsOf` が渡すのは休みを**何日置くか**という目標（`minDayOff` / `maxDayOffPerDay`）で、
  守る制約ではない。連勤上限（`maxConsecutiveWorkdays`）も一緒に渡すが、これは連休型の人の
  出勤の塊を区切る長さとして使うだけで、守るのは制約リストの側

### 休みの形（分散型・連休型）

人によって休みの間隔の好みが違うので、休みの形を人ごとに持つ（`staff/DayOffStyle.ts`）。
**既定値は Staff、勤務表ごとの上書きは WorkingStaffMember。** 引くのは `feature/autoShift.ts` の
`dayOffStyleResolver` 1箇所で、自動シフトも表の印・ホバーもこれを通す（置き方と説明を食い違わせない）。
Staff は焼き付け（pinned）なので、既定値を変えても、すでにある勤務表には効かない。
そちらは勤務スタッフ（または勤務表から開いたスタッフ詳細）で上書きする。

- **分散型（既定）** … 一番長い出勤の塊の真ん中を割る。休みの隣（＝連休になる日）には、
  ほかに置ける日が無いときだけ置く。連勤上限を超える塊を割るときは隣でも割る（上限が先）。
  そのとき割った両側が上限以内に収まる日を、真ん中に近い日より先に選ぶ（確定出勤が偏った塊を
  真ん中で割ると片側に上限超えが残り、休みを1日余計に使う）
- **連休型** … ① 続けてよい日数（その人の目標 `maxRun` と連勤上限の小さい方）を超える塊は、
  まず端（休みの隣）に置いて縮める＝区切りと連休を1日で兼ねる。ただし残りの休みで長すぎる塊を
  区切りきれるときだけ。できなければ頭からその日数だけ出勤させた次の日で区切る
  ② 単発の休みの隣に足して2連休にする（3連休は狙わない）
  ③ どちらもできなければ分散型と同じく真ん中を割る。4連1休・5連1休の区別は `maxRun`
- **形は希望の一種で、制約ではない。** 連勤上限は形に関係なく守り、休みの日数は形のために増やさない
- **出勤を確定させる側も休みの形を知る。** 休みの段は確定した出勤の隙間にしか休みを置けないので、
  責任者の「選ぶ余地のある枠」（`resolveAmbiguousLeaderSlotsStep`）は、その日を出勤にしても
  休みの形が崩れにくい人から選ぶ（`schedule/restPressure.ts`）。比べる順は
  休日が足りなくなる → 休めない日の連続が続けてよい日数を超える → 連休型の連休の相方の日を取る →
  休めない日の連続の長さ。同じなら phase で順番をずらす（複数案の違い）。
  「休めない日」は出勤と、出勤の希望がある未定の日（未定をすべて休めると数えると、希望で埋まった
  週の人を余裕ありと見誤る）。一意に決まる枠（`satisfyLeaderRulesStep`）は選ぶ余地が無いので触らない
- **月でリセットしない。** 前月の確定版の末尾（`precedingTail`）とひと続きで読む。前月末からの出勤は
  月初の塊に足し、前月末日の単発の休みは1日目の連休の相方になる

**休みの理由は保存しない。** 休みのセルに触れたときの説明（`schedule/dayOffReason.ts`）は、
その休みが**いまの表で**何の役目を果たしているか（希望／外すと連勤上限を超える／連休／塊の間）を
その場で読み解く。経緯を世界線に載せると細かすぎるうえ、手で動かした休みには経緯が無い。
連休型の人の単発の休みには、**連休にできなかった理由**も同じく今の表から添える（隣の日が出勤・
出勤の希望・1日の休み上限・3連休になる・前月の確定分で塞がっている、または月の休みを区切りに
使い切った）。月全体にまとめて知らせず、その休みに触れたときだけ出す。

### 重さ

1手ごとに盤面全体をチェックすると遅すぎる（完成案3案で約2秒）。`introducesViolation` は制約の `scope`
（`affectedCells` と同じ前提）でスタッフ／日に絞った勤務表の上で前後を比べ、判定を**絞った割当の中身**
をキーに覚えておく。**scope の宣言が実態より狭いと答えが変わる**ので、新しい制約は `check()` が読む範囲を
正しく宣言すること（`placementCheck.test.ts` が「絞った判定＝盤面全体の判定」を見張る）。

---

## 勤務表は、前月の確定版から引き継いで始まる（#231）

> **勤務表は、前月の確定版から引き継いで始まる。確定版は店舗×月で1つ。**

> 暦月以外の期（4週の期など）では「月」を「期」と読み替える。確定版は店舗×期で1つ（前節「期」）。

言葉は1つの意味に1つずつ（SDSD）。画面・コードの名前とも、これで揃える。

| 言葉 | 意味 | コード |
|---|---|---|
| **確定する**（🏁） | いま見ている版を、その店舗×月の確定版にする | 勤務表の「🏁 確定する」→ `ConfirmedSchedule.confirm` |
| **確定版** | 店舗×月で1つだけの、その月の勤務表として決めた版（世界線のある1ノード） | `ConfirmedSchedule`（ID は `店舗:年-月`） |
| **振り返り** | 確定版を「その月どうだったか」の角度から見たもの（譲歩・繁忙日・貢献度） | 確定版の中身。`ReviewView` / `ConfirmedReview` |
| **前月の確定版から引き継ぐ** | 今月の勤務表が、前月の確定版の月末と貢献度を受け取って始まること。新しい名詞は作らない | `PrecedingPeriodTail`（勤務表の `precedingTail`） |
| **貢献度（★）** | 譲歩の件数×譲歩の重み＋繁忙日の出勤回数×繁忙日の重み。無理を引き受けてくれたことを称える数。UI上は★を記号として使う | `contributions` / `ContributionEntry` / `contributionOf` |

- **確定版は店舗×月で1つ。** もう一度確定すると同じ ID のまま置き換わる（別の勤務表の版でも）。
  タイトル・配慮メモ・重みは引き継ぐ。取り消しは無い（差し替えたければ別の版を確定し直す）。
  確定したノードには「11月4日版」と名前を付ける（同じ世界線で重なれば「(2)」）。いまの確定版は
  世界線の旗（節目）が示すので、名前に「確定」は使わない
- **引き継いだものは、今月の世界に焼き付く。** 写すのは月末の勤務・貢献度・由来の版（どの勤務表の
  どのノードか）。前月の確定版を後から見に行かないので、前月の重みが変わっても今月の優先順は
  黙って変わらない。前月の確定版が置き換わったり前月があとから確定したりしたら、引き継ぎ欄が
  知らせ、人が「取り込む」（`feature/precedingMonth.ts` の `pendingInheritanceOf`）。選ぶ口は無い
- **確定版を持つ勤務表は、自分の振り返りを見せる。** 勤務表の下部（書ける）と、キセキの木の
  詳細欄（読むだけ）に同じ部品で出る。振り返りのバブルは持たない。前月の振り返りは、引き継ぎ欄から
  前月の勤務表を開けば見られる
- **世界線では、確定版のノードに節目の旗を立てる**（`feature/confirmedVersion.ts` → 世界線ライブラリの
  `milestoneNodeIds`。旗の形は `world-line-graph` の `milestoneMark.ts`。`docs/world-line-viewer.md`）
- **保存上の名前は変えない。** 確定版の型名は旧名 `"ScheduleReport"`（`CONFIRMED_SCHEDULE_TYPE`）、
  制約セットの貢献度優先のキーは `useReportPriority` のまま（ドメインでは `useContributionPriority`）。世界線に
  載っている名前を変えると、参照が切れたり、同じ中身でもハッシュが変わって元の世界へ戻れなくなる。
  旧形式の完成レポート（ID が `勤務表ID:ノードID`）は起動時に店舗×月ごとに畳む
  （`objects/migrateLegacyReports.ts`。いちばん新しい確定を残す。1つでも読めなければ触らない）

---

## 日付に六曜を添える（#235）

六曜は暦バブリ（`koyomi-bubly`）が受け持つ。勤務表は日付の見出しの下と、日別のバブルの見出しに添える。

- **暦のモデルを import するのは `feature/rokuyoNote.ts` だけ。** バブリ同士をつなぐ「口」がまだ無いので
  直接引いているが、名指しはこの1箇所に閉じる（`docs/bubly-composition.md` の「まだ残っている名指し」）。
  勤務表の表示（`ScheduleGridView` の `dayNotesOf`）は「日付の注記」（`DayNote[]`）を受け取るだけで、暦を知らない
- **勤務表では見え方の切り替え**（表の左上の角の「六曜」。既定は切る。`useState` なので保存しない）。
  ドメインのデータは何も変わらない。日別のバブルは開いて読むものなので、範囲内なら常に出す
- 色はシンボル辞書（`cellSymbols.ts` の `DAY_NOTE_COLOR`）。大安＝吉日・友引・仏滅＝凶日だけ色を付ける。
  赤は違反に取ってあるので使わない（暦バブリ単体のカレンダーは暦バブリ自身の配色）
- **こよみのカレンダーに出ているものは、勤務表の日付にも全部出る**：六曜 → 祝日 → カテゴリ列 → メモ（`dayNotesOf`）。
  日の列の幅で折り返して、切らずに見せる。設定した内容は `KoyomiContext`（app が Provider を置く。保存はまだしない）で
  こよみのバブルと分け合う。Excel の「六曜・特異日等」の行は狭いので、六曜とカテゴリ列だけ（`rokuyoRowNotesOf`）
- 旧暦の表の範囲（2020〜2032年）の外は、六曜を添えない
- **bubly.js に `koyomi-model` を同梱する**（app の `vite.config.bubly.ts`）。OS は暦のモデルを持っていないので、
  外部化すると OS に読み込んだときに六曜が引けない

---

## おやすみ財布（`leave/`）——年休・代休の付与と使用

スタッフごとに、残高を数える休暇（年休・代休）をまとめて持つ集約。スタッフとは別の集約で、
**スタッフ1人に1つ**（id はスタッフの id）。勤務表の世界には属さず、**自分の世界線**
（`LeaveWallet:<staffId>`）を持つ。1ノードが1回の増減なので、世界線がそのまま残高の変わった経緯になる。

```
おやすみ財布（LeaveWallet）
  ├ 年休の残高（LeaveBalance）◆─ 休暇付与（LeaveGrant）[]   いつ・なぜ・どれだけ・いつ失効
  │                           ◆─ 休暇使用（LeaveUsage）[]   いつ・どれだけ・出どころ
  └ 代休の残高（LeaveBalance）  （同じ形）
        量は 日時間量（DayHourAmount）、日付は toki の Day、失効までの長さは toki の Duration
```

> **財布の増減は、勤務表の確定で起きる。確定前は重ねて見るだけ（保存しない）。**

- **確定版に入っている年休は、その人の財布で「使用」になる。出どころは確定版**
  （`feature/leaveFromConfirmed.ts`。「🏁 確定する」が呼ぶ）。確定版は店舗×期で1つなので、確定し直すと
  その確定版ぶんの記録がまるごと入れ替わる（二重に引かれない。年休を外して確定し直せば戻る）。
  中身が変わらない人の財布には触らず、財布の値が読めない人にも触らない（空で上書きしない）
- **どの勤怠区分が年休で何日ぶんかは、対応表1箇所で決める**（`schedule/annualLeaveUse.ts` の
  `ANNUAL_LEAVE_DAYS`。年休＝1日、AM／PM年休＝0.5日）。勤怠区分には効き目を持たせない。
  既定の勤怠区分の id で見分けるので、自分で足した区分は数えない。勤務と半日年休を併せ持つ日も 0.5 日で数える
- つないであるのは年休の使用だけ。代休の付与・使用と、確定前に重ねて見るのはまだ（手で入れる）

- **外が話す相手は財布（`LeaveWallet`）だけ。** 残高（`LeaveBalance`）は外に渡さない
  - 訊く：`balanceOn` / `holdingsOn` / `nextExpiring` / `canUse` / `shortage` / `ledger`
  - 書く：`grant` / `use` / `cancel` / `replaceFrom`。どれも新しい財布を返すだけなので、**「試す」専用の口は作らない**
    （本番と同じ口を呼んで、保存しなければ試したことになる。表に出る「試し」の行がこれ）
- 外からまとめて渡す口は `LeaveWallet.replaceFrom(出どころ, 出入り[])`。その出どころの記録をまるごと差し替えるので、
  渡し直しても二重に引かれない。中身が同じなら同じ財布を返す
- **財布の「いま」は、財布の世界線のいまの時点。** 台帳は時間移動で動かないので、財布の世界の外から
  残高を読むときは `useObjectAtHome`（スタッフ詳細）・`useObjectsAtHome`（一覧）を使う
- **残高は粒で見せる**（`LeaveHolding.grains` / `ui/LeaveGrains`）。1個＝休み1日。塗りはまだ使えるぶん、枠だけは
  使ったぶん。同じ日に消える粒をひとかたまり（持ち分＝`LeaveHolding`）にし、消えるのが近い順に左から並べる
- **主に見るのは管理者。** 入口は全員の一覧（`LeaveWalletList`）で、不足のある人 → 消えるのが近い人の順に並ぶ
  （`feature/leaveWalletOrder.ts`）。代休は数が少なく期限が近いので粒、年休は数が多いので数字
- **1人の財布の主役は、付与・使用・失効を起きた順に1本に並べた表**（`ledger`）。棒は動いた後の残高で、
  上から読むと伸び縮みがそのまま経緯になる。粒は1人の財布には載せない（載せて表を畳んだら、分かりにくくなった）。
  付与と使用はボタンを分け、ボタンに触れているあいだ、押したらどうなるかが「試し」の行として表に出る（押すまで保存しない）。
  **試しているあいだ、箱の大きさは変えない**（元の表が場所を取り、試しの表は同じ枠に重ねる）。伸びるとボタンが
  マウスの下から逃げて、試しが出たり消えたりして震える
- **期限は「使える最後の日」で言う**（失効日の前日）。失効日で「12/7 まで」と言うと1日ずれる
- 外から渡された（出どころのある）行は財布では取り消せない。直すのは出どころの側
- **持つのは付与と使用だけ。残りも不足も、そこから毎回同じ手順で出す**（`LeaveBalance.settle`）。
  付与に残りを持たせない。持つと、使用を取り消す・差し替える・試しに足す、のたびに2か所を合わせることになる
- **使用は休んだ日の早い順に、その日に使える付与のうち失効日が近いものから当てる**
- **足りなくても記録できる。** 当てきれなかったぶんは不足として出る（投げない）。確定前に
  「2時間足りない」を見せるため。入力ではじかず違反として見せる、可能勤務帯と同じ考え方
- **残高は「その日に使える付与の残り」の合計。** 失効したぶん・まだ付与されていないぶんは数えない。
  だから残高を訊くときは必ず日を渡す（`balanceOn(day)`）
- **失効日は付与日から決まる**（`LeaveBalance.validFor`）。年休と代休の違いはここだけなので、
  付与も残高も1クラス。既定は年休2年・代休8週間（市役所）。使えるのは失効日の前日まで
- **付与も使用も出どころ（`source`）を持てる。** 確定版からの記録はその確定版の id、手で入れた記録は無し
- **日時間量の1日は24時間ではない。** 「何時間を1日とみなすか」（既定8時間）を一緒に持ち、
  繰り下がり（3日 − 2時間 = 2日6時間）はこの換算で決まる。toki の `Duration` をそのまま量にしない
- **日付と長さは `@bublys-org/toki-model`**（`Day` / `Duration`）。モデル層が持つ外部依存はこれだけ。
  bubly.js には同梱する（app の `vite.config.bubly.ts`。暦のモデルと同じ理由）
- `leave/` は勤務表のほかのモデル（`WorkingDay` など）には依存しない。フォルダごと移せるようにしてある（病院版にも同じものがある）
- **まだ保存されていない財布は、空の財布として見せるだけ**（読んだだけでは保存しない）。
  最初の付与・使用で初めて保存される。型名は画面の「もの」の名前と同じ文字列なので、
  保存前でも ObjectView で開ける
- 画面は一覧が `hotel-shift-puzzle/leave-wallets`、1人分が `hotel-shift-puzzle/staffs/:staffId/leave-wallet`（`LeaveWalletPanel` / `LeaveWalletView`）。
  スタッフ詳細の「おやすみ財布」欄から開く。世界線は `…/leave-wallet/world-line`

---

## 勤務表ファイル（世界線ごとローカルファイルへ保存・読み込み）

デバッグ用のデータパターンを `src/data/*.ts` に書き足す代わりに、アプリ上で作った状態を
そのままファイルに保存し、開き直せるようにしたもの。実装は `libs/src/world-file/`。

- **形式**: JSON（`.hsp.json`）。中身は `{ format, formatVersion, savedAt, note, graphs, cas }`。
  `graphs` は スコープID → 世界線グラフ、`cas` は ハッシュ → 状態データ。
  エディタで開いて 1 箇所だけ書き換えて読み直す・git で差分を見る、という使い方ができる。
- **入れる範囲**: `hotel` スコープと `Schedule:<id>` スコープの**履歴・分岐すべて**。
  `root`（バブル配置）と他バブリのスコープは入れない（`world-file/documentScopes.ts`）。
- **コメントも入れる**（OS の機能。`comments`）。入れるのは `hotel-shift-puzzle/` で始まる URL のものだけ
  （URL の頭は app 層の `HOTEL_URL_PREFIX` を `WorldFilePanel` へ渡す）。世界線には載せない ── 勤務表の中身ではなく
  書類に添える付箋なので、書いても世界は進まない。開く・白紙・例データでは一緒に置き換わる。
  勤務表のセルは `schedules/:scheduleId/staffs/:staffId/days/:dayKey` を名乗る（開くバブルは無い）
- **読み込みは全置き換え**。ファイルに無いスコープは空グラフで上書きする。
  `deleteScope` は使わない（キーごと消すと `useCasScope` の initialObjects 経路で
  新しい世界が生えうるため）。
- **CAS の本体は Redux ではない**。Redux の `cas` は 300 件で間引かれ、溢れた分は
  IndexedDB にだけ残る。だから保存時は IndexedDB から取り直し（`collectWorldFile`）、
  読み込み時は先に IndexedDB へ書いてから Redux に載せる（`applyWorldFile`）。
- **dispatch 順は CAS → グラフ、かつ await をまたがない**。逆にすると
  「全オブジェクトが消えた世界」が 1 フレーム観測される。
- **例データは、世界が空のときだけ起動時に入る**（`feature/useSampleWhenEmpty.ts`。初めて来た人に
  空のページを見せないため）。1度でも触った人の世界は上書きしない。入れ直したいときはファイルバブルの
  「例データ読み込み」で入れる（全置き換え。足し込みだと今の状態しだいで結果が変わり、
  「このパターンを再現する」用途に使えない）。
- **例データはデプロイの既定の形態に合わせる**（`objects/seed.ts` の `sampleItemsFor` / `sampleScheduleIdFor`）。
  `VITE_SHIFT_FORMATS` の並びの先頭から見て、例データを持つ最初の形態のものを使う。ホテルは作成途中の 8 月、
  行政は組み込みの Excel テンプレート（`feature/governmentTemplateData.ts`）から読んだ 4 週・19 人
  （`data/sampleGovernment.ts`。手で写した表は持たない）。テンプレートに無いリーダー（A・B とも 2 人必要）・相性 2 組・平日の希望は例データ側で足す。A・B のグループは部署として例データ側で足す（名簿の前半が A、後半が B）。例データの無い形態は空で始まり、「例データ読み込み」も出さない
- **シフトコマンドの泡は、勤務表の手前に浮いて開く**（中心は勤務表の見出し行の「⚡ シフトコマンド」の口）。引けば置いた所に留まる
  （RULES.md 77）。口が無いと浮く所を失うので、狭くても畳まない。制約は表の上（8）のまま
- **集計も勤務表のまわりの泡**（曼荼羅UI）。表の下の行（勤務帯ごとの人数・休み・責任者）は「日ごとの集計」（下＝2）、
  表の右の列（休み・早番の日数、行政版は区分ごとの集計）は「人ごとの集計」（右＝6）。同じ `ScheduleGridView` を
  `part`（`table` / `days` / `staff`）で描き分けるだけで、集計の計算は 1 つ。日の列・人の行は `data-tie` で名乗り、
  泡どうしは海が糸でつなぐ（RULES.md 85）。行の並べ方（部署でまとめる・絞る）は作業台（`scheduleWorkbench`）で分け合う。
  旧UIは 1 枚の表のまま
- **アプリの道筋（`app.tsx` の `ROUTES`）は 1 つ。** `BubbleRouteRegistry` と `MandaraSea` に同じものを渡す
  （曼荼羅は自分に渡された道筋しか解けず、解けない URL は黙って開かない）
- File System Access API（Chromium 系）を使い、「保存」は同じファイルへ上書きする。
  ハンドルは IndexedDB に覚えてリロードをまたぐ。非対応ブラウザは
  ダウンロード／`<input type=file>` に落ちる。

UI は `hotel-shift-puzzle/file` バブル（`WorldFilePanel` / `WorldFileView`）。

---

## 新機能の追加手順

### 1. ドメインモデル（hotel-shift-puzzle-model/src/lib/）
新クラスを追加し、`lib/index.ts` から export する。
```bash
cd hotel-shift-puzzle-bubly/hotel-shift-puzzle-model && npm run build
```

### 2. Redux スライス（hotel-shift-puzzle-libs/src/slice/）
`createSlice` → `slice.injectInto(rootReducer)` を書き、`slice/index.ts` から export。
`declare module "@bublys-org/state-management"` で `LazyLoadedSlices` を拡張する。

### 3. UI component（hotel-shift-puzzle-libs/src/ui/）
Redux を使わず props で受ける純粋な表示 component。`ui/index.ts` から export。

### 4. Feature component（hotel-shift-puzzle-libs/src/feature/）
`useAppSelector` / `useAppDispatch` で Redux と UI をつなぐ。`feature/index.ts` から export。

### 5. バブルルート（hotel-shift-puzzle-app/src/registration/bubbleRoutes.tsx）
`hotelShiftPuzzleBubbleRoutes` 配列にルートを追加。URL ビルダーは `registration/bubbleUrls.ts`
に書き（pattern と隣り合わせる）、オブジェクトの URL なら同ファイルで `registerObjectUrl` 登録、
サブビューの URL なら feature へ props で注入する。必要なら `app/app.tsx` の `menuItems`
（スタンドアロン起動時のサイドバー）と `bubly.ts` の `initialBubbleUrls` にもエントリーを足す。

> `Bubly` の `menuItems` は廃止した。OS にロードしたバブリは universe のアイコン 1 個だけを
> サイドバーに出し、中身は universe に囲われた中から開く。

### 6. ObjectView ダブルクリック展開（hotel-shift-puzzle-libs/src/object-type-registration.ts）
```typescript
registerObjectType('Staff', <StaffIcon fontSize="small" />);
registerObjectBubble('Staff', { openingPosition: 'bubble-side-right' });
```
UI 側は `<ObjectView type="Staff" url={...}>` とするだけで自動展開。

---

## コマンド

```bash
# ビルド
npx nx build @bublys-org/hotel-shift-puzzle-model
npx nx build @bublys-org/hotel-shift-puzzle-libs

# テスト
npx nx test @bublys-org/hotel-shift-puzzle-libs

# bublys-os 経由の開発サーバー
npx nx dev bublys-os
```
