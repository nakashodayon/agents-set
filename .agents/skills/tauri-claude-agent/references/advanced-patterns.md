# 高度な実装パターン

調査で発見された、基本スキルに含まれていない重要なパターンを補足します。

---

## 1. API KEY認証方式（OAuth以外）

OAuthに加えて、API KEY方式もサポートされています。

### スキーマ

```sql
CREATE TABLE claude_credentials (
    id TEXT PRIMARY KEY,
    auth_type TEXT NOT NULL,        -- 'oauth' | 'api_key'
    api_key TEXT,                   -- API KEY方式用
    access_token TEXT,              -- OAuth用
    refresh_token TEXT,
    -- ...
);
```

### Rustコマンド

```rust
#[tauri::command]
pub async fn validate_claude_api_key(api_key: String) -> AppResult<bool> {
    let client = reqwest::Client::new();
    let response = client
        .get("https://api.anthropic.com/v1/models")
        .header("x-api-key", &api_key)
        .header("anthropic-version", "2023-06-01")
        .timeout(Duration::from_secs(10))
        .send()
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?;

    Ok(response.status().is_success())
}

#[tauri::command]
pub fn save_claude_api_key(
    api_key: String,
    db: State<'_, Database>,
) -> AppResult<()> {
    let conn = db.connection();
    let now = chrono::Utc::now().to_rfc3339();
    let id = uuid::Uuid::new_v4().to_string();

    // Single Credential Model: 既存を削除して新規挿入
    conn.execute("DELETE FROM claude_credentials", [])?;
    conn.execute(
        "INSERT INTO claude_credentials (id, auth_type, api_key, created_at, updated_at)
         VALUES (?1, 'api_key', ?2, ?3, ?3)",
        rusqlite::params![id, api_key, now],
    )?;

    Ok(())
}
```

---

## 2. PKCE State Fallback

Claude OAuthがstateパラメータを改変する可能性への対応。

```rust
// claude_auth.rs
fn find_pending_state(state: &str) -> Option<OAuthPendingState> {
    let mut oauth_state = OAUTH_STATE.lock().unwrap();

    // 1. 完全一致を試す
    if let Some(pending) = oauth_state.remove(state) {
        return Some(pending);
    }

    // 2. フォールバック: 唯一のペンディング状態があれば使用
    //    （Claude が state を改変した場合の対応）
    if oauth_state.len() == 1 {
        let key = oauth_state.keys().next().unwrap().clone();
        return oauth_state.remove(&key);
    }

    None
}
```

**理由**: Claude OAuthサーバーが `state` パラメータを変更して返すケースがあるため。

---

## 3. Mutex ライフタイム制御（async/await境界）

`Mutex<rusqlite::Connection>` は `Send` を実装していないため、`.await` の境界を越えられません。

```rust
// NG: MutexGuard が await を跨ぐ
pub async fn refresh_token(db: State<'_, Database>) -> AppResult<()> {
    let conn = db.connection(); // MutexGuard取得
    let refresh_token: String = conn.query_row(...)?;

    // ここで conn (MutexGuard) がまだ生きている
    let response = client.post(url).send().await?;  // コンパイルエラー！
}

// OK: スコープで早期ドロップ
pub async fn refresh_token(db: State<'_, Database>) -> AppResult<()> {
    let refresh_token = {
        let conn = db.connection(); // MutexGuard取得
        conn.query_row(...)?
    }; // ここで MutexGuard ドロップ

    // await 前に Guard は解放済み
    let response = client.post(url).send().await?;
}
```

---

## 4. OpenAI フォールバック分析

ナレッジ分析はOpenAI → Claude SDK → 簡易の3段階フォールバック。

```typescript
// index.ts
async function analyzeKnowledge(request: AnalyzeRequest): Promise<Result> {
  const openaiApiKey = process.env.OPENAI_API_KEY;
  const oauthToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;

  let result: Result | null = null;

  // 1. OpenAI を優先（高速・安定）
  if (openaiApiKey) {
    try {
      result = await runOpenAIAnalysis(request, openaiApiKey);
    } catch (error) {
      console.error("[Sidecar] OpenAI analysis failed:", error);
    }
  }

  // 2. 失敗時は Claude SDK で再試行
  if (!result && oauthToken) {
    try {
      result = await runClaudeAnalysis(request, oauthToken);
    } catch (error) {
      console.error("[Sidecar] Claude analysis failed:", error);
    }
  }

  // 3. 最終フォールバック（タイトル＋要約のみ）
  if (!result) {
    result = buildFallbackResult(request.content);
  }

  return result;
}
```

### OpenAI JSON Schema モード

```typescript
const response = await fetch("https://api.openai.com/v1/chat/completions", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  },
  body: JSON.stringify({
    model: "gpt-4.1-mini",
    messages: [...],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "knowledge_analysis",
        schema: knowledgeAnalysisSchema,  // 同じスキーマを使用
      },
    },
  }),
});
```

---

## 5. 複数.envパス検索

Sidecarは複数のパスから.envを検索します。

```typescript
// index.ts
const envPaths = [
  path.resolve(__dirname, ".env"),                    // dist/.env
  path.resolve(__dirname, "..", ".env"),              // sidecar/.env
  path.resolve(__dirname, "..", "..", ".env"),        // src-tauri/.env
  path.resolve(__dirname, "..", "..", "..", ".env"),  // desktop/.env
];

for (const envPath of envPaths) {
  const result = dotenv.config({ path: envPath });
  if (!result.error) {
    console.error(`[Sidecar] Loaded env from: ${envPath}`);
    break;
  }
}
```

**理由**: 開発時とビルド後でパス構造が異なるため。

---

## 6. Composioセッションキャッシュ

30分間のセッション再利用でパフォーマンス向上。

```typescript
// composio.ts
const SESSION_EXPIRY_MS = 30 * 60 * 1000; // 30分

interface ComposioSession {
  session: any;
  mcpServer: McpServer;
  createdAt: number;
}

const sessionCache = new Map<string, ComposioSession>();

async function getComposioSession(userId: string): Promise<ComposioSession> {
  // キャッシュから取得（有効期限チェック）
  const cached = sessionCache.get(userId);
  if (cached && Date.now() - cached.createdAt < SESSION_EXPIRY_MS) {
    return cached;
  }

  // 新規セッション作成
  const composio = getComposioInstance();
  const session = await composio.create(userId);
  const tools = await session.tools();

  const mcpServer = createSdkMcpServer({
    name: "composio",
    version: "1.0.0",
    tools: tools as any,
  });

  const newSession = { session, mcpServer, createdAt: Date.now() };
  sessionCache.set(userId, newSession);

  return newSession;
}

// トークン更新時にキャッシュクリア
function clearSessionCache(userId: string) {
  sessionCache.delete(userId);
}
```

---

## 7. "ready" メッセージタイプ

Sidecar起動完了をRustに通知。

```typescript
// index.ts
async function main() {
  // 初期化処理...

  // 起動完了シグナル
  console.log(JSON.stringify({ type: "ready" }));

  // メインループ開始
  for await (const line of rl) {
    // ...
  }
}
```

```rust
// claude_agent.rs
fn spawn_stdout_reader(stdout: ChildStdout, app_handle: AppHandle) {
    thread::spawn(move || {
        let reader = BufReader::new(stdout);

        for line in reader.lines().map_while(Result::ok) {
            let msg: Value = serde_json::from_str(&line)?;

            match msg.get("type").and_then(|t| t.as_str()) {
                Some("ready") => {
                    // Sidecar準備完了
                    app_handle.emit("sidecar-ready", ());
                }
                Some("chunk") => { /* ... */ }
                _ => {}
            }
        }
    });
}
```

---

## 8. 思考ブロック（Thinking）のストリーミング

Claude SDKの思考プロセスを表示。

```typescript
// types.ts に追加
type UIMessageChunk =
  // ... 既存のチャンク
  | { type: "thinking-start"; id: string }
  | { type: "thinking-delta"; id: string; delta: string }
  | { type: "thinking-end"; id: string };

// index.ts のストリーム処理
case "content_block_start": {
  const block = event.content_block;

  if (block.type === "thinking") {
    currentThinkingId = block.id || crypto.randomUUID();
    sendChunk(requestId, {
      type: "thinking-start",
      id: currentThinkingId,
    });
  }
  break;
}

case "content_block_delta": {
  const delta = event.delta;

  if (delta.type === "thinking_delta" && currentThinkingId) {
    sendChunk(requestId, {
      type: "thinking-delta",
      id: currentThinkingId,
      delta: delta.thinking,
    });
  }
  break;
}

case "content_block_stop": {
  if (currentThinkingId) {
    sendChunk(requestId, {
      type: "thinking-end",
      id: currentThinkingId,
    });
    currentThinkingId = null;
  }
  break;
}
```

### フロントエンドでの表示

```tsx
// agent.tsx
{message.thinking && (
  <details className="mb-2 text-sm text-gray-500">
    <summary className="cursor-pointer">思考プロセス</summary>
    <pre className="mt-1 whitespace-pre-wrap">{message.thinking}</pre>
  </details>
)}
```

---

## 9. タイムアウト設定一覧（完全版）

```typescript
// index.ts
const ANALYSIS_TIMEOUT_MS = 45000;    // 分析全体
const FALLBACK_TIMEOUT_MS = 15000;    // Claude SDK フォールバック

// タイムアウト設定一覧
| 処理 | タイムアウト | 備考 |
|-----|-----------|------|
| 分析全体 | 45秒 | ANALYSIS_TIMEOUT_MS |
| Claude SDK分析 | 15秒 | FALLBACK_TIMEOUT_MS |
| 分析結果待機（Rust側） | 60秒 | mpsc recv_timeout |
| OAuth初期化 | 30秒 | |
| APIキー検証 | 10秒 | |
| トークンリフレッシュ | 30秒 | |
| Composio OAuth開始 | 30秒 | |
| Composio 接続完了 | 120秒 | デフォルト、指定可能 |
| カレンダー操作 | 30秒 | |
```
