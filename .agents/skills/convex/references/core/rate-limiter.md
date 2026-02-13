# Rate Limiter (@convex-dev/rate-limiter)

Type-safe, transactional rate limiting for Convex.

## Installation

```bash
npm install @convex-dev/rate-limiter
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";

const app = defineApp();
app.use(rateLimiter);
export default app;
```

## Define Rate Limits

```typescript
// convex/rateLimiter.ts
import { RateLimiter, MINUTE, HOUR, DAY } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

export const rateLimiter = new RateLimiter(components.rateLimiter, {
  // Fixed window: all tokens reset at once per period
  freeTrialSignUp: { kind: "fixed window", rate: 100, period: HOUR },
  
  // Token bucket: tokens replenish gradually, allows bursts
  sendMessage: { kind: "token bucket", rate: 10, period: MINUTE, capacity: 3 },
  
  // Per-user login attempts
  failedLogins: { kind: "fixed window", rate: 5, period: MINUTE },
  
  // LLM token usage with sharding for high throughput
  llmTokens: { kind: "token bucket", rate: 40000, period: MINUTE, shards: 10 },
});
```

## Algorithm Comparison

| Algorithm | Behavior | Best For |
|-----------|----------|----------|
| **Fixed Window** | All tokens reset at period start | Strict periodic limits (daily quotas) |
| **Token Bucket** | Tokens replenish gradually, unused tokens accumulate up to capacity | Burst-friendly limits (API calls) |

## Core Methods

### limit() - Consume Rate Limit

```typescript
import { mutation } from "./_generated/server";
import { rateLimiter } from "./rateLimiter";

export const sendMessage = mutation({
  args: { text: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const { ok, retryAfter } = await rateLimiter.limit(ctx, "sendMessage", {
      key: identity.subject,
    });

    if (!ok) {
      throw new Error(`Rate limited. Retry after ${retryAfter}ms`);
    }

    return ctx.db.insert("messages", { text: args.text });
  },
});
```

### Auto-throw Mode

```typescript
export const login = mutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    // Automatically throws ConvexError if rate limited
    await rateLimiter.limit(ctx, "failedLogins", {
      key: args.email,
      throws: true,
    });

    // Continue with login logic...
  },
});
```

### check() - Verify Without Consuming

```typescript
export const canSendMessage = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;

    const { ok } = await rateLimiter.check(ctx, "sendMessage", {
      key: identity.subject,
    });

    return ok;
  },
});
```

### reset() - Clear Rate Limit

```typescript
export const resetUserLimit = mutation({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    await rateLimiter.reset(ctx, "sendMessage", { key: args.userId });
  },
});
```

### getValue() - Get Current State

```typescript
export const getRateLimitStatus = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    return await rateLimiter.getValue(ctx, "sendMessage", {
      key: identity.subject,
    });
  },
});
```

## Usage Patterns

### Global Limit (No Key)

```typescript
// Limit total sign-ups across all users
const { ok } = await rateLimiter.limit(ctx, "freeTrialSignUp");
```

### Per-User Limit

```typescript
// Limit per user
const { ok } = await rateLimiter.limit(ctx, "sendMessage", {
  key: userId,
});
```

### Per-Resource Limit

```typescript
// Limit per document/resource
const { ok } = await rateLimiter.limit(ctx, "documentEdits", {
  key: documentId,
});
```

### Custom Token Count

```typescript
// Consume multiple tokens (e.g., LLM tokens used)
const { ok } = await rateLimiter.limit(ctx, "llmTokens", {
  key: userId,
  count: tokensUsed,
});
```

### Compound Keys

```typescript
// Limit by user + action combination
const { ok } = await rateLimiter.limit(ctx, "apiCalls", {
  key: `${userId}:${endpoint}`,
});
```

## Error Handling

```typescript
import { ConvexError } from "convex/values";

export const protectedAction = mutation({
  args: {},
  handler: async (ctx) => {
    try {
      await rateLimiter.limit(ctx, "apiCalls", {
        key: userId,
        throws: true,
      });
    } catch (error) {
      if (error instanceof ConvexError) {
        const { kind, name, retryAfter } = error.data as {
          kind: "RateLimited";
          name: string;
          retryAfter: number;
        };
        // Handle rate limit error
        console.log(`Rate limited on ${name}, retry in ${retryAfter}ms`);
      }
      throw error;
    }
  },
});
```

## Advanced Configuration

### Sharding for High Throughput

```typescript
// Distribute across 10 shards to prevent DB contention
llmTokens: {
  kind: "token bucket",
  rate: 40000,
  period: MINUTE,
  shards: 10,
}
```

### Fixed Window with Custom Start

```typescript
// Daily limit resetting at midnight UTC
dailyQuota: {
  kind: "fixed window",
  rate: 1000,
  period: DAY,
  start: new Date("2024-01-01T00:00:00Z").getTime(),
}
```

### Token Bucket with Capacity

```typescript
// Allow burst of 5, replenish 1 per second
burstLimit: {
  kind: "token bucket",
  rate: 1,
  period: 1000, // 1 second
  capacity: 5,  // Max burst
}
```

## React Hook (Client-Side)

```tsx
import { useRateLimit } from "@convex-dev/rate-limiter/react";
import { api } from "../convex/_generated/api";

function SendButton() {
  const { ok, retryAfter } = useRateLimit(api.rateLimiter.sendMessage, {
    key: userId,
  });

  return (
    <button disabled={!ok}>
      {ok ? "Send" : `Wait ${Math.ceil(retryAfter / 1000)}s`}
    </button>
  );
}
```

## Common Patterns

### Login Brute Force Protection

```typescript
failedLogins: { kind: "fixed window", rate: 5, period: 15 * MINUTE }

// In login handler
const { ok } = await rateLimiter.limit(ctx, "failedLogins", {
  key: email,
  throws: true,
});
```

### API Rate Limiting

```typescript
apiCalls: { kind: "token bucket", rate: 100, period: MINUTE, capacity: 10 }
```

### Free Tier Usage Limits

```typescript
freeMessages: { kind: "fixed window", rate: 50, period: DAY }
```

### LLM Token Budgets

```typescript
llmTokens: { kind: "token bucket", rate: 100000, period: HOUR, shards: 5 }
```
