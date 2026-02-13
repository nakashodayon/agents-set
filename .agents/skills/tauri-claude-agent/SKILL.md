---
name: tauri-claude-agent
description: |
  Tauri環境でClaude Agents SDKを統合するための実装ガイド。
  OAuth認証（PKCE）、トークン管理・リフレッシュ、Rust↔Node.js Sidecar通信、
  ストリーミング処理、MCP Server統合（Composio）を網羅。
  「Tauri Claude認証」「デスクトップアプリClaude SDK」「Sidecar実装」
  「Claude Code OAuth」「MCP統合」時に使用。
---

# Tauri + Claude Agents SDK 実装ガイド

## アーキテクチャ概要

```
Desktop App
├── Frontend (React/TypeScript)
│   └── Tauri invoke/listen API
├── Rust Backend (src-tauri/src)
│   ├── claude_agent.rs   (Sidecar管理・通信)
│   ├── claude_auth.rs    (OAuth認証)
│   └── db.rs             (SQLite トークン保存)
└── Node.js Sidecar (src-tauri/sidecar)
    ├── index.ts          (Claude Agents SDK)
    ├── composio.ts       (MCP Server統合)
    └── types.ts          (型定義)
```

**通信フロー:**
1. React → Tauri command (async invoke)
2. Tauri Rust → Node.js sidecar (stdin/stdout JSON)
3. Node.js → Claude Agents SDK (streaming)
4. 結果をTauriイベントでフロントエンドへ

---

## クイックスタート

### 1. 依存関係

**Rust (Cargo.toml):**
```toml
[dependencies]
tauri = { version = "2.5", features = ["process-command-api"] }
rusqlite = { version = "0.32", features = ["bundled"] }
serde = { version = "1.0", features = ["derive"] }
serde_json = "1.0"
reqwest = { version = "0.12", features = ["json"] }
uuid = { version = "1.0", features = ["v4"] }
base64 = "0.22"
sha2 = "0.10"
rand = "0.8"
```

**Node.js Sidecar (package.json):**
```json
{
  "dependencies": {
    "@anthropic-ai/claude-agent-sdk": "^0.1.0",
    "@composio/core": "^0.5.0",
    "@composio/claude-agent-sdk": "^0.5.0"
  }
}
```

### 2. 環境変数

```env
# Sidecarに渡す
CLAUDE_CODE_OAUTH_TOKEN=<OAuth token>

# Composio統合用
COMPOSIO_API_KEY=<API key>
COMPOSIO_GMAIL_AUTH_CONFIG_ID=<config id>
COMPOSIO_CALENDAR_AUTH_CONFIG_ID=<config id>
```

---

## 主要コンポーネント

### OAuth認証フロー

Claude Code公式OAuthエンドポイント使用:
- Auth URL: `https://claude.ai/oauth/authorize`
- Token URL: `https://console.anthropic.com/v1/oauth/token`
- Client ID: `9d1c250a-e61b-44d9-88ed-5944d1962f5e`
- Scopes: `org:create_api_key user:profile user:inference`

**PKCE必須**: Code Verifier/Challenge生成 → 詳細は [references/oauth-flow.md](references/oauth-flow.md)

### トークン管理

SQLiteに保存（キーチェーン不使用でパスワードプロンプト回避）:
```sql
CREATE TABLE claude_credentials (
    id INTEGER PRIMARY KEY,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    auth_type TEXT DEFAULT 'oauth',
    email TEXT,
    updated_at TEXT
);
```

詳細は [references/token-management.md](references/token-management.md)

### Sidecar通信

**リクエスト形式 (Tauri → Sidecar):**
```json
{
  "type": "request",
  "requestId": "uuid",
  "data": { "prompt": "...", "cwd": "/path", "sessionId": "..." }
}
```

**レスポンス形式 (Sidecar → Tauri):**
```json
{
  "type": "chunk",
  "requestId": "uuid",
  "data": { "type": "text-delta", "delta": "..." }
}
```

詳細は [references/sidecar-communication.md](references/sidecar-communication.md)

### Claude Agents SDK

```typescript
import { query as claudeQuery } from "@anthropic-ai/claude-agent-sdk";

const stream = claudeQuery({
  prompt: "...",
  options: {
    cwd: "/project/path",
    env: { CLAUDE_CODE_OAUTH_TOKEN: token },
    permissionMode: "bypassPermissions",
    systemPrompt: { type: "preset", preset: "claude_code" },
    mcpServers,  // Composio等
  },
});
```

詳細は [references/claude-sdk-usage.md](references/claude-sdk-usage.md)

### ストリーミングイベント

主要イベントタイプ:
- `text-delta`: テキスト差分
- `tool-input-available`: ツール呼び出し
- `thinking-delta`: 思考プロセス
- `message-metadata`: トークン数・コスト
- `finish`: 完了
- `auth-error`: 認証エラー（要リフレッシュ）

詳細は [references/streaming-protocol.md](references/streaming-protocol.md)

### Composio/MCP統合

Gmail、Google Calendar等の外部サービス連携:
```typescript
const composio = new Composio({
  apiKey: process.env.COMPOSIO_API_KEY,
  provider: new ClaudeAgentSDKProvider(),
});
```

詳細は [references/composio-integration.md](references/composio-integration.md)

---

## エラーハンドリング

### 認証エラー検出

```typescript
function isAuthError(text: string): boolean {
  const lower = text.toLowerCase();
  return lower.includes("oauth token has expired") ||
         lower.includes("invalid access token") ||
         lower.includes("api error: 401");
}
```

### リカバリーフロー

1. `auth-error`イベント検出
2. `refresh_claude_oauth_token()` 呼び出し
3. 成功時: `restart_claude_agent()` でSidecar再起動
4. 失敗時: 再認証フローへ誘導

---

## 実装例

- [examples/rust-commands.rs](examples/rust-commands.rs) - Tauriコマンド
- [examples/sidecar-index.ts](examples/sidecar-index.ts) - Sidecar実装
- [examples/frontend-usage.tsx](examples/frontend-usage.tsx) - React使用例
- [examples/knowledge-analysis.ts](examples/knowledge-analysis.ts) - 構造化出力

---

## 参照

### 基本

- [references/oauth-flow.md](references/oauth-flow.md) - OAuth認証詳細
- [references/token-management.md](references/token-management.md) - トークン管理
- [references/sidecar-communication.md](references/sidecar-communication.md) - 通信プロトコル
- [references/claude-sdk-usage.md](references/claude-sdk-usage.md) - SDK使用方法
- [references/streaming-protocol.md](references/streaming-protocol.md) - ストリーミング
- [references/composio-integration.md](references/composio-integration.md) - MCP統合

### 高度なパターン

- [references/advanced-patterns.md](references/advanced-patterns.md) - API KEY認証、PKCE fallback、Mutex制御、OpenAIフォールバック
- [references/frontend-patterns.md](references/frontend-patterns.md) - Ref stale closure防止、動的イベント名、トークンリトライフロー
