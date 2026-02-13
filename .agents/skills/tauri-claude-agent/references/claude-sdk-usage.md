# Claude Agents SDK 使用方法

## セットアップ

```typescript
// Dynamic importを使用（ESM対応）
const sdk = await import("@anthropic-ai/claude-agent-sdk");
const claudeQuery = sdk.query;
```

## 基本的な使用方法

```typescript
import type { QueryOptions } from "@anthropic-ai/claude-agent-sdk";

const oauthToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;

const options: QueryOptions = {
  // 作業ディレクトリ（ツール実行時の基準）
  cwd: "/path/to/project",

  // 環境変数（トークン必須）
  env: {
    ...process.env,
    CLAUDE_CODE_OAUTH_TOKEN: oauthToken,
  },

  // 権限モード
  permissionMode: "bypassPermissions",
  allowDangerouslySkipPermissions: true,

  // システムプロンプト
  systemPrompt: {
    type: "preset",
    preset: "claude_code",
  },

  // 部分メッセージを含める
  includePartialMessages: true,

  // MCP Servers（オプション）
  mcpServers: {
    composio: composioMcpServer,
  },
};

const queryStream = claudeQuery({
  prompt: "ユーザーのプロンプト",
  options,
});
```

## セッション継続

```typescript
// 前回のsessionIdを渡して会話を継続
const options: QueryOptions = {
  ...baseOptions,
  resume: previousSessionId, // 重要
};
```

## モデル指定

```typescript
const options: QueryOptions = {
  ...baseOptions,
  model: "claude-sonnet-4-20250514",
  // または
  model: "claude-opus-4-20250514",
};
```

## 構造化出力

```typescript
const schema = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
  },
  required: ["title", "summary"],
};

const options: QueryOptions = {
  ...baseOptions,
  maxTurns: 1, // 1回で完了
  outputFormat: {
    type: "json_schema",
    schema: schema,
  },
};
```

## ツール使用制御

```typescript
const options: QueryOptions = {
  ...baseOptions,

  // ツール使用の許可/拒否をカスタム
  canUseTool: async (tool, input, options) => {
    // 特定ツールを禁止
    if (tool.name === "dangerous_tool") {
      return {
        behavior: "deny",
        message: "This tool is not allowed.",
      };
    }

    // 許可（確認なし）
    return { behavior: "allow" };
  },
};
```

### 全ツール禁止（分析用）

```typescript
const options: QueryOptions = {
  ...baseOptions,
  canUseTool: async () => ({
    behavior: "deny",
    message: "Tool use is disabled for this request.",
  }),
};
```

## ストリーム処理

```typescript
for await (const message of queryStream) {
  switch (message.type) {
    case "stream_event": {
      const event = message.event;
      handleStreamEvent(event);
      break;
    }

    case "result": {
      // 最終結果
      const { sessionId, inputTokens, outputTokens, totalCostUsd } = message;
      handleResult(message);
      break;
    }
  }
}
```

## イベントタイプ詳細

### content_block_start

```typescript
case "content_block_start": {
  const contentBlock = event.content_block;

  if (contentBlock.type === "text") {
    // テキストブロック開始
    startTextBlock(contentBlock.id);
  }

  if (contentBlock.type === "tool_use") {
    // ツール呼び出し開始
    startToolUse(contentBlock.id, contentBlock.name);
  }

  if (contentBlock.type === "thinking") {
    // 思考プロセス開始
    startThinking(contentBlock.id);
  }
  break;
}
```

### content_block_delta

```typescript
case "content_block_delta": {
  const delta = event.delta;

  if (delta.type === "text_delta") {
    appendText(delta.text);
  }

  if (delta.type === "input_json_delta") {
    appendToolInput(delta.partial_json);
  }

  if (delta.type === "thinking_delta") {
    appendThinking(delta.thinking);
  }
  break;
}
```

### content_block_stop

```typescript
case "content_block_stop": {
  // ブロック完了
  endCurrentBlock();
  break;
}
```

## AbortController

```typescript
const abortController = new AbortController();

const options: QueryOptions = {
  ...baseOptions,
  abortController,
};

// キャンセル
setTimeout(() => {
  abortController.abort();
}, 30000);

// または外部からのキャンセル
function cancelRequest() {
  abortController.abort();
}
```

## エラーハンドリング

```typescript
try {
  for await (const message of queryStream) {
    // ...
  }
} catch (error) {
  if (error.name === "AbortError") {
    console.log("Request was cancelled");
    return;
  }

  const errorMessage = error.message || String(error);

  // 認証エラー検出
  if (isAuthError(errorMessage)) {
    throw new AuthenticationError(errorMessage);
  }

  throw error;
}

function isAuthError(text: string): boolean {
  const lower = text.toLowerCase();
  return lower.includes("oauth token has expired") ||
         lower.includes("invalid access token") ||
         lower.includes("unauthorized") ||
         lower.includes("api error: 401");
}
```

## MCP Server統合

```typescript
import { createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk/mcp";

// MCP Server作成
const mcpServer = createSdkMcpServer({
  name: "custom-tools",
  version: "1.0.0",
  tools: [
    {
      name: "search_database",
      description: "Search the database",
      input_schema: {
        type: "object",
        properties: {
          query: { type: "string" },
        },
        required: ["query"],
      },
      handler: async (input) => {
        const results = await searchDB(input.query);
        return JSON.stringify(results);
      },
    },
  ],
});

// オプションに追加
const options: QueryOptions = {
  ...baseOptions,
  mcpServers: {
    "custom-tools": mcpServer,
  },
};
```

## タイムアウト設定

```typescript
const TIMEOUT_MS = 120000; // 2分

const timeoutPromise = new Promise((_, reject) => {
  setTimeout(() => {
    abortController.abort();
    reject(new Error("Request timeout"));
  }, TIMEOUT_MS);
});

try {
  await Promise.race([
    processStream(queryStream),
    timeoutPromise,
  ]);
} catch (error) {
  // ...
}
```
