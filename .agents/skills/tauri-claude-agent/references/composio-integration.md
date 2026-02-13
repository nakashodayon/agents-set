# Composio / MCP Server 統合

## 概要

ComposioはGmail、Google Calendar等の外部サービスをMCP Serverとして統合するためのプラットフォーム。
Claude Agents SDKと組み合わせることで、AIエージェントが外部サービスを操作可能になる。

## セットアップ

### 依存関係

```json
{
  "dependencies": {
    "@composio/core": "^0.5.0",
    "@composio/claude-agent-sdk": "^0.5.0"
  }
}
```

### 環境変数

```env
COMPOSIO_API_KEY=your_api_key
COMPOSIO_GMAIL_AUTH_CONFIG_ID=your_gmail_config_id
COMPOSIO_CALENDAR_AUTH_CONFIG_ID=your_calendar_config_id
```

## Composioインスタンス作成

```typescript
import { Composio } from "@composio/core";
import { ClaudeAgentSDKProvider } from "@composio/claude-agent-sdk";

let composioInstance: Composio | null = null;

export function getComposioInstance(): Composio {
  if (!composioInstance) {
    const apiKey = process.env.COMPOSIO_API_KEY;
    if (!apiKey) {
      throw new Error("COMPOSIO_API_KEY not set");
    }

    composioInstance = new Composio({
      apiKey,
      provider: new ClaudeAgentSDKProvider(),
    });
  }
  return composioInstance;
}
```

## OAuth接続フロー

### 1. 接続開始

```typescript
export async function initiateConnection(
  userId: string,
  toolkit: "GMAIL" | "GOOGLECALENDAR",
): Promise<{
  success: boolean;
  redirectUrl?: string;
  connectedAccountId?: string;
  error?: string;
}> {
  const composio = getComposioInstance();

  // Auth Config IDを取得
  const authConfigId = toolkit === "GMAIL"
    ? process.env.COMPOSIO_GMAIL_AUTH_CONFIG_ID
    : process.env.COMPOSIO_CALENDAR_AUTH_CONFIG_ID;

  if (!authConfigId) {
    return {
      success: false,
      error: `Auth config ID not set for ${toolkit}`,
    };
  }

  try {
    const connRequest = await composio.connectedAccounts.initiate(
      userId,
      authConfigId,
    );

    return {
      success: true,
      redirectUrl: connRequest.redirectUrl,
      connectedAccountId: connRequest.connectedAccountId,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
```

### 2. 接続完了待ち（ポーリング）

```typescript
export async function waitForConnection(
  connectedAccountId: string,
  timeoutMs: number = 120000, // 2分
): Promise<{
  success: boolean;
  connectedAccountId?: string;
  error?: string;
}> {
  const composio = getComposioInstance();
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    try {
      const connection = await composio.connectedAccounts.get(
        connectedAccountId,
      );

      if (connection.status === "ACTIVE") {
        return {
          success: true,
          connectedAccountId,
        };
      }

      if (connection.status === "FAILED") {
        return {
          success: false,
          error: "Connection failed",
        };
      }

      // 2秒待機して再チェック
      await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  return {
    success: false,
    error: "Connection timeout",
  };
}
```

### 3. 接続状態確認

```typescript
export async function checkConnectionStatus(
  userId: string,
  toolkit: "GMAIL" | "GOOGLECALENDAR",
): Promise<{
  isConnected: boolean;
  connectedAccountId?: string;
}> {
  const composio = getComposioInstance();

  try {
    const connections = await composio.connectedAccounts.list({
      userId,
      appName: toolkit,
    });

    const activeConnection = connections.find(
      conn => conn.status === "ACTIVE",
    );

    return {
      isConnected: !!activeConnection,
      connectedAccountId: activeConnection?.id,
    };
  } catch {
    return { isConnected: false };
  }
}
```

## ツール実行

### Google Calendar

```typescript
export async function listCalendarEvents(
  userId: string,
  timeMin: string,
  timeMax: string,
  calendarId: string = "primary",
  maxResults: number = 50,
): Promise<CalendarEvent[]> {
  const composio = getComposioInstance();

  const result = await composio.tools.execute(
    "GOOGLECALENDAR_LIST_EVENTS",
    {
      arguments: {
        calendar_id: calendarId,
        time_min: timeMin,
        time_max: timeMax,
        max_results: maxResults,
        single_events: true,
        order_by: "startTime",
      },
      userId,
      dangerouslySkipVersionCheck: true,
    },
  );

  return parseCalendarEvents(result);
}

export async function createCalendarEvent(
  userId: string,
  event: {
    summary: string;
    description?: string;
    startDateTime: string;
    endDateTime: string;
    timeZone?: string;
    calendarId?: string;
  },
): Promise<{ success: boolean; eventId?: string; error?: string }> {
  const composio = getComposioInstance();

  try {
    const result = await composio.tools.execute(
      "GOOGLECALENDAR_CREATE_EVENT",
      {
        arguments: {
          calendar_id: event.calendarId || "primary",
          summary: event.summary,
          description: event.description,
          start_datetime: event.startDateTime,
          end_datetime: event.endDateTime,
          timezone: event.timeZone || "Asia/Tokyo",
        },
        userId,
        dangerouslySkipVersionCheck: true,
      },
    );

    return {
      success: true,
      eventId: result.id,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function deleteCalendarEvent(
  userId: string,
  eventId: string,
  calendarId: string = "primary",
): Promise<{ success: boolean; error?: string }> {
  const composio = getComposioInstance();

  try {
    await composio.tools.execute(
      "GOOGLECALENDAR_DELETE_EVENT",
      {
        arguments: {
          calendar_id: calendarId,
          event_id: eventId,
        },
        userId,
        dangerouslySkipVersionCheck: true,
      },
    );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
```

### Gmail

```typescript
export async function listGmailMessages(
  userId: string,
  query?: string,
  maxResults: number = 20,
): Promise<GmailMessage[]> {
  const composio = getComposioInstance();

  const result = await composio.tools.execute(
    "GMAIL_LIST_MESSAGES",
    {
      arguments: {
        q: query,
        max_results: maxResults,
      },
      userId,
      dangerouslySkipVersionCheck: true,
    },
  );

  return parseGmailMessages(result);
}

export async function sendGmailMessage(
  userId: string,
  message: {
    to: string;
    subject: string;
    body: string;
  },
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const composio = getComposioInstance();

  try {
    const result = await composio.tools.execute(
      "GMAIL_SEND_MESSAGE",
      {
        arguments: {
          to: message.to,
          subject: message.subject,
          body: message.body,
        },
        userId,
        dangerouslySkipVersionCheck: true,
      },
    );

    return {
      success: true,
      messageId: result.id,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
```

## MCP Server統合

### Claude Agents SDKにMCP Serverを追加

```typescript
import { createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk/mcp";

export async function getMcpServers(userId: string) {
  const composio = getComposioInstance();
  const mcpServers: Record<string, unknown> = {};

  try {
    // Composioからツールを取得
    const tools = await composio.tools.get({
      userId,
      apps: ["GMAIL", "GOOGLECALENDAR"],
    });

    if (tools.length > 0) {
      // MCP Server作成
      const composioMcpServer = createSdkMcpServer({
        name: "composio",
        version: "1.0.0",
        tools: tools.map(tool => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.inputSchema,
          handler: async (input: unknown) => {
            const result = await composio.tools.execute(tool.name, {
              arguments: input,
              userId,
              dangerouslySkipVersionCheck: true,
            });
            return JSON.stringify(result);
          },
        })),
      });

      mcpServers.composio = composioMcpServer;
    }
  } catch (error) {
    console.error("Failed to get Composio tools:", error);
  }

  return mcpServers;
}
```

### チャットリクエストでの使用

```typescript
async function handleChatRequest(request: ChatRequest) {
  const oauthToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;
  const mcpServers = await getMcpServers(request.userId);

  const queryStream = claudeQuery({
    prompt: request.prompt,
    options: {
      cwd: request.cwd,
      env: {
        ...process.env,
        CLAUDE_CODE_OAUTH_TOKEN: oauthToken,
      },
      permissionMode: "bypassPermissions",
      mcpServers,  // ここにComposioツールが含まれる
      systemPrompt: {
        type: "preset",
        preset: "claude_code",
      },
    },
  });

  // ストリーム処理...
}
```

## Tauri側のコマンド

```rust
#[tauri::command]
pub async fn composio_connect(
    user_id: String,
    toolkit: String,
    state: State<'_, ClaudeAgentState>,
    db: State<'_, Database>,
    app_handle: AppHandle,
) -> Result<ComposioConnectResult, String> {
    let oauth_token = get_oauth_token(&db).ok_or("Not authenticated")?;
    ensure_sidecar_running(&state, &oauth_token, &app_handle)?;

    let request_id = Uuid::new_v4().to_string();
    let event_name = format!("claude-response-{}", request_id);

    let (tx, rx) = mpsc::channel();

    let listener_id = app_handle.listen(&event_name, move |event| {
        let result: ComposioConnectResult = serde_json::from_str(event.payload()).unwrap();
        let _ = tx.send(result);
    });

    let message = serde_json::json!({
        "type": "composio-connect",
        "requestId": &request_id,
        "data": {
            "userId": user_id,
            "toolkit": toolkit,
        }
    });

    // 送信
    {
        let mut stdin_guard = state.stdin.lock().unwrap();
        if let Some(ref mut stdin) = *stdin_guard {
            writeln!(stdin, "{}", message.to_string()).map_err(|e| e.to_string())?;
            stdin.flush().map_err(|e| e.to_string())?;
        }
    }

    // 応答待ち（2分タイムアウト）
    let result = rx.recv_timeout(Duration::from_secs(120))
        .map_err(|_| "Connection timeout")?;

    app_handle.unlisten(listener_id);

    Ok(result)
}

#[derive(Serialize, Deserialize)]
pub struct ComposioConnectResult {
    pub success: bool,
    pub redirect_url: Option<String>,
    pub connected_account_id: Option<String>,
    pub error: Option<String>,
}
```
