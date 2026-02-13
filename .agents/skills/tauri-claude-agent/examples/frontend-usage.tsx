// React Frontend Usage Example
// src/hooks/use-claude.ts

import { useState, useRef, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// ==================== Types ====================

interface MessageMetadata {
  sessionId: string;
  inputTokens: number;
  outputTokens: number;
  totalCostUsd: number;
}

interface ToolCall {
  id: string;
  name: string;
  input: unknown;
  result?: string;
  isError?: boolean;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
  thinking?: string;
  metadata?: MessageMetadata;
}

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

// ==================== Hook ====================

export function useClaude() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unlistenRef = useRef<UnlistenFn | null>(null);
  const currentRequestIdRef = useRef<string | null>(null);

  // Handle streaming chunks
  const handleChunk = useCallback(
    (chunk: UIMessageChunk, messageId: string) => {
      setMessages((prev) => {
        const updated = [...prev];
        const idx = updated.findIndex((m) => m.id === messageId);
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
            const toolIdx = msg.toolCalls?.findIndex((t) => t.id === chunk.id);
            if (toolIdx !== undefined && toolIdx >= 0 && msg.toolCalls) {
              msg.toolCalls = [...msg.toolCalls];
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

          case "error":
            setError(chunk.errorText);
            setIsStreaming(false);
            unlistenRef.current?.();
            break;

          case "finish":
            setIsStreaming(false);
            unlistenRef.current?.();
            break;
        }

        updated[idx] = msg;
        return updated;
      });
    },
    []
  );

  // Handle authentication errors
  const handleAuthError = async (errorText: string) => {
    console.warn("Auth error detected:", errorText);
    setError("認証エラーが発生しました。トークンを更新中...");

    try {
      // Try to refresh token
      await invoke("refresh_claude_oauth_token");
      // Restart sidecar with new token
      await invoke("restart_claude_agent");

      setError(null);
      console.log("Token refreshed successfully");
    } catch (refreshError) {
      console.error("Token refresh failed:", refreshError);
      setError("再認証が必要です");
      // Navigate to auth page or show re-auth dialog
    }
  };

  // Send a message
  const sendMessage = useCallback(
    async (prompt: string, cwd: string) => {
      setIsStreaming(true);
      setError(null);

      // Add user message
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: prompt,
      };
      setMessages((prev) => [...prev, userMessage]);

      try {
        // Start chat request
        const requestId = await invoke<string>("start_claude_chat", {
          prompt,
          cwd,
          sessionId,
        });

        currentRequestIdRef.current = requestId;

        // Add placeholder for assistant message
        const assistantMessage: ChatMessage = {
          id: requestId,
          role: "assistant",
          content: "",
          toolCalls: [],
          thinking: "",
        };
        setMessages((prev) => [...prev, assistantMessage]);

        // Listen for streaming events
        unlistenRef.current = await listen<UIMessageChunk>(
          `claude-chat-${requestId}`,
          (event) => {
            handleChunk(event.payload, requestId);
          }
        );
      } catch (err) {
        console.error("Failed to start chat:", err);
        setError(err instanceof Error ? err.message : String(err));
        setIsStreaming(false);
      }
    },
    [sessionId, handleChunk]
  );

  // Cancel current request
  const cancelChat = useCallback(async () => {
    if (unlistenRef.current) {
      unlistenRef.current();
      unlistenRef.current = null;
    }

    if (currentRequestIdRef.current) {
      try {
        await invoke("cancel_claude_chat", {
          requestId: currentRequestIdRef.current,
        });
      } catch (err) {
        console.error("Cancel failed:", err);
      }
      currentRequestIdRef.current = null;
    }

    setIsStreaming(false);
  }, []);

  // Clear conversation
  const clearMessages = useCallback(() => {
    setMessages([]);
    setSessionId(null);
    setError(null);
  }, []);

  return {
    messages,
    isStreaming,
    sessionId,
    error,
    sendMessage,
    cancelChat,
    clearMessages,
  };
}

// ==================== Component Example ====================

export function ChatPanel() {
  const { messages, isStreaming, error, sendMessage, cancelChat } = useClaude();
  const [input, setInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    sendMessage(input, process.cwd());
    setInput("");
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`p-3 rounded-lg ${
              message.role === "user"
                ? "bg-blue-100 ml-auto max-w-[80%]"
                : "bg-gray-100 mr-auto max-w-[80%]"
            }`}
          >
            {/* Thinking (collapsible) */}
            {message.thinking && (
              <details className="mb-2 text-sm text-gray-500">
                <summary className="cursor-pointer">思考プロセス</summary>
                <pre className="mt-1 whitespace-pre-wrap">{message.thinking}</pre>
              </details>
            )}

            {/* Content */}
            <div className="whitespace-pre-wrap">{message.content}</div>

            {/* Tool calls */}
            {message.toolCalls && message.toolCalls.length > 0 && (
              <div className="mt-2 space-y-2">
                {message.toolCalls.map((tool) => (
                  <div key={tool.id} className="text-sm bg-gray-200 p-2 rounded">
                    <div className="font-medium">{tool.name}</div>
                    <pre className="text-xs overflow-x-auto">
                      {JSON.stringify(tool.input, null, 2)}
                    </pre>
                    {tool.result && (
                      <div
                        className={`mt-1 ${tool.isError ? "text-red-600" : "text-green-600"}`}
                      >
                        {tool.result}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Metadata */}
            {message.metadata && (
              <div className="mt-2 text-xs text-gray-400">
                Tokens: {message.metadata.inputTokens} / {message.metadata.outputTokens}
                {" | "}
                Cost: ${message.metadata.totalCostUsd.toFixed(4)}
              </div>
            )}
          </div>
        ))}

        {/* Streaming indicator */}
        {isStreaming && (
          <div className="flex items-center gap-2 text-gray-500">
            <div className="animate-spin w-4 h-4 border-2 border-gray-300 border-t-gray-600 rounded-full" />
            応答中...
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-red-100 text-red-600 text-sm">{error}</div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-4 border-t flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="メッセージを入力..."
          className="flex-1 px-3 py-2 border rounded-lg"
          disabled={isStreaming}
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={cancelChat}
            className="px-4 py-2 bg-red-500 text-white rounded-lg"
          >
            キャンセル
          </button>
        ) : (
          <button
            type="submit"
            className="px-4 py-2 bg-blue-500 text-white rounded-lg disabled:opacity-50"
            disabled={!input.trim()}
          >
            送信
          </button>
        )}
      </form>
    </div>
  );
}

// ==================== Auth Hook ====================

export function useClaudeAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Check auth status on mount
  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const hasToken = await invoke<boolean>("has_refresh_token");
      setIsAuthenticated(hasToken);
    } catch {
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  const startAuth = async () => {
    setIsLoading(true);
    try {
      await invoke("start_claude_oauth");
      await checkAuth();
    } catch (error) {
      console.error("Auth failed:", error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await invoke("clear_claude_credentials");
      await invoke("stop_claude_agent");
      setIsAuthenticated(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return {
    isAuthenticated,
    isLoading,
    startAuth,
    logout,
    checkAuth,
  };
}

// Usage in App component
function App() {
  const { isAuthenticated, isLoading, startAuth } = useClaudeAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center h-screen">
        <button
          onClick={startAuth}
          className="px-6 py-3 bg-blue-500 text-white rounded-lg"
        >
          Claude でログイン
        </button>
      </div>
    );
  }

  return <ChatPanel />;
}
