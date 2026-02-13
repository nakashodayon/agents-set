// Node.js Sidecar for Claude Agent SDK
// src-tauri/sidecar/src/index.ts

import * as readline from "readline";

// ==================== Types ====================

interface ChatRequest {
  prompt: string;
  cwd: string;
  sessionId?: string;
  model?: string;
  userId?: string;
}

interface AnalyzeKnowledgeRequest {
  content: string;
  title?: string;
  fileUrl?: string;
  fileName?: string;
}

interface CalendarRequest {
  userId: string;
  timeMin: string;
  timeMax: string;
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
  | {
      type: "message-metadata";
      messageMetadata: {
        sessionId: string;
        inputTokens: number;
        outputTokens: number;
        totalCostUsd: number;
      };
    }
  | { type: "auth-error"; errorText: string }
  | { type: "error"; errorText: string }
  | { type: "finish" };

// ==================== Globals ====================

const activeAbortControllers = new Map<string, AbortController>();

// ==================== Helpers ====================

function sendChunk(requestId: string, chunk: UIMessageChunk) {
  const message = JSON.stringify({
    type: "chunk",
    requestId,
    data: chunk,
  });
  console.log(message);
}

function sendResponse(requestId: string, data: unknown) {
  const message = JSON.stringify({
    type: "response",
    requestId,
    data,
  });
  console.log(message);
}

function sendError(requestId: string, error: string) {
  const message = JSON.stringify({
    type: "error",
    requestId,
    data: { error },
  });
  console.log(message);
}

function isAuthError(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes("oauth token has expired") ||
    lower.includes("invalid access token") ||
    lower.includes("unauthorized") ||
    lower.includes("api error: 401")
  );
}

// ==================== Chat Handler ====================

async function handleChatRequest(requestId: string, request: ChatRequest) {
  const oauthToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;
  if (!oauthToken) {
    sendChunk(requestId, {
      type: "error",
      errorText: "CLAUDE_CODE_OAUTH_TOKEN not set",
    });
    return;
  }

  const abortController = new AbortController();
  activeAbortControllers.set(requestId, abortController);

  try {
    const sdk = await import("@anthropic-ai/claude-agent-sdk");
    const claudeQuery = sdk.query;

    // Get MCP servers (Composio, etc.)
    const mcpServers = await getMcpServers(request.userId);

    const queryStream = claudeQuery({
      prompt: request.prompt,
      options: {
        abortController,
        cwd: request.cwd,
        env: {
          ...process.env,
          CLAUDE_CODE_OAUTH_TOKEN: oauthToken,
        },
        permissionMode: "bypassPermissions",
        allowDangerouslySkipPermissions: true,
        includePartialMessages: true,
        ...(request.sessionId && { resume: request.sessionId }),
        ...(request.model && { model: request.model }),
        systemPrompt: {
          type: "preset",
          preset: "claude_code",
        },
        ...(Object.keys(mcpServers).length > 0 && { mcpServers }),
      },
    });

    sendChunk(requestId, {
      type: "assistant-message-start",
      id: requestId,
    });

    let currentTextId: string | null = null;
    let currentToolId: string | null = null;
    let currentToolName: string | null = null;
    let currentToolInput = "";
    let currentThinkingId: string | null = null;

    for await (const message of queryStream) {
      if (message.type === "stream_event") {
        const event = message.event as {
          type: string;
          content_block?: { type: string; id?: string; name?: string };
          delta?: {
            type: string;
            text?: string;
            partial_json?: string;
            thinking?: string;
          };
        };

        switch (event.type) {
          case "content_block_start": {
            const block = event.content_block;
            if (!block) break;

            if (block.type === "text") {
              currentTextId = block.id || crypto.randomUUID();
              sendChunk(requestId, { type: "text-start", id: currentTextId });
            }

            if (block.type === "tool_use") {
              currentToolId = block.id || crypto.randomUUID();
              currentToolName = block.name || "unknown";
              currentToolInput = "";
              sendChunk(requestId, {
                type: "tool-use-start",
                id: currentToolId,
                name: currentToolName,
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
            if (!delta) break;

            if (delta.type === "text_delta" && currentTextId && delta.text) {
              sendChunk(requestId, {
                type: "text-delta",
                id: currentTextId,
                delta: delta.text,
              });
            }

            if (
              delta.type === "input_json_delta" &&
              currentToolId &&
              delta.partial_json
            ) {
              currentToolInput += delta.partial_json;
              sendChunk(requestId, {
                type: "tool-input-delta",
                id: currentToolId,
                delta: delta.partial_json,
              });
            }

            if (
              delta.type === "thinking_delta" &&
              currentThinkingId &&
              delta.thinking
            ) {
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
              sendChunk(requestId, { type: "text-end", id: currentTextId });
              currentTextId = null;
            }

            if (currentToolId && currentToolName) {
              let parsedInput: unknown = {};
              try {
                parsedInput = JSON.parse(currentToolInput);
              } catch {
                // Keep as empty object
              }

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
        const result = message as {
          sessionId: string;
          inputTokens: number;
          outputTokens: number;
          totalCostUsd: number;
        };

        sendChunk(requestId, {
          type: "message-metadata",
          messageMetadata: {
            sessionId: result.sessionId,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
            totalCostUsd: result.totalCostUsd,
          },
        });

        sendChunk(requestId, { type: "finish" });
      }
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    if (isAuthError(errorMessage)) {
      sendChunk(requestId, { type: "auth-error", errorText: errorMessage });
    } else {
      sendChunk(requestId, { type: "error", errorText: errorMessage });
    }
  } finally {
    activeAbortControllers.delete(requestId);
  }
}

// ==================== Cancel Handler ====================

function handleCancel(requestId: string) {
  const controller = activeAbortControllers.get(requestId);
  if (controller) {
    controller.abort();
    activeAbortControllers.delete(requestId);
  }
}

// ==================== Knowledge Analysis ====================

async function handleAnalyzeKnowledge(
  requestId: string,
  request: AnalyzeKnowledgeRequest
) {
  const oauthToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;
  if (!oauthToken) {
    sendError(requestId, "CLAUDE_CODE_OAUTH_TOKEN not set");
    return;
  }

  try {
    const sdk = await import("@anthropic-ai/claude-agent-sdk");
    const claudeQuery = sdk.query;

    const schema = {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "Title (max 50 chars)",
        },
        aiSummary: {
          type: "string",
          description: "Summary (max 200 chars)",
        },
        aiTags: {
          type: "array",
          items: { type: "string" },
          description: "Relevant tags (max 5)",
        },
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              content: { type: "string" },
              priority: { type: "string", enum: ["high", "medium", "low"] },
              dueDate: { type: "string", nullable: true },
            },
            required: ["content"],
          },
        },
      },
      required: ["title", "aiSummary", "aiTags", "tasks"],
    };

    const prompt = `Analyze this content and extract structured information:

Content: ${request.content}
${request.title ? `Title hint: ${request.title}` : ""}

Return JSON with title, aiSummary, aiTags, and tasks.`;

    const queryStream = claudeQuery({
      prompt,
      options: {
        cwd: process.cwd(),
        env: {
          ...process.env,
          CLAUDE_CODE_OAUTH_TOKEN: oauthToken,
        },
        model: "claude-sonnet-4-20250514",
        maxTurns: 1,
        outputFormat: {
          type: "json_schema",
          schema,
        },
        // Disable all tools for analysis
        canUseTool: async () => ({
          behavior: "deny" as const,
          message: "Tool use disabled for analysis",
        }),
      },
    });

    let resultText = "";

    for await (const message of queryStream) {
      if (message.type === "stream_event") {
        const event = message.event as {
          type: string;
          delta?: { type: string; text?: string };
        };
        if (
          event.type === "content_block_delta" &&
          event.delta?.type === "text_delta" &&
          event.delta.text
        ) {
          resultText += event.delta.text;
        }
      }
    }

    const result = JSON.parse(resultText);
    sendResponse(requestId, result);
  } catch (error) {
    sendError(
      requestId,
      error instanceof Error ? error.message : String(error)
    );
  }
}

// ==================== MCP Servers ====================

async function getMcpServers(
  userId?: string
): Promise<Record<string, unknown>> {
  const mcpServers: Record<string, unknown> = {};

  if (!userId || !process.env.COMPOSIO_API_KEY) {
    return mcpServers;
  }

  try {
    const { getComposioMcpServer } = await import("./composio.js");
    const composioServer = await getComposioMcpServer(userId);
    if (composioServer) {
      mcpServers.composio = composioServer;
    }
  } catch (error) {
    console.error("Failed to load Composio MCP server:", error);
  }

  return mcpServers;
}

// ==================== Calendar Handler ====================

async function handleCalendarListEvents(
  requestId: string,
  request: CalendarRequest
) {
  try {
    const { listCalendarEvents } = await import("./calendar.js");
    const events = await listCalendarEvents(
      request.userId,
      request.timeMin,
      request.timeMax
    );
    sendResponse(requestId, events);
  } catch (error) {
    sendError(
      requestId,
      error instanceof Error ? error.message : String(error)
    );
  }
}

// ==================== Main Loop ====================

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;

    try {
      const msg = JSON.parse(line) as {
        type: string;
        requestId: string;
        data?: unknown;
      };

      switch (msg.type) {
        case "request":
          handleChatRequest(msg.requestId, msg.data as ChatRequest);
          break;

        case "cancel":
          handleCancel(msg.requestId);
          break;

        case "analyze-knowledge":
          handleAnalyzeKnowledge(
            msg.requestId,
            msg.data as AnalyzeKnowledgeRequest
          );
          break;

        case "calendar-list-events":
          handleCalendarListEvents(msg.requestId, msg.data as CalendarRequest);
          break;

        default:
          sendError(msg.requestId, `Unknown message type: ${msg.type}`);
      }
    } catch (error) {
      console.error("Failed to parse message:", error);
    }
  }
}

main().catch(console.error);
