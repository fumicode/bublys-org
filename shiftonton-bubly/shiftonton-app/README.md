# shiftonton-app

ホテル・行政・病院を切り替えられる、統合版シフトントンの単体アプリ。

```bash
npx nx dev @bublys-org/shiftonton-app     # http://localhost:4006
npx nx build @bublys-org/shiftonton-app
```

## 形態の切り替え

URL の `?format=` で選ぶ。中身が空のときは、その形態の例データが入る。

- `?format=hotel` … ホテル版
- `?format=government` … 行政版
- `?format=hospital` … 病院版

付けないときは環境変数 `VITE_SHIFT_FORMATS`、それも無ければホテル版（`src/registration/storeFormats.ts`）。

画面は曼荼羅の海で開く。`?ui=layers` を付けると、旧い層の海で開く（`src/registration/uiMode.ts`）。

## プレビュー（Vercel）

このアプリに関わる変更を push すると、Vercel のプロジェクト `shiftonton` がプレビューを作り直す。
URL は、PR に付く Vercel のコメントから開く（ブランチごとに同じ URL）。
見られるのは、Vercel のチームにログインしている人だけ。

本番公開はしていない。`main` への push では自動デプロイしない（`vercel.json` の `git.deploymentEnabled`）。
