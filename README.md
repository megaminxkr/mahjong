# 四風荘
友人4人がブラウザで囲む日本式リーチ麻雀卓。東風戦と半荘戦に対応し、プレイヤーのPC・スマートフォン・タブレットへのインストールやアカウント登録は不要です。公開URLは https://megaminxkr.github.io/mahjong/ です。現在は公開サイトでローカル練習を利用できます。オンライン対戦は本番の対局関数の配布待ちです。最新の検証状況は [QA_REPORT.md](QA_REPORT.md) に記録します。

## 遊び方
1. ホストが対局形式と表示名を選び「卓を作る」を押します。友人は招待URLを開くか、6文字のルームIDを入力して参加します。
2. 各席が「準備完了」を押し、ホストが「対局開始」を選びます。自分の席は画面の下です。
3. 牌を選んで打牌を確定します。鳴きやリーチは候補を選んで確定します。局結果を確認し、終局後に全員の順位を表示します。
4. 一時切断時は同じブラウザで卓を開き直せます。「ローカル練習を開始」では、ネット接続なしで3つの自動席と練習できます。練習の再読み込みは対局を終了します。

赤各1枚、喰いタン、ダブロン、テンパイ連荘、延長なし。詳しい採用ルールと未対応のバリエーションは [SPEC.md](SPEC.md) にあります。

## 開発と検証
クラウドでNode.js 24を使用します。リポジトリ直下で実行してください。

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

入口は /mahjong/ です。Supabaseに接続する場合は .env.example から .env.local を作り、VITE_SUPABASE_URL と VITE_SUPABASE_PUBLISHABLE_KEY に対象プロジェクトの公開値を設定します。両方空の場合はローカル練習を利用できます。

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

導入済みのChromiumを使うときは PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium を設定します。通常のE2Eは本番用のdistを配信します。4ユーザーを作成する実サービス試験は明示的に有効化します。[SUPABASE_SETUP.md](SUPABASE_SETUP.md)

## 構成・更新
フロントはReact / TypeScript / Vite。Supabase Anonymous Authで認証し、Edge Functionsが合法手を判定し、PostgreSQLに保存します。Realtimeは席別の更新通知を届けます。SupabaseのGitHub Integrationは不要です。[ARCHITECTURE.md](ARCHITECTURE.md)

更新は作業ブランチで検証し、PRでレビューします。SQL適用、関数の本番配布、mainマージは個別に承認します。GitHub Actionsが承認済みのmainからPagesへ配布します。[DEPLOYMENT.md](DEPLOYMENT.md)・[PLAN.md](PLAN.md)・[AGENTS.md](AGENTS.md)

## 制限事項
匿名セッションを削除すると同じ席に復帰できません。全員が閉じた卓は次の復帰まで進行を保留します。自動席は練習用の簡易操作です。実機・ホスト環境の検証範囲と接続トラブルの対処は [QA_REPORT.md](QA_REPORT.md)・[TROUBLESHOOTING.md](TROUBLESHOOTING.md) にあります。

## 外部ライセンス
麻雀エンジンは @kobalab/majiang-core 1.4.1（電脳麻将、MIT）。React、Supabase JS、Vite、Vitest、ESLint、esbuildはMIT、TypeScript・Playwright・テスト用PGliteはApache-2.0。牌のSVGはアプリ内で描画します。配布するブラウザ依存のライセンスはビルド時に dist/THIRD-PARTY-LICENSES.md に出力します。
