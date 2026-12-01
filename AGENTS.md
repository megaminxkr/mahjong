# 開発時の指針
作業前に SPEC.md、ARCHITECTURE.md、PLAN.md、QA_REPORT.md を読み、既存のチェックアウトと作業ツリーを確認する。
- UIは日本語。キーボード、タッチ、縦横の画面で確認する。得点を金銭に結び付けない。
- 新しい操作はサーバーの合法手と席別表示から実装する。未公開牌や内部履歴をレスポンス、通知、診断ログに含めない。
- DB変更は supabase/migrations に追加し、RLSとGRANT、別席・卓外からのアクセスを検証する。既存の本番マイグレーションを編集しない。
- 秘密情報・.env・認証済みブラウザのトレースをコミットしない。依存更新時はロックファイル、ライセンス、majiang-coreの直列化互換性を確認する。
- Node 24で npm ci、npm run lint、npm test、npm run build、npm run test:e2e を実行する。DBまたは通信の変更時は隔離したSupabaseで4席試験を行う。
- PLAN.md と QA_REPORT.md に検証環境と実測結果を残す。SQLの本番適用、関数のデプロイ、mainマージは承認後に行う。
