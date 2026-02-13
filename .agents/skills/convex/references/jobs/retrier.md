# Action Retrier

Automatic retry with exponential backoff for actions.

```bash
npm install @convex-dev/action-retrier
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import actionRetrier from "@convex-dev/action-retrier/convex.config.js";

const app = defineApp();
app.use(actionRetrier);
export default app;
```

## Initialize Retrier

```typescript
// convex/retrier.ts
import { ActionRetrier } from "@convex-dev/action-retrier";
import { components } from "./_generated/api";

export const retrier = new ActionRetrier(components.actionRetrier, {
  initialBackoffMs: 250,  // Default: 250
  base: 2,                // Default: 2
  maxFailures: 4,         // Default: 4
});
```

## Start Retryable Action

```typescript
import { mutation, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { retrier } from "./retrier";

export const startJob = mutation({
  args: { data: v.string() },
  handler: async (ctx, args) => {
    const runId = await retrier.run(
      ctx,
      internal.jobs.processData,
      { data: args.data }
    );
    return runId;
  },
});

export const processData = internalAction({
  args: { data: v.string() },
  handler: async (ctx, args) => {
    // This action will be retried on failure
    const result = await externalApiCall(args.data);
    return result;
  },
});
```

## Per-Call Override

```typescript
const runId = await retrier.run(
  ctx,
  internal.jobs.processData,
  { data: "test" },
  {
    initialBackoffMs: 125,
    base: 2.71,
    maxFailures: 10,
  }
);
```

## Completion Callback

```typescript
import { internalMutation } from "./_generated/server";
import { runResultValidator, runIdValidator } from "@convex-dev/action-retrier";
import { retrier } from "./retrier";

export const startWithCallback = mutation({
  handler: async (ctx) => {
    await retrier.run(
      ctx,
      internal.jobs.processData,
      { data: "test" },
      { onComplete: internal.jobs.onJobComplete }
    );
  },
});

export const onJobComplete = internalMutation({
  args: {
    id: runIdValidator,
    result: runResultValidator,
  },
  handler: async (ctx, args) => {
    if (args.result.type === "success") {
      console.log("Success:", args.result.returnValue);
    } else if (args.result.type === "failed") {
      console.log("Failed:", args.result.error);
    } else if (args.result.type === "canceled") {
      console.log("Canceled");
    }
  },
});
```

## Check Status

```typescript
import { query } from "./_generated/server";
import { retrier } from "./retrier";

export const getStatus = query({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    const status = await retrier.status(ctx, args.runId);
    
    if (status.type === "inProgress") {
      return { running: true };
    } else {
      return { running: false, result: status.result };
    }
  },
});
```

## Cancel Run

```typescript
import { mutation } from "./_generated/server";
import { retrier } from "./retrier";

export const cancelJob = mutation({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    await retrier.cancel(ctx, args.runId);
  },
});
```

## Cleanup

```typescript
// Manual cleanup (auto-cleans after 7 days)
export const cleanupJob = mutation({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    await retrier.cleanup(ctx, args.runId);
  },
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `initialBackoffMs` | 250 | Delay after first failure |
| `base` | 2 | Backoff multiplier |
| `maxFailures` | 4 | Max retry attempts |

## Backoff Calculation

```
delay = initialBackoffMs × (base ^ retryCount)
```

Example with defaults:
- Retry 1: 250ms
- Retry 2: 500ms
- Retry 3: 1000ms
- Retry 4: 2000ms (then fails)

## API Methods

| Method | Description |
|--------|-------------|
| `run(ctx, action, args, opts?)` | Start retryable action |
| `status(ctx, runId)` | Check run status |
| `cancel(ctx, runId)` | Cancel run (best effort) |
| `cleanup(ctx, runId)` | Remove run entry |

## Debug Logging

```bash
npx convex env set ACTION_RETRIER_LOG_LEVEL DEBUG
```

Options: `DEBUG`, `INFO` (default), `ERROR`

## Notes

- `run()` returns a runId, not the action result
- Use `onComplete` callback to get action result
- Canceled runs may still complete if already executing
- Auto-cleanup after 7 days
