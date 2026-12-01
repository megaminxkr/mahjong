# 四風荘
友人4人で遊ぶ日本語リーチ麻雀Webアプリの開発基盤。現在は対局形式の説明と招待URLの読み取りを試せます。

## クラウドで開発する
リポジトリ直下でNode.js 24を使います。利用者のPCへのインストールは不要です。

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

アプリのパスは `/mahjong/` です。招待形式の例は `/mahjong/#/room/ABC234` です。現在の画面はSupabaseの設定が空でも動作します。将来クラウドで接続を試すときは .env.example を .env.local にコピーし、Supabaseの公開用URLとpublishable keyだけを指定します。

## 検証
```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwrightはビルド済みのdistを配信します。Chromiumが導入済みのクラウドでは、ブラウザのダウンロードを省き、`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:e2e` で実行できます。初回の npm ci にはnpmレジストリへのアクセスまたは取得済みのキャッシュが必要です。

## 公開と設計資料
.github/workflows/pages.yml はPRで品質チェックを実行し、mainへのpushまたはmainでの手動実行時に、全チェックの成功後にdistをGitHub Pagesへ配信します。PagesのSourceはGitHub Actions、公開値はRepository Variablesの VITE_SUPABASE_URL と VITE_SUPABASE_PUBLISHABLE_KEY を使います。Supabase側へのデプロイは別工程です。

[SPEC.md](SPEC.md) に仕様、[ARCHITECTURE.md](ARCHITECTURE.md) に権限と状態管理、[PLAN.md](PLAN.md) に実装順、[AGENTS.md](AGENTS.md) に開発時の指針があります。

## 外部ライセンス
初期のロックファイルで直接依存のライセンスを確認しました。React、React DOM、Supabase JS、Vite、Vitest、ESLint、関連プラグインと型定義はMIT、TypeScriptとPlaywright TestはApache-2.0です。バンドルに含まれるパッケージのライセンス表示はViteがビルド時に dist/THIRD-PARTY-LICENSES.md へ出力し、Pagesにも同梱します。追加・更新時は各パッケージのLICENSE・NOTICEと出力を再確認してください。
