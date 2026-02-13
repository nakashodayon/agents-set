# トークン管理・リフレッシュ

## ストレージ設計

### なぜSQLiteか（キーチェーン不使用）

macOSキーチェーンを使用すると、アクセス時にパスワードプロンプトが表示される。
UX向上のためSQLiteに保存し、DBファイル自体のパーミッションで保護する。

### スキーマ

```sql
CREATE TABLE IF NOT EXISTS claude_credentials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    auth_type TEXT NOT NULL DEFAULT 'oauth',
    email TEXT,
    account_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_claude_credentials_auth_type ON claude_credentials(auth_type);
```

## トークン保存

```rust
pub fn save_oauth_token(
    db: &Database,
    token_response: &TokenResponse,
) -> Result<(), String> {
    let conn = db.connection();
    let now = chrono::Utc::now().to_rfc3339();

    // 既存のOAuthトークンを削除（1ユーザー1トークン）
    conn.execute(
        "DELETE FROM claude_credentials WHERE auth_type = 'oauth'",
        [],
    ).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO claude_credentials (access_token, refresh_token, auth_type, updated_at)
         VALUES (?1, ?2, 'oauth', ?3)",
        rusqlite::params![
            token_response.access_token,
            token_response.refresh_token,
            now,
        ],
    ).map_err(|e| e.to_string())?;

    Ok(())
}
```

## トークン取得

```rust
pub fn get_oauth_token(db: &Database) -> Option<String> {
    let conn = db.connection();
    conn.query_row(
        "SELECT access_token FROM claude_credentials
         WHERE auth_type = 'oauth'
         ORDER BY updated_at DESC LIMIT 1",
        [],
        |row| row.get(0),
    ).ok()
}

pub fn get_refresh_token(db: &Database) -> Option<String> {
    let conn = db.connection();
    conn.query_row(
        "SELECT refresh_token FROM claude_credentials
         WHERE auth_type = 'oauth' AND refresh_token IS NOT NULL
         ORDER BY updated_at DESC LIMIT 1",
        [],
        |row| row.get(0),
    ).ok()
}

#[tauri::command]
pub fn has_refresh_token(db: State<'_, Database>) -> bool {
    get_refresh_token(&db).is_some()
}
```

## トークンリフレッシュ

```rust
#[tauri::command]
pub async fn refresh_claude_oauth_token(
    db: State<'_, Database>,
) -> Result<(), String> {
    let refresh_token = get_refresh_token(&db)
        .ok_or("No refresh token available")?;

    let client = reqwest::Client::new();
    let response = client
        .post(CLAUDE_TOKEN_URL)
        .header("Content-Type", "application/json")
        .json(&serde_json::json!({
            "grant_type": "refresh_token",
            "client_id": CLAUDE_CLIENT_ID,
            "refresh_token": refresh_token,
        }))
        .timeout(Duration::from_secs(30))
        .send()
        .await
        .map_err(|e| format!("Refresh request failed: {}", e))?;

    if !response.status().is_success() {
        let status = response.status();
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Refresh failed ({}): {}", status, error_text));
    }

    let token_response: TokenResponse = response.json().await
        .map_err(|e| format!("Parse error: {}", e))?;

    // DBを更新
    update_oauth_token(&db, &token_response)?;

    Ok(())
}

fn update_oauth_token(
    db: &Database,
    token_response: &TokenResponse,
) -> Result<(), String> {
    let conn = db.connection();
    let now = chrono::Utc::now().to_rfc3339();

    // refresh_tokenが返ってこない場合は既存を維持
    if let Some(new_refresh) = &token_response.refresh_token {
        conn.execute(
            "UPDATE claude_credentials
             SET access_token = ?1, refresh_token = ?2, updated_at = ?3
             WHERE auth_type = 'oauth'",
            rusqlite::params![token_response.access_token, new_refresh, now],
        ).map_err(|e| e.to_string())?;
    } else {
        conn.execute(
            "UPDATE claude_credentials
             SET access_token = ?1, updated_at = ?2
             WHERE auth_type = 'oauth'",
            rusqlite::params![token_response.access_token, now],
        ).map_err(|e| e.to_string())?;
    }

    Ok(())
}
```

## トークン削除（ログアウト）

```rust
#[tauri::command]
pub fn clear_claude_credentials(db: State<'_, Database>) -> Result<(), String> {
    let conn = db.connection();
    conn.execute(
        "DELETE FROM claude_credentials WHERE auth_type = 'oauth'",
        [],
    ).map_err(|e| e.to_string())?;
    Ok(())
}
```

## リフレッシュフロー図

```
[Chat Request]
     │
     ▼
[get_oauth_token()]
     │
     ├─ None → [認証フロー開始]
     │
     └─ Some(token)
          │
          ▼
     [Sidecar実行]
          │
          ├─ 成功 → [応答返却]
          │
          └─ auth-error検出
               │
               ▼
          [refresh_claude_oauth_token()]
               │
               ├─ 成功 → [restart_claude_agent()] → [再実行]
               │
               └─ 失敗 → [clear_credentials] → [再認証フロー]
```

## ベストプラクティス

1. **Sidecar再起動**: トークン更新後は必ずSidecarを再起動
2. **エラーログ**: リフレッシュ失敗時はステータスコードを記録
3. **フォールバック**: リフレッシュ不可時は再認証へ誘導
4. **並行制御**: 同時リフレッシュ要求をMutexで制御
