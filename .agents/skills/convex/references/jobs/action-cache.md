# Action Cache

Cache expensive action results with optional TTL.

```bash
npm install @convex-dev/action-cache
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import cache from "@convex-dev/action-cache/convex.config.js";

const app = defineApp();
app.use(cache);
export default app;
```

## Initialize Cache

```typescript
// convex/cache.ts
import { ActionCache } from "@convex-dev/action-cache";
import { components, internal } from "./_generated/api";

export const llmCache = new ActionCache(components.actionCache, {
  action: internal.ai.generateResponse,
  name: "llmResponseV1",
  ttl: 1000 * 60 * 60 * 24 * 7,  // 7 days
});

// Without TTL (indefinite)
export const embedCache = new ActionCache(components.actionCache, {
  action: internal.ai.generateEmbedding,
  name: "embeddingV1",
});
```

## Cached Action

```typescript
import { action, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { llmCache } from "./cache";

// Public action using cache
export const chat = action({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    // Returns cached result or runs action
    const result = await llmCache.fetch(ctx, { prompt: args.prompt });
    return result;
  },
});

// Expensive action to cache
export const generateResponse = internalAction({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: args.prompt }],
    });
    return { text: response.choices[0].message.content };
  },
});
```

## Force Refresh

```typescript
export const chatRefresh = action({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    // Skip cache and run action
    const result = await llmCache.fetch(
      ctx,
      { prompt: args.prompt },
      { force: true }
    );
    return result;
  },
});
```

## Invalidate Cache

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { llmCache } from "./cache";

// Remove specific entry
export const invalidatePrompt = mutation({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    await llmCache.remove(ctx, { prompt: args.prompt });
  },
});

// Remove all entries for this cache name
export const invalidateAll = mutation({
  handler: async (ctx) => {
    await llmCache.removeAllForName(ctx);
  },
});

// Remove all cache entries (all caches)
export const clearAllCaches = mutation({
  handler: async (ctx) => {
    await llmCache.removeAll(ctx);
  },
});
```

## Multiple Caches

```typescript
// Different caches for different actions
export const translationCache = new ActionCache(components.actionCache, {
  action: internal.translate.translateText,
  name: "translationV1",
  ttl: 1000 * 60 * 60 * 24 * 30,  // 30 days
});

export const imageCache = new ActionCache(components.actionCache, {
  action: internal.images.generate,
  name: "imageGenV1",
  ttl: 1000 * 60 * 60 * 24,  // 1 day
});
```

## Cache Key

The cache key is computed from:
1. Cache `name` (defaults to function name)
2. Action arguments

Same arguments = same cache key = cached result returned.

## Configuration Options

| Option | Required | Description |
|--------|----------|-------------|
| `action` | Yes | Internal action to cache |
| `name` | Yes | Unique cache identifier |
| `ttl` | No | Time-to-live in milliseconds |

## TTL Behavior

- **No TTL**: Cache entries kept indefinitely
- **With TTL**: Expired entries deleted when:
  - Retrieved via `fetch()`
  - Daily cleanup cron runs

## API Methods

| Method | Description |
|--------|-------------|
| `fetch(ctx, args, opts?)` | Get cached or run action |
| `remove(ctx, args)` | Remove specific entry |
| `removeAllForName(ctx)` | Remove all entries for this cache |
| `removeAll(ctx)` | Remove all cache entries |

## Use Cases

- LLM response caching
- Embedding generation
- External API responses
- Expensive computations
- Rate-limited API calls
