# オブジェクトとUIの拡張機構（Extensions / Slots / Component Registry）── 組み込み案

2026-12-16 の設計議論メモ（WorkingDay と Rokuyo を題材にした拡張機構）を、
**いまある bublys の仕組みにどう載せるか**をまとめた案。

★ これは**案**であって、決まったことではない。10 節の未決定事項は、
  選択肢と推奨を並べるところまでにしてある（9 節）。

---

## 0. 調べて分かったこと ── もう半分できている

題材の 2 つは、どちらも既にリポジトリに居る。

| メモの言葉 | いまあるもの | どこ |
|---|---|---|
| WorkingDay | 稼働日の値オブジェクト（id は無く、`key` = `"2026-06-01"` で同一性を持つ） | `hotel-shift-puzzle-model` の `schedule/WorkingDay.ts` |
| Rokuyo | 六曜の計算 `rokuyoOf(date)`（2020〜2032 年） | `koyomi-model` の `rokuyo.ts` |
| 日付セルの Slot の前身 | 勤務表の日付見出しが `dayNoteOf?: (day) => DayNote` を受け取り、`DayNote`（文字・色・説明）を下に描く | `ScheduleGridView.tsx` |
| 六曜の表示有効化 | 勤務表のボタン `showRokuyo`（`useState`、ビューの中だけ） | `ScheduleGrid.tsx` |
| Slot の考え方そのもの | **口（くち）**：集まる口／座る口、名前は「動詞 × 役」、繋ぐのは人、繋ぎは世界線に乗る | `docs/bubly-composition.md` 4〜5 節 |

そして `docs/bubly-composition.md` の 6 節に、こう書いてある:

> シフトントンの勤務表が、暦バブリのモデル（`koyomi-model` の `rokuyoOf`）を直に引いて、日付に六曜を
> 添えている（#235）。これは「日付に添える」口（集まる口：動詞「描く」× 役「日付」）の答えで、
> 口ができたら暦の泡を落として繋ぐ形に直す。

つまり今回の拡張機構は、**「口」の 3 段目（未着手）を、六曜を最初の例として作ること**とほぼ同じ。
新しい基盤を別に立てるのではなく、口の設計の続きとして作るのが素直、というのがこの案の背骨。

いまの六曜の作りで足りないところは 3 つ:

1. **名指しが残っている。** `rokuyoNote.ts`（hotel と hospital に 1 枚ずつ）が `koyomi-model` を直に import している
2. **勤務表が「注記は 1 つ」と決め打ちしている。** `dayNoteOf` は 1 つしか返せないので、九星や天気を足すと勤務表を直すことになる
3. **見た目を勤務表側が持っている。** 色（`DAY_NOTE_COLOR`、`TONE`）は勤務表の都合で決めていて、六曜の側が自分の見た目を決められない

---

## 1. 再利用するもの

新しく足すものより先に、使い回すものを並べる。

| 使うもの | どこ | 何に使う |
|---|---|---|
| **指（`ObjectRef` = `{type, id}`）** | `object-types` | 「何に付けたか」「何を付けたか」の両方を指す |
| **型の名乗り（`registerObjectType` ほか）** | `object-types` | 拡張オブジェクトの型識別子。`typeof` ではなく登録した型名で見分ける（メモ 6 節の「typeフィールド」の役） |
| **中身を訊く口（`registerObjectResolver` / `resolveObjectPlain`）** | `object-types` | ID 参照で付けた拡張の中身を、持ち主に訊いて引く。持ち主を import しない |
| **同一性（`registerObjectIdentity` / `resolveObjectType`）** | `object-types` | インスタンスから型名を引く（`instanceof`） |
| **役（`readRoleText` など）** | `domain-registry` | 描き方を名乗っていない拡張でも、**題名の役**を文字として出す（最低限の表示） |
| **記述子の所属（`Membership` = live / pinned / external）** | hotel の `objects/framework.tsx` | 付与記録や拡張の実体が世界線にどう属するか。新しい語彙を作らない |
| **相乗りの前例（`ConstraintSet` の id = `scheduleId`、`ScheduleReservationInfo`）** | hotel の `hotelObjects.tsx` | 「本体を直さずに、本体の id で引ける別の集約を横に置く」は既にやっている。拡張の置き場はこの形 |
| **箱を配る（`BubbleBoxContext`）** | `bubbles-ui` | Slot の大きさを中身に伝える。中身は配られた箱で姿を決める |
| **泡のルート（`BubbleRoute`、`registerObjectUrl`）** | `bubbles-ui` / `object-types` | 「独立したバブル」で開く表示コンテキストは、新しく作らずこれをそのまま使う |
| **バブリの登録と取り外し（`BublyContext`、`BublyLoader`）** | `bubbles-ui` | 描き方の登録をバブリ単位でまとめ、バブリを外したら一緒に剥がす |

使わないもの:

- **`object-shell`（`ShellMetadata` の `annotations` / `views`）** ── 外付けの情報を包みに持たせる点は似ているが、
  `views`（表示中のビュー）を**モデル側に**持っていて、メモ 4 節の「View State はモデルに持たせない」と逆向き。
  いまの本流（世界線・記述子）とも繋がっていないので、土台にはしない。

---

## 2. 全体の形

```
           ┌──────────── モデル ────────────┐        ┌────────── ビュー ──────────┐
WorkingDay ← 付与記録（Attachment）→ Rokuyo   │  Slot ─ Component Registry ─ RokuyoChip
（何も知らない）  {target, extension}  （暦が持つ）│ （日付セルの下）（型 × 表示コンテキスト）（暦が持つ）
           └─────────────────────────────────┘        └──────────────────────────────┘
                         ↑ 世界線に乗る                      ↑ ビューの状態（どの拡張を出すか）
```

規則は 4 つに絞る。

1. **本体は拡張を知らない。** 付与の記録は本体の外に置く（本体の `state` に `extensions` を足さない）
2. **付けることと、出すことは別。** 付与記録はモデル、「この Slot で何を出すか」はビュー
3. **拡張は指で付ける。** 中身は持ち主に訊く（`resolveObjectPlain`）。計算で出せるものは、訊かれたときに計算する
4. **描き方は拡張の型が名乗る。** Slot は「どの型が来たか」と「どれだけの箱か」しか知らない

---

## 3. モデル側：Extensions

### 3.1 付与記録（Attachment）

```typescript
/** 「target に extension を付けた」という 1 件の事実 */
type Attachment = {
  readonly target: ObjectRef;      // { type: "WorkingDay", id: "2026-06-01" }
  readonly extension: ObjectRef;   // { type: "Rokuyo",     id: "2026-06-01" }
};
```

付与記録の置き場は、本体の外の集約 `ExtensionBook`（仮称）にする。

```typescript
type ExtensionBookState = {
  id: string;                    // どの範囲の付与記録か（9.1 で選ぶ）
  attachments: Attachment[];     // 並びがそのまま既定の表示順
};

class ExtensionBook {
  attach(a: Attachment): ExtensionBook;      // 同じ組はもう付いていれば何もしない
  detach(a: Attachment): ExtensionBook;
  extensionsOf(target: ObjectRef): ObjectRef[];
}
```

CLAUDE.md の規則どおり、ロジックは集約に生やし、スライスや世界線への保存は `toPlain()` 1 か所でやる。
本体（WorkingDay）の型・codec・記述子には何も足さない。

### 3.2 計算で出せる拡張（六曜）

六曜は日付から決まる。だから **id に計算の材料を入れ、resolver で計算する**:

```typescript
// 暦バブリが名乗る（暦バブリの中で完結）
registerObjectType("Rokuyo", { icon: <…/>, labelResolver: (id) => rokuyoOfKey(id)?.label });
registerObjectResolver("Rokuyo", (id) => rokuyoOfKey(id));   // id = "2026-06-01"
```

こうすると六曜は**保存しない、でも指で指せる「もの」**になる。
付与記録が持つのは指（`{Rokuyo, 2026-06-01}`）だけで、六曜の値は持たない。

### 3.3 型ごとに付ける（1 日ずつ付けない）

「この勤務表の日付ぜんぶに六曜を付ける」を 1 日ずつ付与記録にするのは重いし、日が増えたら漏れる。
そこで計算で出せる拡張は、**型に対して付ける**書き方も持つ:

```typescript
/** target の型ぜんぶに、この拡張を付ける。各 target の拡張の id は deriveId で出す */
type TypeAttachment = {
  readonly targetType: string;           // "WorkingDay"
  readonly extensionType: string;        // "Rokuyo"
};
// 拡張の型が「付け先の指 → 自分の id」を名乗る
registerExtensionDerivation("Rokuyo", { targetType: "WorkingDay", deriveId: (target) => target.id });
```

1 件ずつの付与（あとで出てくるメモや天気のスナップショット）と、型ごとの付与（六曜・九星）の 2 つで足りるはず。
ここをどこまで入れるかは 9.4 で選ぶ。

---

## 4. ビュー側：Slots

### 4.1 Slot は「口」の、集まる口

`docs/bubly-composition.md` の言葉に合わせると、日付セルの下の Slot は
**集まる口・動詞「描く」× 役「日付」**。何人でも座れて、並べて出す。

```tsx
// 勤務表の日付見出し（ホスト）が書くのは、これだけ
<ExtensionSlot target={{ type: "WorkingDay", id: day.key }} name="描く:日付" context="chip" />
```

`ExtensionSlot` の仕事:

1. 付与記録から target に付いた拡張の指を集める
2. **このビューで出すと決めた型だけ**に絞る（4.3）
3. 指ごとに Component Registry から描き方を引く（5 節）
4. `BubbleBoxContext` で箱を配って並べる

ホストは六曜も九星も知らない。`dayNoteOf` と `DayNote` は要らなくなる。

### 4.2 既定は自分が持つ

`bubly-composition.md` の規則「穴を開けてよいのは、自分でも答えを 1 つ持っている所だけ」に従い、
日付セルは何も付いていなくても日付と曜日を出す。Slot が空なら何も描かない。

### 4.3 出す・出さないはビューの状態

同じ WorkingDay を、勤務表では六曜つき、日の詳細では六曜なし、と分けられるのはここ。
**「この Slot で出す拡張の型」をビュー（泡）が持つ**。モデルの付与記録は 1 つのまま。

いまの `showRokuyo`（`useState`）がこれの最小版。置き場所は 9.5 で選ぶ。

---

## 5. Component Registry

### 5.1 どこに置くか

`object-types` に足す。ここは「型ごとの名乗り」の棚で、アイコン（`ReactNode`）も既にここに居る。
いちばん下の棚なので、勤務表からも暦からも一方通行で取りに来られる。

```typescript
type ExtensionViewProps = { ref: ObjectRef; value: unknown; box: BubbleBox | null };

/** この型を、この表示コンテキストではこう描く（名乗るのは持ち主＝暦バブリ） */
registerObjectView("Rokuyo", "chip",   RokuyoChip);    // 小さな色付き文字
registerObjectView("Rokuyo", "detail", RokuyoDetail);  // 名称と意味
// 「独立したバブル」は registerObjectUrl("Rokuyo", id => `koyomi/rokuyo/${id}`) と BubbleRoute で既にある
```

### 5.2 表示コンテキスト

メモ 7 節の 3 つを、そのまま閉じた語彙にする（`bubly-composition.md` の「動詞は閉じた集合」と同じ考え）:

| コンテキスト | 例 | 解き方 |
|---|---|---|
| `chip` | カレンダーのセルに小さく | `registerObjectView(型, "chip", …)` |
| `detail` | 詳細ビューで名称と意味 | `registerObjectView(型, "detail", …)` |
| `bubble` | 独立した泡 | 既存の `registerObjectUrl` → `BubbleRoute`（新しく作らない） |

### 5.3 見つからなかったら

降りていく順を決めておく。**描き方を名乗っていない拡張でも、付けたら必ず何かが出る**ようにする
（`bubly-composition.md` の「受け取る側が要求してよいのは、題名だけ」と同じ下限）。

1. その型 × そのコンテキストの描き方
2. その型の `chip`（`detail` で見つからなかったとき）
3. 題名（`labelResolver` か、役「題名」）を地の文字で
4. それも無ければ型のアイコン

### 5.4 登録と取り外し

`BublyContext` に `registerObjectViews` を足し、`BublyLoader` が登録した分を控えて、
バブリを外したら剥がす（いまのルートと同じ扱い）。剥がされたら 5.3 の降り方で題名だけになる ── 壊れない。

---

## 6. 依存の向き

```
object-types（指・名乗り・resolver・描き方の登録簿）   ← いちばん下
   ↑                         ↑
object-extensions（新）       │
  domain: Attachment, ExtensionBook
  feature: useExtensionsOf, <ExtensionSlot>
   ↑                         ↑
hotel / hospital（ホスト）    koyomi（拡張の持ち主）
```

- hotel は `koyomi-model` を import しなくなる（`rokuyoNote.ts` を消せる）
- koyomi は hotel を知らない。WorkingDay の型名 `"WorkingDay"` を文字列で知るだけ
  （`registerExtensionDerivation` の `targetType`）── 0 節の「名指し」より 1 段ゆるい。ここを役（「日付」）にするかは 9.6
- `object-extensions` は CLAUDE.md の決まりどおり Nx ジェネレーターで作る（`npx nx g @nx/react:lib`）

---

## 7. 世界線との整合

| もの | 世界線にどう属するか | 理由 |
|---|---|---|
| 本体（WorkingDay など） | 今のまま | 何も変えない |
| 付与記録（ExtensionBook） | **live**（付けた範囲のスコープに乗る） | 付けた・外したが節になり、巻き戻せる |
| 計算で出す拡張（六曜） | **乗らない**（値を持たない） | 時間移動しても同じ日なら同じ六曜。保存する理由が無い |
| 中身を持つ拡張（日のメモ、天気の写し） | 持ち主の記述子の `membership` に従う | 新しい規則を作らない。天気の写しは「その時に見た予報」なので pinned/live、祝日表は external、など |
| どの拡張を出すか（ビュー状態） | 泡の配置の側（9.5） | モデルの世界線を汚さない |

世界線は「型名:id」で stateHash を作るので、`ExtensionBook` の型名は最初によく決めておく
（変えるときは `shift-worldline-migration` の移行の決まりに従う）。

---

## 8. プロトタイプでやること（案）

メモ 9 節の項目を、いまあるものに当てるとこうなる。

| メモの項目 | 作る／使う |
|---|---|
| WorkingDay オブジェクト | **既存のを使う**（hotel-shift-puzzle-model） |
| Rokuyo オブジェクト | 既存の `rokuyoOf` を包んで、型名 `Rokuyo` で名乗る（koyomi） |
| Extensions の仕組み | `object-extensions` の `Attachment` / `ExtensionBook` |
| 日付セル | 既存の勤務表の日付見出し |
| Slot の仕組み | `<ExtensionSlot>` |
| Component Registry | `object-types` の `registerObjectView` |
| 六曜表示用コンポーネント | `RokuyoChip`（いまの `TONE` の色をこちらへ移す） |
| 六曜の付与・解除 | `ExtensionBook.attach` / `detach`（世界線で巻き戻せる） |
| 六曜表示の有効化・無効化 | 泡ごとのビュー状態 |
| 同じ WorkingDay を、出すビュー／出さないビュー | 勤務表（出す）と日の詳細（出さない）を並べて、付与記録が 1 つであることを確かめる |

テスト（Vitest、ソースの隣に置く）:

- `ExtensionBook`：付ける／外す／重複／並び順
- 型ごとの付与：日を足しても六曜が付いて出る
- Registry：降りていく順（5.3）、バブリを外したら剥がれる
- 依存：hotel-shift-puzzle-libs が `koyomi-model` を import していない

---

## 9. 未決定事項 ── 選択肢と推奨

### 9.1 Extensions の具体的なデータ構造

| 案 | 形 | 良い | 悪い |
|---|---|---|---|
| A | 本体の `state.extensions` に入れる | 引くのが速い | 本体の型と codec が拡張の型を知ることになる。「既存モデルを改修しない」に反する |
| B | 本体の外の集約 `ExtensionBook`（付与記録の一覧） | 本体は無傷。`ConstraintSet` と同じ「横に置く」前例がある | 引くときに一段かかる |
| C | 拡張オブジェクト自身が `target` を持ち、持ち主ごとに散らばる | 拡張の持ち主だけで完結 | 「この日に何が付いているか」を集めるのに全持ち主を回る。並び順を決める所が無い |

**推奨：B。** `ExtensionBook` の id（範囲）は、まず**付け先のスコープ 1 つにつき 1 冊**
（hotel なら `Schedule:<id>` に相乗り）で始める。範囲を全体 1 冊にすると、勤務表を分けても六曜の付与が共有される ──
これを良しとするかは要相談。

### 9.2 実体を持つか、ID で指すか

| 案 | 良い | 悪い |
|---|---|---|
| 実体（拡張の値を付与記録にコピー） | 持ち主が居なくても出せる | 写しなので古くなる。拡張の codec を `object-extensions` が知る必要がある |
| ID（`ObjectRef`） | `resolveObjectPlain` がそのまま使える。持ち主を直せば追随する | 持ち主のバブリが無いと中身が引けない |

**推奨：ID。** `bubly-composition.md` 2 節で「荷物に中身を載せる（A）より、持ち主に訊く（B）」を既に選んでいるのと揃える。
持ち主が居ないときは 5.3 の降り方で型名・アイコンだけ出す。

### 9.3 所有権とライフサイクル

推奨:

- **付与記録は、付けた側（ホストのスコープ）が持つ。** 外すのは付与記録を消すだけで、拡張の実体は消さない
- **拡張の実体は、その型を名乗ったバブリが持つ。** 消すのも持ち主
- **本体が消えたら**、その本体への付与記録は引かれなくなる（引けない指は描かない）。掃除は後回しでよい
- **持ち主のバブリを外したら**、付与記録は残し、表示は 5.3 の下限に落ちる。戻せばまた描ける

決めてほしいこと：本体が消えたときに付与記録も一緒に消すか（世界線で巻き戻せるので、消しても戻せる）。

### 9.4 同じ種類を複数付けられるか

| 案 | 例 |
|---|---|
| 型ごとに 1 つまで | 六曜は 1 日 1 つ |
| 指（型 + id）ごとに 1 つまで、同じ型は複数可 | 日のメモを 2 枚 |

**推奨：同じ指の重複だけ禁止し、同じ型の複数は許す。** 「1 つまで」が要る型（六曜）は、
id がその日で決まるので自然に 1 つになる。型ごとの付与（3.3）は 1 つの型に 1 本。

### 9.5 Slot の識別と配置順序

識別:

| 案 | 例 |
|---|---|
| ホストの場所名 | `"ScheduleGrid.dayHeader.bottom"` |
| 動詞 × 役（`bubly-composition.md` の口の名前） | `"描く:日付"` |

**推奨：動詞 × 役。** 口の名前の付け方を 2 つ作らない。同じホストに同じ名前の口が 2 つ要ったら、その時に場所名を足す。

順序: **推奨は付与記録の並び順。** 優先度の数字は持たない（`bubly-composition.md` で「優先度の数字か読み込み順」を避けたのと同じ理由）。
並べ替えは付与記録の並べ替えとして世界線に乗る。

「どの拡張を出すか」の置き場:

| 案 | 良い | 悪い |
|---|---|---|
| `useState`（いまの `showRokuyo`） | すぐできる | 泡を閉じると消える |
| 泡の状態（url の params か bubble-layout の泡ごとの状態） | 泡ごとに別、配置と一緒に世界線に乗る（口の「繋ぎは泡どうし」と揃う） | bubble-layout 側に置き場を足す必要がある |

**推奨：プロトタイプは `useState`、その次に泡の状態へ。**

### 9.6 コンポーネントの解決方法

**推奨：型 × 表示コンテキストの登録簿（5 節）+ 降りていく順（5.3）。**
「描き方を役で引く」（役「日付の注記」を名乗る型なら何でも chip に出す）も考えられるが、
役を足すのは 2 つ以上のバブリが要ったとき、という決まりがあるので、今は型で引くだけにしておく。

型ごとの付与（3.3）の付け先を型名（`"WorkingDay"`）にするか役（「日付」）にするかも同じ理由で、**今は型名**。
ただし注意が 1 つある。病院（hospital-shiftonton-model）にも**同じ名前の別クラス** `WorkingDay` があり、
型名は全体で 1 つの棚に入るので、両方が `"WorkingDay"` と名乗るとぶつかる（いまはどちらも WorkingDay を型として登録していないので表に出ていない）。
選択肢は「日付の値オブジェクトを共通の lib に 1 つにまとめる」「バブリごとに型名を分ける（`HotelWorkingDay` など）」「付け先を役（日付）で引く」。
**推奨は、プロトタイプは hotel だけで型名 `"WorkingDay"`、病院を繋ぐときにまとめるか役に上げるかを決める。**

### 9.7 計算で出せる情報を保存するか

**推奨：保存しない（訊かれたときに計算）。** 保存するのは「付けた」という事実だけ。
六曜の表は 2020〜2032 年しかないので、範囲外は `undefined` → Slot は何も描かない（今の動きと同じ）。

例外にするなら：計算が重いもの、外から取ってくるもの（天気）。これは「計算」ではなく「取ってきた写し」なので、
中身を持つ拡張として持ち主が保存する（7 節の表）。

### 9.8 世界線との整合

**推奨：7 節の表のとおり。** 新しい規則は作らず、付与記録は live、拡張の実体は持ち主の記述子の `membership`、
ビュー状態はモデルの世界線に入れない。

---

## 10. 決めてほしいこと（まとめ）

1. プロトタイプを**本物の勤務表の上で**やるか、**別のデモ泡で**やるか
   （推奨：本物の勤務表。`rokuyoNote.ts` の名指しが消え、`bubly-composition.md` の残りが 1 つ片付く。
   デモ用に WorkingDay を作り直すと、同じ名前のものが 2 つになる）
2. `ExtensionBook` の範囲（9.1）：スコープごとに 1 冊か、全体で 1 冊か
3. 本体が消えたときに付与記録も消すか（9.3）
4. 上の推奨で違うと思うもの
