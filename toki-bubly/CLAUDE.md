# toki-bubly（時のバブリ）— 開発者ガイド

**人が日常で扱う時間を、そのままの形で持つ lib と、それを掴んで調整するバブリ。**

`Date` は特定の瞬間をミリ秒で言う。人の言い方はそうとは限らない ── 「2026年12月」「6時」
「3時間ぐらい」「22時から翌日の5時まで」。それを 1 つのタイムスタンプに押し込まず、
**粒度・位置・区間・長さ・曖昧さ**を別々のものとして持つ（Squeak の Chronology が下敷き）。

暦バブリ（`koyomi-bubly`）は「その日について暦が言えること」（六曜）、こちらは「時間の値そのもの」。

---

## 構成

```
toki-bubly/
  toki-model/   # 時間の値のモデル（純粋 TypeScript。React も Redux も使わない）
  toki-libs/    # 札・調整の部品・泡のルート（React）
  toki-app/     # 単体で開く画面（dev: http://localhost:4211）と bubly.js の出力
```

依存の向きは model ← libs ← app。**model はほかのバブリの型に依存しない**（どのバブリからも使えるように）。

---

## モデル（`@bublys-org/toki-model`）

```text
TemporalObject                 … 全部の共通の姿（notation / label / toPlain / equals）
├── TemporalValue              … 正確な値
│   ├── Instant                … 幅の無い一点
│   ├── TimeSpan               … 区間 [start, end)
│   │   ├── CalendarUnit       … 暦の単位：Century Decade Year Quarter Month Week Day
│   │   │                                    Hour Minute Second Millisecond
│   │   └── TimeRange          … 任意の区間（端は一点か暦の単位）
│   ├── Duration               … 長さ
│   ├── TimeOfDay              … 日付なしの時刻
│   └── TimeOfDayRange         … 日付なしの時刻の区間
├── Approximate<T>             … 概算（幅は言われていない）
└── Uncertain<T>               … 明示された誤差（値 ± 幅）

TemporalExpression<T> = T | Approximate<T> | Uncertain<T>
```

```ts
Year.of(2026)                                   // 2026年（1 年ぶんの区間）
Day.of(2026, 12, 18).shiftBy(1, 'month')        // 2027年1月18日（月の歩幅でずらす。粒度は日のまま）
Day.of(2026, 12, 18).to('quarter')              // 2026年第4四半期（粒度を変える）
Month.of(2026, 12).days()                       // 31 個の Day
TimeOfDay.hours(6)                              // 6時（分は持たない）
TimeOfDayRange.of(TimeOfDay.hours(22), TimeOfDay.hours(5).onNextDay())   // 22時〜翌日5時
Approximate.of(Duration.hours(3))               // 3時間ぐらい
Uncertain.of(Duration.hours(1), Duration.minutes(5))                     // 1時間±5分
readTemporal('22時から翌日の5時まで')             // 人の言い方を読む
parseTemporal('2026-W51')                       // 正準表記を読む
```

### 3 つの出し入れ

どの値も、次の 3 通りで行って帰れる（`notation.test.ts` が全種類で確かめている）。

| | 出す | 戻す | 使いどころ |
| --- | --- | --- | --- |
| 正準表記 | `value.notation` | `parseTemporal` | **同一性そのもの**。url・id・文字列 1 本での保存 |
| 保存形 | `value.toPlain()` | `temporalFromPlain` | 構造を保った JSON |
| 呼び名 | `value.label` | `readTemporal` | 人が読む／人が書く |

### 決めていること（仕様で未決だったものを、こう置いた）

変えるときは、ここと該当ファイルの註を一緒に直す。

| こと | 置き方 | 書いてある所 |
| --- | --- | --- |
| タイムゾーン・夏時間 | **持たない**。時間軸は壁時計の読み（`Temporal.PlainDateTime` と同じ考え）。1 日はいつも 24 時間。`Date` と行き来するときは `'local'` / `'utc'` を名指しする | `civil.ts` |
| 暦 | グレゴリオ暦。年は 1〜9999 | `civil.ts` |
| 区間の端 | **半開区間 `[start, end)`** | `TimeSpan.ts` |
| 週 | ISO 8601（月曜始まり、1月4日を含む週が第 1 週）。週年は暦の年とずれる | `Week` |
| 世紀 | n 世紀 = (n-1)×100+1 年 〜 n×100 年（21世紀 = 2001〜2100年） | `Century` |
| 年代 | 下 1 桁が 0 の年から（2020年代 = 2020〜2029年）。世紀には収まらないことがある | `Decade` |
| 四半期 | 暦年を 3 か月ずつ。会計年度は扱わない | `Quarter` |
| 「1か月」と固定長 | 年・月を含む `Duration` は暦しだい（`isCalendarDependent`）で、ミリ秒に直せない。時点には暦の上で足せる（日が無ければ月末に寄せる） | `Duration.ts` |
| 長さの言い方 | **言われた単位のまま持つ**。90分 ≠ 1時間30分（`equals` は偽、`isSameLength` は真） | `Duration.ts` |
| 日付なしの時刻の粒度 | 言われた所まで。6時 ≠ 6時0分 | `TimeOfDay.ts` |
| 日またぎ | `TimeOfDay` が「翌日」を持つ（`dayOffset`）。「22時〜5時」を翌日だと決めつけない（弾く） | `TimeOfDay.ts` |
| 曖昧さ | 包みは包まない。`Uncertain` の幅は対称。**演算への誤差の伝播はまだ無い**（`lower` / `upper` / `envelope` まで） | `uncertainty.ts` |

### まだ無いもの

- 年の無い月日（「12月18日」）の型。`readTemporal` は `referenceYear` を渡されたときだけ読む
- 曖昧な値どうしの演算（開始 ± と長さ ± から終了を出す、など）
- 非対称な誤差・上下限だけの値
- タイムゾーンつきの瞬間

---

## バブリ（`@bublys-org/toki-libs`）

### 値と泡

**url は正準表記そのもの**（`toki/2026-12-18`、`toki/PT3H`、`toki/T22..T05+1d`）。値は不変で、
同じ値なら同じ表記になるので、id を振る台帳が要らない。掴んで別の泡・別のバブリへ運んでも、
url 1 本で同じ値に戻る（`temporalFromUrl`）。

型は**値の種類ごと**に名乗っている（`Day`・`Duration`・`TimeOfDay`…。`object-type-registration.ts`）。
受け取る側は、掴まれた荷物の型（`type/day` など）で「日だけ受ける」「長さだけ受ける」を選べる。

| url | 泡 |
| --- | --- |
| `toki` | 時の机 ── いま（11 の粒度で）・読む・見本 |
| `toki/<表記>` | その値から出発する調整台 |

### 調整の決まり

- **梯子の段は粒度。** 段の ◀ ▶ は「その粒度の歩幅でずらす」（値の粒度は変わらない）
- **粒度を変えるのは段のボタン**（あらくする／こまかくする）。こまかくするのは
  「中のどれか 1 つを選ぶ」ことで、最初の 1 つに着く
- 段の札・中身の札は、どれも**掴める／ダブルクリックで開ける**（札の単クリックには何も割り当てない）
- 作れない値になる操作は、理由を出して何も変えない

### 数直線（値の泡のいちばん上）

いまの値を、目盛りの付いた線の上の**点か帯**として出す（`TimeAxis` / 計算は `axisModel.ts`）。

- **目盛りの粗さは、値の粒度とは別に選べる**（粗く／細かく）。「12月18日」は日の目盛りなら
  1 ますの帯、時の目盛りなら 24 ますの帯、年の目盛りなら細い帯。値は変わらず、見る粗さだけが変わる
- 幅のあるもの（暦の単位・区間）は帯、幅の無いもの（`Instant`）は点
- 線は 3 種類：位置を持つ値は**暦の線**、日付なしの時刻は**基準の日の 0 時からの線**、
  長さは **0 からの線**（長さは位置を持たないので暦の線には置けない）
- 概算は縁のぼけた帯（ぼけの大きさに時間の意味は無い）、誤差つきは「ありうる範囲」を重ねる
- 目盛りのますは、それ自体が掴める値（長さの線のますだけは値ではない）
- 年・月と日以下が混ざった長さは、1 本の線に置けない（その旨を出す）

### 組み立ての決まり（落として作る）

- 位置に位置を落とす → 2 つを端にした区間（早いほうが始まり）
- 日付なしの時刻に時刻を落とす → 時刻の区間（落としたほうが終わり）
- 正確な値に長さを落とす → その長さを幅にした誤差つきの値
- 日付なしの時刻に日を落とす → その日に置いた区間を出す

### いまの値は泡の中だけの状態

泡の url は「どの値から始めたか」で、調整した「いまの値」は泡の中の状態（世界線には載せない。
暦のカレンダーが見ている月を自分で持つのと同じ）。**読み込み直すと、出発の値に戻る。**
いまの値は見出しの札にいつも出ているので、残したければそこから掴んで別の泡に出す。

> 海には泡の url を差し替える口がまだ無い（古い universe には `navigateBubble` がある）。
> 口ができたら「調整 = その値の url へ移る」に寄せられる。

---

## ほかのバブリから使う

- 値だけ使うなら `@bublys-org/toki-model` を import する（React 不要）
- 札として出すなら `TemporalChip`、落とす所は `DropSlot`、調整の部品は `TemporalEditor`
- **使う側の bubly.js には toki-model（と toki-libs）を同梱する。** OS は持っていないので、
  外部化すると OS に読み込んだときに解決できない（`koyomi-bubly/CLAUDE.md` の同じ註）

## 確かめ方

```bash
npx nx run-many -t lint test -p toki-model toki-libs toki-app
npx nx dev @bublys-org/toki-app          # http://localhost:4211
npx nx build:bubly @bublys-org/toki-app  # OS に読み込ませる bubly.js
```
