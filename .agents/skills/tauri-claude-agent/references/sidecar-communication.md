# Tauri ↔ Node.js Sidecar 通信プロトコル

## アーキテクチャ

```
Tauri Rust Backend
    │
    ├─ stdin (JSON line) ──► Node.js Sidecar
    │
    └─ stdout (JSON line) ◄── Node.js Sidecar
           │
           ▼
    Tauri Event System ──► React Frontend
```

## Sidecar起動

```rust
use std::process::{Command, Stdio, Child, ChildStdin};
use std::sync::Mutex;

pub struct ClaudeAgentState {
    pub child: Mutex<Option<Child>>,
    pub stdin: Mutex<Option<ChildStdin>>,
}

pub fn ensure_sidecar_running(
    state: &ClaudeAgentState,
    oauth_token: &str,
    app_handle: &AppHandle,
) -> Result<(), String> {
    let mut child_guard = state.child.lock().unwrap();

    // 既に起動中か確認
    if let Some(ref mut child) = *child_guard {
        match child.try_wait() {
            Ok(None) => return Ok(()), // まだ動いている
            _ => {} // 終了済み、再起動
        }
    }

    // sidecarパス取得
    let sidecar_path = app_handle
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("sidecar")
        .join("dist")
        .join("index.js");

    // プロセス起動
    let mut child = Command::new("node")
        .arg(&sidecar_path)
        .env("CLAUDE_CODE_OAUTH_TOKEN", oauth_token)
        .env("COMPOSIO_API_KEY", std::env::var("COMPOSIO_API_KEY").unwrap_or_default())
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn sidecar: {}", e))?;

    let stdin = child.stdin.take();
    let stdout = child.stdout.take();

    // stdout読み取りスレッド起動
    if let Some(stdout) = stdout {
        spawn_stdout_reader(stdout, app_handle.clone());
    }

    *child_guard = Some(child);
    *state.stdin.lock().unwrap() = stdin;

    Ok(())
}
```

## stdout読み取り

```rust
use std::io::{BufRead, BufReader};
use std::thread;

fn spawn_stdout_reader(stdout: std::process::ChildStdout, app_handle: AppHandle) {
    thread::spawn(move || {
        let reader = BufReader::new(stdout);

        for line in reader.lines() {
            let line = match line {
                Ok(l) => l,
                Err(_) => break,
            };

            // 空行スキップ
            if line.trim().is_empty() {
                continue;
            }

            // JSONパース
            let msg: serde_json::Value = match serde_json::from_str(&line) {
                Ok(m) => m,
                Err(e) => {
                    eprintln!("JSON parse error: {}", e);
                    continue;
                }
            };

            // イベント発行
            let msg_type = msg.get("type").and_then(|t| t.as_str());
            let request_id = msg.get("requestId").and_then(|r| r.as_str());

            match (msg_type, request_id) {
                (Some("chunk"), Some(rid)) => {
                    let event_name = format!("claude-chat-{}", rid);
                    let _ = app_handle.emit(&event_name, msg.get("data"));
                }
                (Some("response"), Some(rid)) => {
                    let event_name = format!("claude-response-{}", rid);
                    let _ = app_handle.emit(&event_name, msg.get("data"));
                }
                (Some("error"), Some(rid)) => {
                    let event_name = format!("claude-error-{}", rid);
                    let _ = app_handle.emit(&event_name, msg.get("data"));
                }
                _ => {}
            }
        }
    });
}
```

## メッセージ形式

### リクエスト (Tauri → Sidecar)

```typescript
// チャットリクエスト
{
  type: "request",
  requestId: "uuid-v4",
  data: {
    prompt: string,
    cwd: string,
    sessionId?: string,  // 会話継続時
    model?: string,      // モデル指定
  }
}

// キャンセル
{
  type: "cancel",
  requestId: "uuid-v4"
}

// ナレッジ分析
{
  type: "analyze-knowledge",
  requestId: "uuid-v4",
  data: {
    content: string,
    title?: string,
    fileUrl?: string,
    fileName?: string,
  }
}

// Composio接続
{
  type: "composio-connect",
  requestId: "uuid-v4",
  data: {
    userId: string,
    toolkit: "GMAIL" | "GOOGLECALENDAR"
  }
}

// カレンダー操作
{
  type: "calendar-list-events",
  requestId: "uuid-v4",
  data: {
    userId: string,
    timeMin: string,  // ISO 8601
    timeMax: string,
  }
}
```

### レスポンス (Sidecar → Tauri)

```typescript
// ストリーミングチャンク
{
  type: "chunk",
  requestId: "uuid-v4",
  data: UIMessageChunk  // 下記参照
}

// 完了レスポンス（ワンショット）
{
  type: "response",
  requestId: "uuid-v4",
  data: KnowledgeAnalysisResult | CalendarEvent[] | ...
}

// エラー
{
  type: "error",
  requestId: "uuid-v4",
  data: {
    error: string,
    code?: string,
  }
}
```

## リクエスト送信

```rust
use std::io::Write;
use uuid::Uuid;

#[tauri::command]
pub async fn start_claude_chat(
    prompt: String,
    cwd: String,
    session_id: Option<String>,
    state: State<'_, ClaudeAgentState>,
    db: State<'_, Database>,
    app_handle: AppHandle,
) -> Result<String, String> {
    // トークン取得
    let oauth_token = get_oauth_token(&db)
        .ok_or("Not authenticated")?;

    // Sidecar起動確認
    ensure_sidecar_running(&state, &oauth_token, &app_handle)?;

    // リクエストID生成
    let request_id = Uuid::new_v4().to_string();

    // メッセージ作成
    let message = serde_json::json!({
        "type": "request",
        "requestId": &request_id,
        "data": {
            "prompt": prompt,
            "cwd": cwd,
            "sessionId": session_id,
        }
    });

    // 送信
    let mut stdin_guard = state.stdin.lock().unwrap();
    if let Some(ref mut stdin) = *stdin_guard {
        writeln!(stdin, "{}", message.to_string())
            .map_err(|e| format!("Write error: {}", e))?;
        stdin.flush().map_err(|e| format!("Flush error: {}", e))?;
    } else {
        return Err("Sidecar stdin not available".to_string());
    }

    // フロントエンドがこのIDでリッスンする
    Ok(request_id)
}
```

## キャンセル処理

```rust
#[tauri::command]
pub fn cancel_claude_chat(
    request_id: String,
    state: State<'_, ClaudeAgentState>,
) -> Result<(), String> {
    let message = serde_json::json!({
        "type": "cancel",
        "requestId": request_id,
    });

    let mut stdin_guard = state.stdin.lock().unwrap();
    if let Some(ref mut stdin) = *stdin_guard {
        writeln!(stdin, "{}", message.to_string())
            .map_err(|e| e.to_string())?;
        stdin.flush().map_err(|e| e.to_string())?;
    }

    Ok(())
}
```

## Sidecar再起動

```rust
#[tauri::command]
pub async fn restart_claude_agent(
    state: State<'_, ClaudeAgentState>,
    db: State<'_, Database>,
    app_handle: AppHandle,
) -> Result<(), String> {
    // 既存プロセス終了
    stop_claude_agent(&state)?;

    // 新トークンで再起動
    let oauth_token = get_oauth_token(&db)
        .ok_or("Not authenticated")?;

    ensure_sidecar_running(&state, &oauth_token, &app_handle)
}

#[tauri::command]
pub fn stop_claude_agent(
    state: State<'_, ClaudeAgentState>,
) -> Result<(), String> {
    let mut child_guard = state.child.lock().unwrap();

    if let Some(mut child) = child_guard.take() {
        let _ = child.kill();
        let _ = child.wait();
    }

    *state.stdin.lock().unwrap() = None;

    Ok(())
}
```

## ワンショットリクエスト（応答待ち）

```rust
use std::sync::mpsc;
use std::time::Duration;

#[tauri::command]
pub async fn analyze_knowledge(
    content: String,
    state: State<'_, ClaudeAgentState>,
    db: State<'_, Database>,
    app_handle: AppHandle,
) -> Result<KnowledgeAnalysisResult, String> {
    let oauth_token = get_oauth_token(&db).ok_or("Not authenticated")?;
    ensure_sidecar_running(&state, &oauth_token, &app_handle)?;

    let request_id = Uuid::new_v4().to_string();
    let event_name = format!("claude-response-{}", request_id);

    // 応答待ちチャネル
    let (tx, rx) = mpsc::channel::<Result<KnowledgeAnalysisResult, String>>();

    // リスナー登録
    let listener_id = app_handle.listen(&event_name, move |event| {
        let payload = event.payload();
        match serde_json::from_str::<KnowledgeAnalysisResult>(payload) {
            Ok(result) => { let _ = tx.send(Ok(result)); }
            Err(e) => { let _ = tx.send(Err(e.to_string())); }
        }
    });

    // リクエスト送信
    let message = serde_json::json!({
        "type": "analyze-knowledge",
        "requestId": &request_id,
        "data": { "content": content }
    });

    {
        let mut stdin_guard = state.stdin.lock().unwrap();
        if let Some(ref mut stdin) = *stdin_guard {
            writeln!(stdin, "{}", message.to_string()).map_err(|e| e.to_string())?;
            stdin.flush().map_err(|e| e.to_string())?;
        }
    }

    // タイムアウト付き待機
    let result = rx.recv_timeout(Duration::from_secs(60))
        .map_err(|_| "Analysis timeout")?;

    // リスナー解除
    app_handle.unlisten(listener_id);

    result
}
```
