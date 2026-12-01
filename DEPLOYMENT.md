# リリース手順
1. 対象は megaminxkr/mahjong と Supabase mahjong。Supabaseについては SUPABASE_SETUP.md の手順で現状と適用範囲を確認し、承認後にDBと関数を反映する。
2. Repository Variablesの VITE_SUPABASE_URL と VITE_SUPABASE_PUBLISHABLE_KEY を確認する。前者は対象プロジェクトURL、後者は公開キー。PagesのSourceをGitHub Actionsにする。
3. 作業ブランチのPRをレビューし、checkジョブとQA_REPORT.mdを確認する。承認後にmainへマージする。
4. mainでActionsが npm ci、ESLint、Vitest、型チェック、Edge・Viteビルド、Playwrightを実行し、distをPagesへ配布する。deployジョブだけが pages:write と id-token:write を使う。
5. 公開先 https://megaminxkr.github.io/mahjong/ と招待URLを直接開き、4つの独立セッションで参加から結果まで確認する。再読込・一時切断・手番・鳴き・点数・非公開情報・スマホの表示を確認する。
6. 更新には新しい作業ブランチとPRを用いる。障害時はリリース履歴の正常なコミットと互換性を確認し、フロントの復旧PRを作る。DBを巻き戻す操作は自動化しない。
