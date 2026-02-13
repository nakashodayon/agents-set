# Git ブランチ命名規則

## 基本形式

```
[type]/[機能名]-[簡潔な説明]
```

## ブランチタイプ

| Type | 用途 | 例 |
|------|------|-----|
| `feat` | 新機能の追加 | `feat/user-auth-google-oauth` |
| `fix` | バグ修正 | `fix/login-redirect-loop` |
| `refactor` | リファクタリング | `refactor/api-error-handling` |
| `docs` | ドキュメントのみの変更 | `docs/api-reference-update` |
| `chore` | ビルド、設定、依存関係の変更 | `chore/upgrade-dependencies` |
| `perf` | パフォーマンス改善 | `perf/query-optimization` |
| `test` | テストの追加・修正 | `test/add-auth-tests` |

## 命名ルール

### 1. 小文字とハイフンのみ使用

```
# Good
feat/knowledge-graph-visualization
fix/mobile-responsive-header

# Bad
feat/KnowledgeGraph_Visualization
fix/MobileResponsive_Header
```

### 2. 簡潔かつ説明的

```
# Good - 何をするか明確
feat/desktop-offline-sync
feat/ai-task-extraction

# Bad - 曖昧すぎる
feat/update
feat/fix-stuff
```

### 3. 長すぎない（50文字以内推奨）

```
# Good
feat/calendar-event-sync

# Bad - 長すぎる
feat/implement-calendar-event-synchronization-with-google-calendar-api
```

### 4. チケット/Issue番号を含める（オプション）

```
feat/GH-123-user-authentication
fix/TWIP-456-login-error
```

## 例：よく使うパターン

### 新機能実装

```
feat/user-auth-google-oauth       # Google OAuth認証
feat/knowledge-graph-visualization # ナレッジグラフ可視化
feat/desktop-offline-sync         # デスクトップオフライン同期
feat/ai-task-extraction           # AIタスク抽出
feat/discord-integration          # Discord連携
feat/email-subscription-tracking  # メールサブスク追跡
```

### バグ修正

```
fix/mobile-responsive-modal       # モバイルモーダル表示修正
fix/oauth-token-refresh           # OAuthトークン更新修正
fix/calendar-timezone-handling    # カレンダータイムゾーン修正
```

### リファクタリング

```
refactor/trpc-error-handling      # tRPCエラーハンドリング改善
refactor/component-structure      # コンポーネント構造整理
refactor/database-queries         # DBクエリ最適化
```

## ブランチ作成コマンド

```bash
# 1. mainブランチを最新に更新
git checkout main
git pull origin main

# 2. 新しいブランチを作成
git checkout -b feat/[機能名]

# 3. 作業開始
# ... コード変更 ...

# 4. コミット
git add .
git commit -m "feat: [変更内容]"

# 5. プッシュ（ユーザーが実行）
# git push -u origin feat/[機能名]
```

## 注意事項

- `main`ブランチには直接コミットしない
- ブランチ名に日本語を使用しない
- 作業完了後はPRを作成してマージする
- `git push`はユーザーに任せる（CLAUDE.mdのマストルール）

## 関連ドキュメント

- PRDテンプレート: [../templates/prd-template.md](../templates/prd-template.md)
- Todoテンプレート: [../templates/todo-template.md](../templates/todo-template.md)
