# ストリーミングプロトコル

## UIMessageChunk型定義

```typescript
type UIMessageChunk =
  | { type: "assistant-message-start"; id: string }
  | { type: "text-start"; id: string }
  | { type: "text-delta"; id: string; delta: string }
  | { type: "text-end"; id: string }
  | { type: "thinking-start"; id: string }
  | { type: "thinking-delta"; id: string; delta: string }
  | { type: "thinking-end"; id: string }
  | { type: "tool-use-start"; id: string; name: string }
  | { type: "tool-input-delta"; id: string; delta: string }
  | { type: "tool-input-available"; id: string; name: string; input: unknown }
  | { type: "tool-result"; id: string; result: string; isError?: boolean }
  | { type: "message-metadata"; messageMetadata: MessageMetadata }
  | { type: "auth-error"; errorText: string }
  | { type: "error"; errorText: string }
  | { type: "finish" };

interface MessageMetadata {
  sessionId: string;
  inputTokens: number;
  outputTokens: number;
  totalCostUsd: number;
}
```

## Sidecar側の実装

```typescript
// チャンク送信ヘルパー
function sendChunk(requestId: string, chunk: UIMessageChunk) {
  const message = JSON.stringify({
    type: "chunk",
    requestId,
    data: chunk,
  });
  console.log(message); // stdout経由でTauriへ
}

// ストリーム処理
async function processQueryStream(
  requestId: string,
  queryStream: AsyncIterable<StreamMessage>,
) {
  let currentTextId: string | null = null;
  let currentToolId: string | null = null;
  let currentToolName: string | null = null;
  let currentToolInput = "";
  let currentThinkingId: string | null = null;

  sendChunk(requestId, {
    type: "assistant-message-start",
    id: requestId,
  });

  try {
    for await (const message of queryStream) {
      if (message.type === "stream_event") {
        const event = message.event;

        switch (event.type) {
          case "content_block_start": {
            const block = event.content_block;

            if (block.type === "text") {
              currentTextId = block.id || crypto.randomUUID();
              sendChunk(requestId, {
                type: "text-start",
                id: currentTextId,
              });
            }

            if (block.type === "tool_use") {
              currentToolId = block.id || crypto.randomUUID();
              currentToolName = block.name;
              currentToolInput = "";
              sendChunk(requestId, {
                type: "tool-use-start",
                id: currentToolId,
                name: block.name,
              });
            }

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

            if (delta.type === "text_delta" && currentTextId) {
              sendChunk(requestId, {
                type: "text-delta",
                id: currentTextId,
                delta: delta.text,
              });
            }

            if (delta.type === "input_json_delta" && currentToolId) {
              currentToolInput += delta.partial_json;
              sendChunk(requestId, {
                type: "tool-input-delta",
                id: currentToolId,
                delta: delta.partial_json,
              });
            }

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
            if (currentTextId) {
              sendChunk(requestId, {
                type: "text-end",
                id: currentTextId,
              });
              currentTextId = null;
            }

            if (currentToolId && currentToolName) {
              // ツール入力完了
              let parsedInput: unknown = {};
              try {
                parsedInput = JSON.parse(currentToolInput);
              } catch {}

              sendChunk(requestId, {
                type: "tool-input-available",
                id: currentToolId,
                name: currentToolName,
                input: parsedInput,
              });
              currentToolId = null;
              currentToolName = null;
              currentToolInput = "";
            }

            if (currentThinkingId) {
              sendChunk(requestId, {
                type: "thinking-end",
                id: currentThinkingId,
              });
              currentThinkingId = null;
            }
            break;
          }
        }
      }

      if (message.type === "result") {
        sendChunk(requestId, {
          type: "message-metadata",
          messageMetadata: {
            sessionId: message.sessionId,
            inputTokens: message.inputTokens,
            outputTokens: message.outputTokens,
            totalCostUsd: message.totalCostUsd,
          },
        });

        sendChunk(requestId, { type: "finish" });
      }
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    if (isAuthError(errorMessage)) {
      sendChunk(requestId, {
        type: "auth-error",
        errorText: errorMessage,
      });
    } else {
      sendChunk(requestId, {
        type: "error",
        errorText: errorMessage,
      });
    }
  }
}
```

## フロントエンド側の実装

```typescript
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
  thinking?: string;
  metadata?: MessageMetadata;
}

interface ToolCall {
  id: string;
  name: string;
  input: unknown;
  result?: string;
  isError?: boolean;
}

export function useClaude() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const unlistenRef = useRef<UnlistenFn | null>(null);

  const sendMessage = async (prompt: string, cwd: string) => {
    setIsStreaming(true);

    // ユーザーメッセージ追加
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: prompt,
    };
    setMessages(prev => [...prev, userMessage]);

    // アシスタントメッセージの準備
    let assistantMessage: ChatMessage = {
      id: "",
      role: "assistant",
      content: "",
      toolCalls: [],
      thinking: "",
    };

    try {
      const requestId = await invoke<string>("start_claude_chat", {
        prompt,
        cwd,
        sessionId,
      });

      assistantMessage.id = requestId;
      setMessages(prev => [...prev, assistantMessage]);

      // イベントリスナー登録
      unlistenRef.current = await listen<UIMessageChunk>(
        `claude-chat-${requestId}`,
        (event) => {
          const chunk = event.payload;
          handleChunk(chunk, requestId);
        }
      );
    } catch (error) {
      console.error("Failed to start chat:", error);
      setIsStreaming(false);
    }
  };

  const handleChunk = (chunk: UIMessageChunk, messageId: string) => {
    setMessages(prev => {
      const updated = [...prev];
      const idx = updated.findIndex(m => m.id === messageId);
      if (idx === -1) return prev;

      const msg = { ...updated[idx] };

      switch (chunk.type) {
        case "text-delta":
          msg.content += chunk.delta;
          break;

        case "thinking-delta":
          msg.thinking = (msg.thinking || "") + chunk.delta;
          break;

        case "tool-input-available":
          msg.toolCalls = [
            ...(msg.toolCalls || []),
            {
              id: chunk.id,
              name: chunk.name,
              input: chunk.input,
            },
          ];
          break;

        case "tool-result": {
          const toolIdx = msg.toolCalls?.findIndex(t => t.id === chunk.id);
          if (toolIdx !== undefined && toolIdx >= 0 && msg.toolCalls) {
            msg.toolCalls[toolIdx] = {
              ...msg.toolCalls[toolIdx],
              result: chunk.result,
              isError: chunk.isError,
            };
          }
          break;
        }

        case "message-metadata":
          msg.metadata = chunk.messageMetadata;
          setSessionId(chunk.messageMetadata.sessionId);
          break;

        case "auth-error":
          handleAuthError(chunk.errorText);
          break;

        case "finish":
          setIsStreaming(false);
          unlistenRef.current?.();
          break;

        case "error":
          console.error("Stream error:", chunk.errorText);
          setIsStreaming(false);
          unlistenRef.current?.();
          break;
      }

      updated[idx] = msg;
      return updated;
    });
  };

  const handleAuthError = async (errorText: string) => {
    console.warn("Auth error detected:", errorText);

    try {
      // トークンリフレッシュ試行
      await invoke("refresh_claude_oauth_token");
      // Sidecar再起動
      await invoke("restart_claude_agent");
      console.log("Token refreshed, agent restarted");
    } catch (refreshError) {
      console.error("Refresh failed:", refreshError);
      // 再認証へ誘導
      // navigate("/auth");
    }
  };

  const cancelChat = async () => {
    if (unlistenRef.current) {
      unlistenRef.current();
    }
    // 最新のrequestIdでキャンセル
    const lastAssistant = messages.filter(m => m.role === "assistant").pop();
    if (lastAssistant) {
      await invoke("cancel_claude_chat", { requestId: lastAssistant.id });
    }
    setIsStreaming(false);
  };

  return {
    messages,
    isStreaming,
    sessionId,
    sendMessage,
    cancelChat,
  };
}
```

## ツール結果の送信

ツール実行後に結果をSDKに返す必要がある場合:

```typescript
// tool_resultイベントの処理
case "tool_result": {
  const toolId = event.tool_use_id;
  const result = event.content;
  const isError = event.is_error;

  sendChunk(requestId, {
    type: "tool-result",
    id: toolId,
    result: typeof result === "string" ? result : JSON.stringify(result),
    isError,
  });
  break;
}
```
