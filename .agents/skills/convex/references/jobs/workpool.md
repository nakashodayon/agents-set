# Workpool

Managed job queues with concurrency control and retry logic.

```bash
npm install @convex-dev/workpool
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import workpool from "@convex-dev/workpool/convex.config.js";

const app = defineApp();
app.use(workpool, { name: "emailWorkpool" });
app.use(workpool, { name: "scrapeWorkpool" });
export default app;
```

## Initialize Pool

```typescript
// convex/workpool.ts
import { Workpool } from "@convex-dev/workpool";
import { components } from "./_generated/api";

export const emailPool = new Workpool(components.emailWorkpool, {
  maxParallelism: 10,
  retryActionsByDefault: true,
  defaultRetryBehavior: {
    maxAttempts: 3,
    initialBackoffMs: 1000,
    base: 2,
  },
});
```

## Enqueue Jobs

```typescript
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { emailPool } from "./workpool";

// Single action
export const sendEmail = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const workId = await emailPool.enqueueAction(
      ctx,
      internal.email.sendVerification,
      { userId: args.userId }
    );
    return workId;
  },
});

// Batch operations
export const scrapeAll = mutation({
  handler: async (ctx) => {
    await emailPool.enqueueActionBatch(ctx, internal.weather.scrape, [
      { city: "New York" },
      { city: "Los Angeles" },
      { city: "Chicago" },
    ]);
  },
});

// Enqueue mutation
export const incrementCounter = mutation({
  handler: async (ctx) => {
    await emailPool.enqueueMutation(ctx, internal.counter.increment, {});
  },
});
```

## Job Options

```typescript
await emailPool.enqueueAction(ctx, internal.email.send, args, {
  onComplete: internal.email.emailSent,   // Callback mutation
  context: { emailType, userId },          // Data for callback
  retry: false,                            // Override default retry
  runAfter: 5000,                          // Delay in milliseconds
  runAt: new Date(futureTime),             // Schedule for specific time
});
```

## Completion Handlers

```typescript
import { internalMutation } from "./_generated/server";
import { vOnCompleteValidator } from "@convex-dev/workpool";
import { v } from "convex/values";

export const emailSent = internalMutation({
  args: vOnCompleteValidator(
    v.object({ emailType: v.string(), userId: v.id("users") })
  ),
  handler: async (ctx, { workId, context, result }) => {
    if (result.kind === "canceled") return;

    await ctx.db.insert("emailLog", {
      userId: context.userId,
      emailType: context.emailType,
      result: result.kind === "success" ? result.returnValue : null,
      error: result.kind === "failed" ? result.error : null,
    });
  },
});

// Or use helper method
export const emailSent = emailPool.defineOnComplete<DataModel>({
  context: v.object({ emailType: v.string(), userId: v.id("users") }),
  handler: async (ctx, { workId, context, result }) => {
    // Handle completion
  },
});
```

## Check Status

```typescript
import { query } from "./_generated/server";
import { vWorkIdValidator } from "@convex-dev/workpool";
import { emailPool } from "./workpool";

export const getJobStatus = query({
  args: { id: vWorkIdValidator },
  handler: async (ctx, args) => {
    return await emailPool.status(args.id);
    // Returns:
    // { kind: "pending", previousAttempts: number }
    // { kind: "running", previousAttempts: number }
    // { kind: "finished" }
  },
});
```

## Cancel Jobs

```typescript
export const cancelJob = mutation({
  args: { id: vWorkIdValidator },
  handler: async (ctx, args) => {
    await emailPool.cancel(ctx, args.id);
  },
});
```

## Dynamic Parallelism

```typescript
// Update at runtime
await ctx.runMutation(components.emailWorkpool.config.update, {
  maxParallelism: 20,
});

// Pause work (set to 0)
await ctx.runMutation(components.emailWorkpool.config.update, {
  maxParallelism: 0,
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `maxParallelism` | - | Max concurrent jobs (Pro: 100, Free: 20) |
| `retryActionsByDefault` | false | Auto-retry failed actions |
| `defaultRetryBehavior.maxAttempts` | - | Max retry attempts |
| `defaultRetryBehavior.initialBackoffMs` | - | Initial delay before retry |
| `defaultRetryBehavior.base` | 2 | Backoff multiplier |
| `statusTtl` | 1 day | How long to store job status |

## Retry Behavior

- First attempt runs when scheduled
- On failure, waits `initialBackoffMs`, then retries
- Each retry: `initialBackoffMs × base^(retryNumber - 1)`
- Includes jitter to prevent thundering herd

## Notes

- Actions must be idempotent for safe retries
- Use unique transaction IDs for external services
- Max parallelism: 100 (Pro), 20 (Free)
- Use `maxParallelism: 1` to serialize mutations and prevent OCC errors
