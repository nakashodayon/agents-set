# codex/security-hardening 実装記録

## メタ情報

| 項目 | 内容 |
|------|------|
| ブランチ | `codex/security-hardening` |
| 日時 | 2026-02-10 18:49 |
| PRD | なし（本リポジトリで未検出） |
| Todo | なし（本リポジトリで未検出） |

---

## 実装サマリー

セキュリティレビューで見つかった6件を修正し、外部URL取得・リダイレクト・認可チェック・環境変数露出・外部リンク設定を安全側に寄せました。

---

## 変更ファイルと対応内容

| ファイル | 変更内容 |
|---------|---------|
| `apps/web/src/app/api/ogp/route.ts` | SSRF対策（内部向け宛先の拒否）、リダイレクト制限、タイムアウト、レスポンスサイズ上限を追加 |
| `packages/backend/convex/lib/returnUrl.ts` | OAuth戻り先URLの許可オリジン判定ユーティリティを新規追加 |
| `packages/backend/convex/claudeAuth.ts` | OAuth開始時のreturnUrlを許可ドメインのみ受け入れるよう変更 |
| `packages/backend/convex/http.ts` | OAuthコールバック後のリダイレクト先を安全URLに正規化 |
| `packages/backend/convex/comments.ts` | コメント件数取得でメモ所有者チェックを追加 |
| `packages/backend/convex/claudeCommands.ts` | Claude SDK実行時に渡す環境変数を必要最小限に限定 |
| `apps/extension/entrypoints/popup/App.tsx` | `target="_blank"` の外部リンクへ `rel="noopener noreferrer"` を追加 |

---

## 検証結果

- `bun run build`（全体）: 失敗（既存の拡張ビルド環境エラー `crypto.hash is not a function`）
- `bun run -F web build`: 成功
- `bunx tsc --noEmit -p apps/web/tsconfig.json`: 成功
- `bunx tsc --noEmit -p packages/backend/convex/tsconfig.json`: 成功
- `bunx tsc --noEmit -p apps/extension/tsconfig.json`: 成功

---

## コミット情報

**コミットメッセージ:**

```text
fix: harden URL and auth handling for security findings

- add SSRF, timeout, and response-size protections to OGP API
- restrict OAuth return URLs to allowed origins and safe fallback
- enforce memo ownership check in comment count query
- minimize env vars passed to Claude SDK runtime
- add noopener/noreferrer to extension popup external links

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
```

**コミットハッシュ:** （コミット後に更新）
