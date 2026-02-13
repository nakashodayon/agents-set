# Convex Agent Component

Build AI agents with persistent threads, tool calling, and context retrieval.

```bash
npm install @convex-dev/agent
```

## Setup

```typescript
// convex/agent.ts
import { Agent } from "@convex-dev/agent";
import { components } from "./_generated/api";
import { openai } from "@ai-sdk/openai";

export const supportAgent = new Agent(components.agent, {
  chat: openai.chat("gpt-4o-mini"),
  textEmbedding: openai.embedding("text-embedding-3-small"),
  instructions: "You are a helpful assistant.",
  maxRetries: 3,
  tools: { accountLookup, fileTicket, sendEmail },
});
```

## Thread Management

```typescript
import { action, query } from "./_generated/server";
import { v } from "convex/values";
import { supportAgent } from "./agent";

// Create new thread
export const createThread = action({
  args: { prompt: v.string() },
  handler: async (ctx, { prompt }) => {
    const { threadId, thread } = await supportAgent.createThread(ctx, {});
    const result = await thread.generateText({ prompt });
    return { threadId, text: result.text };
  },
});

// Continue existing thread
export const continueThread = action({
  args: { prompt: v.string(), threadId: v.string() },
  handler: async (ctx, { prompt, threadId }) => {
    const { thread } = await supportAgent.continueThread(ctx, { threadId });
    const result = await thread.generateText({ prompt });
    return result.text;
  },
});
```

## Tool Definition

```typescript
import { createTool } from "@convex-dev/agent";
import { z } from "zod";
import { api } from "./_generated/api";

export const ideaSearch = createTool({
  description: "Search for ideas by space-delimited keywords",
  args: z.object({ search: z.string().describe("What you seek") }),
  handler: async (ctx, { search }): Promise<Doc<"ideas">[]> =>
    ctx.runQuery(api.ideas.searchIdeas, { search }),
});

// Override tools per-invocation
const result = await thread.generateText({ 
  prompt,
  tools: { accountLookup, fileTicket },
});
```

## Message Queries

```typescript
import { paginationOptsValidator } from "convex/server";

export const listMessages = query({
  args: {
    threadId: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { threadId, paginationOpts } = args;
    return await supportAgent.listMessages(ctx, {
      threadId,
      paginationOpts,
    });
  },
});
```

## Context Retrieval (Hybrid Search)

```typescript
const messages = await supportAgent.fetchContextMessages(ctx, {
  userId,
  threadId,
  messages: [{ role: "user", content: text }],
  contextOptions: {
    searchOtherThreads: true,
    recentMessages: 10,
    searchOptions: {
      textSearch: true,
      vectorSearch: true,
      messageRange: { before: 1, after: 1 },
      limit: 10,
    },
  },
});

// Use fetched context in generation
const result = await thread.generateText({
  messages,
  prompt,
  saveMessages: "none",
  contextOptions: {
    recentMessages: 0,
    searchOptions: { limit: 0 },
  },
});
```

## Workflow Integration

```typescript
import { WorkflowManager } from "@convex-dev/workflow";
import { components } from "./_generated/api";

const workflow = new WorkflowManager(components.workflow, {
  workpoolOptions: {
    maxParallelism: 10,
    retryActionsByDefault: true,
    defaultRetryBehavior: {
      maxAttempts: 5,
      initialBackoffMs: 1000,
      base: 2,
    },
  },
});

export const agentWorkflow = workflow.define({
  args: { location: v.string(), userId: v.id("users") },
  handler: async (step, { location, userId }) => {
    const { threadId } = await step.runMutation(
      internal.example.createThread,
      { userId },
    );
    await step.runAction(
      internal.example.getForecast,
      { prompt: `What is the weather in ${location}?`, threadId },
      { retry: true },
    );
    const { object } = await step.runAction(
      internal.example.getFashionAdvice,
      { prompt: `What should I wear based on the weather?`, threadId },
      { runAfter: 2000 },
    );
    return object;
  },
});
```

## Agent Configuration Options

| Option | Description |
|--------|-------------|
| `chat` | AI SDK chat model (e.g., `openai.chat("gpt-4o-mini")`) |
| `textEmbedding` | Embedding model for vector search |
| `instructions` | System prompt for the agent |
| `tools` | Object of tools available to the agent |
| `maxRetries` | Number of retry attempts on failure |

## Features

- **Threads**: Persist messages across sessions, shareable by multiple users/agents
- **Streaming**: Real-time text/object streaming over websockets
- **Hybrid Search**: Built-in vector + text search for context injection
- **File Support**: Automatic file storage integration with reference counting
- **Usage Tracking**: Per-provider, model, user, and agent attribution
- **Rate Limiting**: Integrates with Convex Rate Limiter component
