# Persistent Text Streaming

Stream AI responses with automatic database persistence for multi-client access.

```bash
npm install @convex-dev/persistent-text-streaming
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import persistentTextStreaming from "@convex-dev/persistent-text-streaming/convex.config.js";

const app = defineApp();
app.use(persistentTextStreaming);
export default app;
```

## Initialize Client

```typescript
// convex/streaming.ts
import { PersistentTextStreaming } from "@convex-dev/persistent-text-streaming";
import { components } from "./_generated/api";

export const persistentTextStreaming = new PersistentTextStreaming(
  components.persistentTextStreaming,
);
```

## Create Stream

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { persistentTextStreaming } from "./streaming";

export const createChat = mutation({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    const streamId = await persistentTextStreaming.createStream(ctx);
    const chatId = await ctx.db.insert("chats", {
      prompt: args.prompt,
      streamId,
    });
    return chatId;
  },
});
```

## Query Stream Body

```typescript
import { query } from "./_generated/server";
import { StreamIdValidator, StreamId } from "@convex-dev/persistent-text-streaming";
import { persistentTextStreaming } from "./streaming";

export const getChatBody = query({
  args: { streamId: StreamIdValidator },
  handler: async (ctx, args) => {
    return await persistentTextStreaming.getStreamBody(
      ctx,
      args.streamId as StreamId,
    );
  },
});
```

## HTTP Streaming Endpoint

```typescript
// convex/http.ts
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { StreamId } from "@convex-dev/persistent-text-streaming";
import { persistentTextStreaming } from "./streaming";

const http = httpRouter();

const streamChat = httpAction(async (ctx, request) => {
  const body = await request.json() as { streamId: string };

  const generateChat = async (ctx, request, streamId, chunkAppender) => {
    // Stream AI response chunk by chunk
    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: "Hello" }],
      stream: true,
    });

    for await (const chunk of response) {
      const text = chunk.choices[0]?.delta?.content;
      if (text) {
        await chunkAppender(text);
      }
    }
  };

  const response = await persistentTextStreaming.stream(
    ctx,
    request,
    body.streamId as StreamId,
    generateChat,
  );

  response.headers.set("Access-Control-Allow-Origin", "*");
  return response;
});

http.route({
  path: "/chat-stream",
  method: "POST",
  handler: streamChat,
});

export default http;
```

## React Client Hook

```tsx
import { useStream } from "@convex-dev/persistent-text-streaming/react";
import { api } from "../convex/_generated/api";
import { StreamId } from "@convex-dev/persistent-text-streaming";

function ChatMessage({ streamId, isDriver }: { streamId: string; isDriver: boolean }) {
  const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;

  const { text, status } = useStream(
    api.streaming.getChatBody,
    new URL(`${convexSiteUrl}/chat-stream`),
    isDriver,
    streamId as StreamId,
  );

  return (
    <div>
      <p>{text}</p>
      {status === "streaming" && <span>...</span>}
    </div>
  );
}
```

## Hook Parameters

| Parameter | Description |
|-----------|-------------|
| `query` | Query function to get stream body from DB |
| `url` | HTTP endpoint URL for streaming |
| `driven` | `true` if this client initiated the stream |
| `streamId` | Stream identifier |

## Hook Return Values

| Field | Description |
|-------|-------------|
| `text` | Current accumulated text |
| `status` | `"idle"` \| `"streaming"` \| `"done"` |

## Architecture

- **HTTP Stream**: Delivers tokens immediately to requesting client
- **Database Persistence**: Writes occur at sentence boundaries for efficiency
- **Multi-Client Access**: Non-originating clients subscribe via DB queries
- **Session Recovery**: Stream body persisted for later access

## Use Cases

- AI chat interfaces with real-time streaming
- Multi-user collaborative AI sessions
- Persistent conversation history with live updates
