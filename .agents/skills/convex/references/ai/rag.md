# Convex RAG Component

Vector search and retrieval-augmented generation for Convex.

```bash
npm install @convex-dev/rag
```

## Setup

### 1. Register Component

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import rag from "@convex-dev/rag/convex.config.js";

const app = defineApp();
app.use(rag);
export default app;
```

Run `npx convex codegen` to generate types.

### 2. Initialize RAG Instance

```typescript
// convex/rag.ts
import { components } from "./_generated/api";
import { RAG } from "@convex-dev/rag";
import { openai } from "@ai-sdk/openai";

export const rag = new RAG(components.rag, {
  textEmbeddingModel: openai.embedding("text-embedding-3-small"),
  embeddingDimension: 1536,
});
```

## Adding Documents

```typescript
import { action } from "./_generated/server";
import { v } from "convex/values";
import { rag } from "./rag";

export const add = action({
  args: { text: v.string() },
  handler: async (ctx, { text }) => {
    await rag.add(ctx, {
      namespace: "all-users",
      text,
    });
  },
});
```

## Basic Search

```typescript
export const search = action({
  args: { query: v.string() },
  handler: async (ctx, args) => {
    const { results, text, entries, usage } = await rag.search(ctx, {
      namespace: "global",
      query: args.query,
      limit: 10,
      vectorScoreThreshold: 0.5,
    });
    return { results, text, entries, usage };
  },
});
```

**Response fields:**
- `text`: Concatenated content ordered by entries
- `results`: Array of matching chunks with similarity scores
- `entries`: Source entry metadata
- `usage`: Token consumption data

## Filtered Search

```typescript
// Define filter types
type FilterTypes = {
  category: string;
  contentType: string;
  categoryAndType: { category: string; contentType: string };
};

// Initialize with filters
const rag = new RAG<FilterTypes>(components.rag, {
  textEmbeddingModel: openai.embedding("text-embedding-3-small"),
  embeddingDimension: 1536,
  filterNames: ["category", "contentType", "categoryAndType"],
});

// Add with filter values
await rag.add(ctx, {
  namespace: "global",
  text,
  filterValues: [
    { name: "category", value: "news" },
    { name: "contentType", value: "article" },
  ],
});

// Search with filters
const results = await rag.search(ctx, {
  namespace: userId,
  query: args.query,
  filters: [
    { name: "category", value: "news" },
    { name: "category", value: "sports" },
  ],
  limit: 10,
});
```

## Contextual Chunk Retrieval

```typescript
export const searchWithContext = action({
  args: { query: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const { results, text, entries, usage } = await rag.search(ctx, {
      namespace: args.userId,
      query: args.query,
      chunkContext: { before: 2, after: 1 },
      limit: 5,
    });
    return { results, text, entries, usage };
  },
});
```

## LLM Integration

```typescript
import { getAuthUserId } from "@convex-dev/auth/server";

export const askQuestion = action({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    const { text, context } = await rag.generateText(ctx, {
      search: { namespace: userId, limit: 10 },
      prompt: args.prompt,
      model: openai.chat("gpt-4o-mini"),
    });
    return { answer: text, context };
  },
});
```

## Configuration Options

| Option | Description |
|--------|-------------|
| `textEmbeddingModel` | AI SDK embedding model |
| `embeddingDimension` | Vector dimensions (e.g., 1536 for text-embedding-3-small) |
| `filterNames` | Array of filter field names for indexed filtering |

## Search Options

| Option | Description |
|--------|-------------|
| `namespace` | Isolation scope (e.g., userId for per-user data) |
| `query` | Search query text |
| `limit` | Maximum results to return |
| `vectorScoreThreshold` | Minimum similarity score (0-1) |
| `filters` | Array of filter constraints |
| `chunkContext` | `{ before: n, after: n }` for surrounding chunks |

## Features

- Namespace-based organization (per-user isolation)
- Automatic document chunking and embedding
- Custom indexed field filtering
- Importance weighting (0-1 scale)
- Surrounding chunk context retrieval
- Token usage tracking
- Compatible with any AI SDK embedding model
