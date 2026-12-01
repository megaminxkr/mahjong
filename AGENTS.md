# 開発時の指針
着手前に SPEC.md、ARCHITECTURE.md、PLAN.md を読む。クラウドでは既存のチェックアウトを使う。作業対象の段階と、今回追加する受け入れ条件を確認する。

- UIは日本語で、PC・タブレット・スマートフォンの操作を保つ。ゲーム内の点数を金銭と結び付けない。
- UI、通信、ルール、永続化の境界を維持する。ブラウザに渡すデータは席単位に構築する。正式な状態を書き換える処理はサーバーに置く。
- 認証情報・個人の環境ファイルをコミットしない。公開設定の名前は .env.example に合わせる。
- DB変更は supabase/migrations に置き、RLSと権限、他の席からのアクセス、Realtimeの公開範囲を併せて検証する。
- 依存追加時はライセンスと配布条件を確認し、package-lock.json を更新する。
- Node.js 24で npm ci を実行する。PR前に npm run lint、npm test、npm run build、npm run test:e2e の順に確認する。ブラウザの準備はREADMEを参照。
