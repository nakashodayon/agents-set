# OAuth認証フロー詳細

## エンドポイント

| 項目 | 値 |
|------|-----|
| Auth URL | `https://claude.ai/oauth/authorize` |
| Token URL | `https://console.anthropic.com/v1/oauth/token` |
| Client ID | `9d1c250a-e61b-44d9-88ed-5944d1962f5e` |
| Redirect URI | `https://console.anthropic.com/oauth/code/callback` |
| Scopes | `org:create_api_key user:profile user:inference` |

## PKCE実装

### Code Verifier生成

```rust
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::RngCore;

fn generate_code_verifier() -> String {
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}
```

### Code Challenge生成

```rust
use sha2::{Sha256, Digest};

fn generate_code_challenge(verifier: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let hash = hasher.finalize();
    URL_SAFE_NO_PAD.encode(hash)
}
```

## 認証フロー

### 1. OAuth開始

```rust
#[tauri::command]
pub async fn start_claude_oauth(
    state: State<'_, AppState>,
) -> Result<String, String> {
    let code_verifier = generate_code_verifier();
    let code_challenge = generate_code_challenge(&code_verifier);

    // verifierを保存（後でtoken交換時に使用）
    *state.oauth_verifier.lock().unwrap() = Some(code_verifier);

    let auth_url = format!(
        "{}?response_type=code&client_id={}&redirect_uri={}&scope={}&code_challenge={}&code_challenge_method=S256",
        CLAUDE_AUTH_URL,
        CLAUDE_CLIENT_ID,
        urlencoding::encode(CLAUDE_REDIRECT_URI),
        urlencoding::encode(CLAUDE_SCOPES),
        code_challenge
    );

    // ブラウザで開く
    open::that(&auth_url).map_err(|e| e.to_string())?;

    // コールバックサーバー起動
    start_oauth_callback_server(state).await
}
```

### 2. コールバックサーバー

```rust
async fn start_oauth_callback_server(
    state: State<'_, AppState>,
) -> Result<String, String> {
    let listener = TcpListener::bind("127.0.0.1:21322")
        .map_err(|e| e.to_string())?;

    // タイムアウト付きで接続待ち
    listener.set_nonblocking(true)?;
    let start = Instant::now();
    let timeout = Duration::from_secs(300); // 5分

    loop {
        if start.elapsed() > timeout {
            return Err("OAuth timeout".to_string());
        }

        match listener.accept() {
            Ok((mut stream, _)) => {
                let mut buffer = [0; 4096];
                stream.read(&mut buffer)?;

                let request = String::from_utf8_lossy(&buffer);
                if let Some(code) = extract_oauth_code(&request) {
                    // 成功レスポンス返す
                    let response = "HTTP/1.1 200 OK\r\n\r\n認証成功！このタブを閉じてください。";
                    stream.write_all(response.as_bytes())?;

                    return Ok(code);
                }
            }
            Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                std::thread::sleep(Duration::from_millis(100));
            }
            Err(e) => return Err(e.to_string()),
        }
    }
}

fn extract_oauth_code(request: &str) -> Option<String> {
    // GET /?code=xxx HTTP/1.1 からcodeを抽出
    let url_part = request.lines().next()?;
    let path = url_part.split_whitespace().nth(1)?;
    let url = url::Url::parse(&format!("http://localhost{}", path)).ok()?;
    url.query_pairs()
        .find(|(k, _)| k == "code")
        .map(|(_, v)| v.to_string())
}
```

### 3. トークン交換

```rust
#[tauri::command]
pub async fn exchange_oauth_code(
    code: String,
    state: State<'_, AppState>,
    db: State<'_, Database>,
) -> Result<(), String> {
    let code_verifier = state.oauth_verifier.lock().unwrap()
        .take()
        .ok_or("No code verifier found")?;

    let client = reqwest::Client::new();
    let response = client
        .post(CLAUDE_TOKEN_URL)
        .header("Content-Type", "application/json")
        .json(&serde_json::json!({
            "grant_type": "authorization_code",
            "client_id": CLAUDE_CLIENT_ID,
            "code": code,
            "redirect_uri": CLAUDE_REDIRECT_URI,
            "code_verifier": code_verifier,
        }))
        .timeout(Duration::from_secs(30))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("Token exchange failed: {}", error_text));
    }

    let token_response: TokenResponse = response.json().await
        .map_err(|e| e.to_string())?;

    // DBに保存
    save_oauth_token(&db, &token_response)?;

    Ok(())
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    token_type: String,
}
```

## セキュリティ考慮事項

1. **PKCE必須**: 認可コード横取り攻撃を防ぐ
2. **State Parameter**: CSRF対策（オプション、追加推奨）
3. **Localhost Only**: コールバックは127.0.0.1のみ
4. **短時間タイムアウト**: 認証待ちは5分まで
