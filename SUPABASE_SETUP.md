# Supabaseの準備
対象はFreeプランの mahjong。対象プロジェクトの参照ID、リージョン、Anonymous Sign-Ins、Data API、公開スキーマ、既存テーブル・RPC・マイグレーション履歴を先に確認する。同名プロジェクトが複数ある場合は参照IDで照合する。GitHub Integrationは不要。

## ローカル検証
1. クラウド内で npm ci、npm run build:edge を実行する。Dockerと公式Supabase CLIを使う。
2. `GAME_ORIGINS=http://127.0.0.1:4173 supabase start` で専用スタックを起動する。必要に応じて `supabase functions serve game --env-file <開発用ファイル>` で同じ GAME_ORIGINS を指定する。
3. ローカルの公開URLと公開キーだけをGit管理外の .env.integration.local に指定する。 `npx vite build --mode integration` 後、 `MAHJONG_LIVE_TEST=1 npm run test:e2e -- online.spec --project desktop --trace off` で4セッションを検証する。既存Chromiumを使う場合はREADMEの環境変数を設定する。終局まで検証する場合は MAHJONG_FULL_MATCH=1 も設定する。
4. 本番用distを準備するときは通常の npm run build で作り直す。

## 本番の変更単位
対象SQLは supabase/migrations/20261201000100_game.sql。スキーマ shifuso、公開通知テーブル、service_role専用RPC、RLS・GRANT・Realtime publicationを追加する。既存データの削除は含まない。自動GRANTはOFFを維持する。既存名との衝突や既適用SQLがあれば中断し、差分を確認する。

公式CLIで本人認証し、対象refを照合してリンクする。マイグレーション一覧と db push --dry-run を確認し、SQLへの承認後に db push を実行する。適用後はpg_policies、テーブル・関数権限、外部キー、一意制約、pg_publication_tablesを確認する。デプロイ用管理キーをVITE_変数やGitHubリポジトリに登録しない。

Edgeは npm run build:edge 後、別途承認を受けて `supabase functions deploy game --project-ref <確認済みref>` で配布する。関数内で毎回AuthにJWTを照会する。既定のOriginは https://megaminxkr.github.io 。公式プロジェクトのAuthレート制限を確認する。匿名認証の大量作成には認証サービス側の対策も必要になる。CAPTCHAを有効にする場合は先にクライアントのトークン送信を実装する。

各席のテストでは本人の手牌のみが返り、別席や卓外の利用者には完全状態を返さないこと、非会員が通知を購読できないことを確認する。本番の匿名利用者・卓・操作履歴の保持期間は運用者が決定する。削除は別途承認を受ける。
