# フロントエンド高度パターン

React + Tauriでの高度な実装パターンを解説します。

---

## 1. Ref による Stale Closure 防止

非同期処理やイベントリスナー内で最新の状態を参照するためにRefを使用。

### 問題のあるパターン

```tsx
// NG: クロージャが古い state をキャプチャ
const [isRetrying, setIsRetrying] = useState(false);

const handleAuthError = async () => {
  if (isRetrying) return; // 常に初期値 false を参照
  setIsRetrying(true);
  // ...
};
```

### 正しいパターン

```tsx
// OK: Ref で最新値を参照
const tokenRefreshAttemptedRef = useRef<boolean>(false);
const pendingRetryRef = useRef<{
  prompt: string;
  cwd: string;
  sessionId: string | null;
  model: string;
} | null>(null);

const handleAuthError = async (errorText: string) => {
  // Ref で無限ループ防止
  if (tokenRefreshAttemptedRef.current) {
    console.error("Token refresh already attempted");
    return;
  }
  tokenRefreshAttemptedRef.current = true;

  // リトライ情報を保存
  pendingRetryRef.current = {
    prompt: currentPrompt,
    cwd: currentCwd,
    sessionId,
    model,
  };

  // state 更新で useEffect をトリガー
  setShouldRetryAfterRefresh(true);
};

// useEffect でリトライ処理
useEffect(() => {
  if (!shouldRetryAfterRefresh) return;

  const retry = async () => {
    try {
      const refreshSuccess = await invoke<boolean>("refresh_claude_oauth_token");
      if (refreshSuccess && pendingRetryRef.current) {
        await invoke("restart_claude_agent");
        // リクエスト再試行
        await sendMessage(pendingRetryRef.current);
      }
    } finally {
      // クリーンアップ
      tokenRefreshAttemptedRef.current = false;
      pendingRetryRef.current = null;
      setShouldRetryAfterRefresh(false);
    }
  };

  retry();
}, [shouldRetryAfterRefresh]);
```

### 使用するRefの種類

| Ref | 用途 |
|-----|------|
| `tokenRefreshAttemptedRef` | リトライ無限ループ防止 |
| `pendingRetryRef` | リトライ時のリクエスト情報保持 |
| `lastSavedSessionRef` | セッション重複保存防止 |
| `finishHandledRef` | finish イベント重複処理防止 |
| `unlistenRef` | リスナー解除関数の保持 |

---

## 2. 動的イベント名とリスナー管理

requestIdごとに一意のイベント名を生成し、多重リクエストに対応。

```tsx
const sendMessage = async (prompt: string) => {
  // 1. リクエスト開始、requestId取得
  const requestId = await invoke<string>("start_claude_chat", {
    prompt,
    cwd,
    sessionId,
    model,
  });

  // 2. 動的イベント名でリスナー登録
  const eventName = `claude-chat-${requestId}`;

  const unlisten = await listen<MessageChunk>(eventName, (event) => {
    handleStreamChunk(event.payload);

    // 3. 完了条件でリスナー解除
    if (
      event.payload.type === "finish" ||
      event.payload.type === "error" ||
      event.payload.type === "auth-error"
    ) {
      unlisten();
    }
  });

  // 4. Refに保存（キャンセル用）
  unlistenRef.current = unlisten;
};

// キャンセル処理
const cancelChat = async () => {
  // リスナー解除
  if (unlistenRef.current) {
    unlistenRef.current();
    unlistenRef.current = null;
  }

  // Sidecarにキャンセル通知
  if (currentRequestIdRef.current) {
    await invoke("cancel_claude_chat", {
      requestId: currentRequestIdRef.current,
    });
  }
};
```

---

## 3. トークン更新→再起動→リトライの完全フロー

```
[auth-error イベント受信]
        │
        ▼
[tokenRefreshAttemptedRef チェック]
        │
        ├─ true → ログ出力して終了（無限ループ防止）
        │
        └─ false
             │
             ▼
     [pendingRetryRef に情報保存]
             │
             ▼
     [setShouldRetryAfterRefresh(true)]
             │
             ▼
     [useEffect トリガー]
             │
             ▼
     [refresh_claude_oauth_token 呼び出し]
             │
             ├─ 失敗 → エラー表示、再認証へ誘導
             │
             └─ 成功
                  │
                  ▼
          [restart_claude_agent 呼び出し]
                  │
                  ▼
          [pendingRetryRef のリクエストを再実行]
                  │
                  ▼
          [Ref をクリーンアップ]
```

### コード例

```tsx
// auth-error ハンドラー
const handleChunk = (chunk: MessageChunk) => {
  switch (chunk.type) {
    case "auth-error":
      if (!tokenRefreshAttemptedRef.current) {
        tokenRefreshAttemptedRef.current = true;
        pendingRetryRef.current = {
          prompt: lastPromptRef.current,
          cwd,
          sessionId,
          model: chatModel,
        };
        setShouldRetryAfterRefresh(true);
      }
      break;
    // ...
  }
};

// リトライ useEffect
useEffect(() => {
  if (!shouldRetryAfterRefresh) return;

  const performRetry = async () => {
    setIsRefreshing(true);
    setError(null);

    try {
      // 1. トークンリフレッシュ
      const refreshSuccess = await invoke<boolean>("refresh_claude_oauth_token");

      if (!refreshSuccess) {
        setError("トークンの更新に失敗しました。再認証が必要です。");
        setShowAuthDialog(true);
        return;
      }

      // 2. Sidecar再起動（新トークンを環境変数で渡す）
      await invoke("restart_claude_agent");

      // 3. リクエスト再試行
      if (pendingRetryRef.current) {
        const { prompt, cwd, sessionId, model } = pendingRetryRef.current;
        await startChat(prompt, cwd, sessionId, model);
      }
    } catch (err) {
      setError(`リトライ失敗: ${err}`);
    } finally {
      // 4. クリーンアップ
      tokenRefreshAttemptedRef.current = false;
      pendingRetryRef.current = null;
      setShouldRetryAfterRefresh(false);
      setIsRefreshing(false);
    }
  };

  performRetry();
}, [shouldRetryAfterRefresh]);
```

---

## 4. Finish イベント内での複合操作

finish イベント受信時に複数の非同期操作を実行。

```tsx
const handleFinish = async (chunk: MessageMetadataChunk) => {
  // 重複処理防止
  if (finishHandledRef.current) return;
  finishHandledRef.current = true;

  const { messageMetadata } = chunk;

  // 1. セッションID更新
  if (messageMetadata.sessionId) {
    setSessionId(messageMetadata.sessionId);
  }

  // 2. セッション保存（fire-and-forget）
  if (
    messageMetadata.sessionId &&
    lastSavedSessionRef.current !== messageMetadata.sessionId
  ) {
    lastSavedSessionRef.current = messageMetadata.sessionId;

    invoke("save_agent_session", {
      sessionId: messageMetadata.sessionId,
      title: messages[0]?.parts?.[0]?.text?.slice(0, 100) || "New Chat",
      totalCost: messageMetadata.totalCostUsd,
      inputTokens: messageMetadata.inputTokens,
      outputTokens: messageMetadata.outputTokens,
    }).catch((err) => {
      invoke("frontend_log", {
        level: "error",
        message: `Failed to save session: ${err}`,
      });
    });
  }

  // 3. メッセージ保存（fire-and-forget）
  const assistantMessage = messages.find(
    (m) => m.role === "assistant" && m.id === currentMessageId
  );
  if (assistantMessage) {
    invoke("save_agent_message", {
      sessionId: messageMetadata.sessionId,
      message: assistantMessage,
    }).catch(console.error);
  }

  // 4. ストリーミング状態解除
  setIsStreaming(false);

  // 5. リスナー解除
  if (unlistenRef.current) {
    unlistenRef.current();
    unlistenRef.current = null;
  }

  // 6. Ref リセット
  finishHandledRef.current = false;
};
```

---

## 5. 認証ステップ管理

OAuthフローをステップで管理。

```tsx
type AuthStep =
  | "idle"        // 初期状態
  | "browser"     // ブラウザ認証中
  | "code_input"  // コード入力待ち
  | "exchanging"; // トークン交換中

const [authStep, setAuthStep] = useState<AuthStep>("idle");

const startAuth = async () => {
  setAuthStep("browser");

  try {
    // OAuth開始（ブラウザが開く）
    const result = await invoke<OAuthStartResult>("start_claude_oauth");

    // コード入力待ちへ遷移
    setAuthStep("code_input");
  } catch (error) {
    setAuthStep("idle");
    setAuthError(error instanceof Error ? error.message : String(error));
  }
};

const submitCode = async (codeInput: string) => {
  setAuthStep("exchanging");

  try {
    // URLまたはコードからパラメータ抽出
    const { code, state } = extractCodeAndState(codeInput);

    // トークン交換
    await invoke("exchange_oauth_code", { code, state });

    // 認証完了
    setIsAuthenticated(true);
    setAuthStep("idle");
  } catch (error) {
    setAuthStep("code_input");
    setAuthError("認証に失敗しました");
  }
};

// コード抽出ヘルパー
function extractCodeAndState(input: string): { code: string; state?: string } {
  // URL形式の場合
  if (input.includes("code=")) {
    const url = new URL(input.replace("#", "?")); // # を ? に変換
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (code) return { code, state: state || undefined };
  }

  // コードのみの場合
  return { code: input.trim() };
}
```

---

## 6. Composio接続フック

```tsx
// use-composio-connection.ts
export function useComposioConnection(userId: string | undefined) {
  const [gmailConnected, setGmailConnected] = useState(false);
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 接続状態の取得
  const refreshStatus = useCallback(async () => {
    if (!userId) return;

    try {
      const status = await invoke<ComposioStatusResponse>("get_composio_status", {
        userId,
      });
      setGmailConnected(status.gmailConnected);
      setCalendarConnected(status.calendarConnected);
    } catch (err) {
      console.error("Failed to get Composio status:", err);
    }
  }, [userId]);

  // 初回マウント時に状態取得
  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  // 接続開始
  const connect = useCallback(
    async (toolkit: "GMAIL" | "GOOGLECALENDAR") => {
      if (!userId || isConnecting) return;

      setIsConnecting(true);
      setError(null);

      try {
        // 1. OAuth URL取得
        const response = await invoke<ComposioConnectResponse>(
          "start_composio_oauth",
          { userId, toolkit }
        );

        if (!response.success || !response.redirectUrl) {
          throw new Error(response.error || "Failed to start OAuth");
        }

        // 2. ブラウザで認証
        const { open } = await import("@tauri-apps/plugin-shell");
        await open(response.redirectUrl);

        // 3. 接続完了をポーリング（2分タイムアウト）
        const waitResponse = await invoke<ComposioConnectResponse>(
          "wait_composio_connection",
          {
            connectedAccountId: response.connectedAccountId,
            timeoutMs: 120000,
          }
        );

        if (!waitResponse.success) {
          throw new Error(waitResponse.error || "Connection failed");
        }

        // 4. 状態更新
        await refreshStatus();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setIsConnecting(false);
      }
    },
    [userId, isConnecting, refreshStatus]
  );

  // 切断
  const disconnect = useCallback(
    async (toolkit: "GMAIL" | "GOOGLECALENDAR") => {
      if (!userId) return;

      try {
        await invoke("disconnect_composio", { userId, toolkit });
        await refreshStatus();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [userId, refreshStatus]
  );

  return {
    gmailConnected,
    calendarConnected,
    isConnecting,
    error,
    connect,
    disconnect,
    refreshStatus,
  };
}
```

---

## 7. frontend_log コマンド

フロントエンドからRustのログシステムにログを出力。

```tsx
// ログ出力ヘルパー
async function log(level: "info" | "warn" | "error", message: string) {
  try {
    await invoke("frontend_log", { level, message });
  } catch {
    // フォールバック
    console[level](message);
  }
}

// 使用例
await log("info", `Session saved: ${sessionId}`);
await log("error", `Failed to save message: ${error}`);
```

```rust
// lib.rs
#[tauri::command]
pub fn frontend_log(level: String, message: String) {
    let timestamp = chrono::Local::now().format("%H:%M:%S%.3f");
    match level.as_str() {
        "info" => println!("[{}] [Frontend] {}", timestamp, message),
        "warn" => println!("[{}] [Frontend] WARN: {}", timestamp, message),
        "error" => eprintln!("[{}] [Frontend] ERROR: {}", timestamp, message),
        _ => println!("[{}] [Frontend] {}", timestamp, message),
    }
}
```
