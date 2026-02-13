# main 実装記録

## メタ情報

| 項目 | 内容 |
|------|------|
| ブランチ | `main` |
| 日時 | 2026-02-11 22:xx |
| PRD | なし（運用・安定化対応） |
| Todo | なし（都度対応） |

---

## 実装サマリー

`/dashboard` の白画面対策として、エラー表示・保護・疎通確認を追加しました。  
あわせて commit スキルに「コミット前の Convex deploy 必須」を追加しました。

---

## 変更ファイルと内容

| ファイル | 変更内容 |
|---------|---------|
| `.agents/skills/commit/SKILL.md` | コミット手順に `Convex deploy` 必須フェーズを追加 |
| `apps/web/src/app/dashboard/page.tsx` | server wrapper化し `dynamic/revalidate` を設定 |
| `apps/web/src/app/dashboard/dashboard-client.tsx` | dashboard クライアント本体を分離し、health check・ログ・fallbackを追加 |
| `apps/web/src/app/dashboard/error.tsx` | `/dashboard` 専用エラーUIを追加（再試行/再読み込み） |
| `apps/web/src/components/memo-dashboard/memo-feed-error-boundary.tsx` | MemoFeed用エラーバウンダリを追加 |
| `apps/web/src/components/memo-dashboard/memo-feed.tsx` | `[memo-feed-load-failed]` 識別ログを最小追加 |

---

## 確認結果

- `cd packages/backend && bunx convex deploy -y` 成功
- `bun run build` 成功

---

## コミット情報

**コミットメッセージ:**
```
fix: harden dashboard runtime failure handling

- add dashboard-specific error UI and feed error boundary
- add lightweight health check gate and diagnostic logs
- enforce convex deploy phase in commit skill workflow
```

**コミットハッシュ:** （コミット後に更新）
