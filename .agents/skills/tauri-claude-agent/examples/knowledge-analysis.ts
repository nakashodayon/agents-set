// Knowledge Analysis Example
// src-tauri/sidecar/src/knowledge-analysis.ts

import { readFile } from "fs/promises";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

// ==================== Types ====================

interface KnowledgeAnalysisRequest {
  content: string;
  title?: string;
  fileUrl?: string;
  fileName?: string;
}

interface KnowledgeAnalysisResult {
  title: string;
  aiSummary: string;
  aiTags: string[];
  tasks: Array<{
    content: string;
    priority?: "high" | "medium" | "low";
    dueDate?: string | null;
  }>;
}

// ==================== JSON Schema ====================

const knowledgeAnalysisSchema = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "A concise title summarizing the content (max 50 characters)",
    },
    aiSummary: {
      type: "string",
      description:
        "A brief summary of the main points (max 200 characters)",
    },
    aiTags: {
      type: "array",
      items: { type: "string" },
      description: "Relevant tags/keywords (max 5 items)",
    },
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          content: {
            type: "string",
            description: "Task description",
          },
          priority: {
            type: "string",
            enum: ["high", "medium", "low"],
            description: "Task priority level",
          },
          dueDate: {
            type: "string",
            nullable: true,
            description: "Due date in ISO 8601 format (optional)",
          },
        },
        required: ["content"],
      },
      description: "Extracted actionable tasks",
    },
  },
  required: ["title", "aiSummary", "aiTags", "tasks"],
};

// ==================== Text Extraction ====================

/**
 * Extract text from various file types using macOS tools
 */
async function extractTextFromFile(
  filePath: string,
  fileName: string
): Promise<string | null> {
  const ext = fileName.split(".").pop()?.toLowerCase();

  // Plain text files
  if (["txt", "md", "json", "csv", "xml", "yaml", "yml"].includes(ext || "")) {
    try {
      return await readFile(filePath, "utf8");
    } catch {
      return null;
    }
  }

  // Use textutil for rich text formats (macOS)
  if (["doc", "docx", "rtf", "html", "htm", "odt"].includes(ext || "")) {
    try {
      const { stdout } = await execAsync(
        `/usr/bin/textutil -convert txt -stdout "${filePath}"`,
        { maxBuffer: 10 * 1024 * 1024 } // 10MB buffer
      );
      return stdout;
    } catch {
      return null;
    }
  }

  // PDF handling
  if (ext === "pdf") {
    // Try textutil first
    try {
      const { stdout } = await execAsync(
        `/usr/bin/textutil -convert txt -stdout "${filePath}"`,
        { maxBuffer: 10 * 1024 * 1024 }
      );
      if (stdout.trim()) return stdout;
    } catch {}

    // Try mdls for metadata
    try {
      const { stdout } = await execAsync(
        `/usr/bin/mdls -name kMDItemTextContent "${filePath}"`
      );
      const match = stdout.match(/kMDItemTextContent\s*=\s*"(.*)"/s);
      if (match?.[1]) return match[1];
    } catch {}

    // Fallback to strings
    try {
      const { stdout } = await execAsync(
        `/usr/bin/strings "${filePath}" | head -1000`
      );
      return stdout;
    } catch {}

    return null;
  }

  return null;
}

// ==================== Claude Analysis ====================

async function analyzeWithClaude(
  content: string,
  title?: string
): Promise<KnowledgeAnalysisResult> {
  const oauthToken = process.env.CLAUDE_CODE_OAUTH_TOKEN;
  if (!oauthToken) {
    throw new Error("CLAUDE_CODE_OAUTH_TOKEN not set");
  }

  const sdk = await import("@anthropic-ai/claude-agent-sdk");
  const claudeQuery = sdk.query;

  const prompt = `あなたはナレッジ分析アシスタントです。以下のコンテンツを分析し、構造化された情報を抽出してください。

コンテンツ:
"""
${content.slice(0, 8000)}
"""
${title ? `\nタイトルヒント: ${title}` : ""}

以下のJSON形式で回答してください:
- title: コンテンツを要約した簡潔なタイトル（50文字以内）
- aiSummary: 主要なポイントの要約（200文字以内）
- aiTags: 関連するタグ・キーワード（5個以内）
- tasks: 抽出されたアクションアイテム（あれば）`;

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
        schema: knowledgeAnalysisSchema,
      },
      // Disable all tools
      canUseTool: async () => ({
        behavior: "deny" as const,
        message: "Tool use is disabled for knowledge analysis",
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

  return JSON.parse(resultText);
}

// ==================== OpenAI Fallback ====================

async function analyzeWithOpenAI(
  content: string,
  title?: string
): Promise<KnowledgeAnalysisResult | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a knowledge analysis assistant. Extract structured information from content.",
          },
          {
            role: "user",
            content: `Analyze this content and return JSON:

Content:
"""
${content.slice(0, 8000)}
"""
${title ? `Title hint: ${title}` : ""}

Return JSON with: title, aiSummary, aiTags, tasks`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "knowledge_analysis",
            schema: knowledgeAnalysisSchema,
          },
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const resultText = data.choices?.[0]?.message?.content;
    if (!resultText) return null;

    return JSON.parse(resultText);
  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

// ==================== Main Handler ====================

export async function analyzeKnowledge(
  request: KnowledgeAnalysisRequest
): Promise<KnowledgeAnalysisResult> {
  let content = request.content;

  // If file URL provided, try to extract text
  if (request.fileUrl && request.fileName) {
    // Download file first (simplified - in production use proper temp file handling)
    try {
      const response = await fetch(request.fileUrl);
      const buffer = await response.arrayBuffer();
      const tempPath = `/tmp/${Date.now()}-${request.fileName}`;

      const { writeFile } = await import("fs/promises");
      await writeFile(tempPath, Buffer.from(buffer));

      const extractedText = await extractTextFromFile(tempPath, request.fileName);
      if (extractedText) {
        content = extractedText;
      }

      // Clean up temp file
      const { unlink } = await import("fs/promises");
      await unlink(tempPath).catch(() => {});
    } catch (error) {
      console.error("Failed to extract text from file:", error);
    }
  }

  // Try Claude first
  try {
    return await analyzeWithClaude(content, request.title);
  } catch (claudeError) {
    console.error("Claude analysis failed:", claudeError);

    // Fallback to OpenAI
    const openAIResult = await analyzeWithOpenAI(content, request.title);
    if (openAIResult) {
      return openAIResult;
    }

    // Final fallback: basic extraction
    return {
      title: request.title || content.slice(0, 50).replace(/\n/g, " ").trim(),
      aiSummary: content.slice(0, 200).replace(/\n/g, " ").trim(),
      aiTags: [],
      tasks: [],
    };
  }
}

// ==================== Sidecar Handler ====================

export async function handleAnalyzeKnowledge(
  requestId: string,
  request: KnowledgeAnalysisRequest,
  sendResponse: (requestId: string, data: unknown) => void,
  sendError: (requestId: string, error: string) => void
) {
  try {
    const result = await analyzeKnowledge(request);
    sendResponse(requestId, result);
  } catch (error) {
    sendError(
      requestId,
      error instanceof Error ? error.message : String(error)
    );
  }
}
