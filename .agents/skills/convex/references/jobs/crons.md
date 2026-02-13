# Crons

Dynamic cron job management at runtime.

```bash
npm install @convex-dev/crons
```

> **Note:** This component enables runtime cron management, unlike Convex's built-in static crons defined at deployment.

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import crons from "@convex-dev/crons/convex.config.js";

const app = defineApp();
app.use(crons);
export default app;
```

## Initialize Crons

```typescript
// convex/crons.ts
import { Crons } from "@convex-dev/crons";
import { components } from "./_generated/api";

export const crons = new Crons(components.crons);
```

## Register Cron Jobs

```typescript
import { mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { crons } from "./crons";

// Register with cron expression
export const registerDaily = mutation({
  handler: async (ctx) => {
    const cronId = await crons.register(
      ctx,
      { kind: "cron", cronspec: "0 0 * * *" },  // Daily at midnight
      internal.jobs.dailyCleanup,
      { message: "daily cleanup" },
      "daily-cleanup"  // Optional name
    );
    return cronId;
  },
});

// Register with interval
export const registerHourly = mutation({
  handler: async (ctx) => {
    const cronId = await crons.register(
      ctx,
      { kind: "interval", ms: 3600000 },  // Every hour
      internal.jobs.syncData,
      { source: "api" },
      "hourly-sync"
    );
    return cronId;
  },
});

// Job handler
export const dailyCleanup = internalMutation({
  args: { message: v.string() },
  handler: async (ctx, args) => {
    console.log(args.message);
    // Cleanup logic
  },
});
```

## Cron Expressions

```
* * * * * *
┬ ┬ ┬ ┬ ┬ ┬
│ │ │ │ │ └── day of week (0-7, 0 and 7 = Sunday)
│ │ │ │ └───── month (1-12)
│ │ │ └──────── day of month (1-31)
│ │ └─────────── hour (0-23)
│ └────────────── minute (0-59)
└───────────────── second (0-59, optional)
```

Common patterns:
- `0 0 * * *` - Daily at midnight
- `0 9 * * 1-5` - Weekdays at 9 AM
- `*/15 * * * *` - Every 15 minutes
- `0 0 1 * *` - Monthly on 1st

## List Crons

```typescript
import { query } from "./_generated/server";
import { crons } from "./crons";

export const listCrons = query({
  handler: async (ctx) => {
    return await crons.list(ctx);
  },
});
```

## Get Cron by Name/ID

```typescript
export const getCron = query({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    return await crons.get(ctx, { name: args.name });
    // Or by ID: crons.get(ctx, { id: cronId })
  },
});
```

## Delete Cron

```typescript
export const deleteCron = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    await crons.delete(ctx, { name: args.name });
    // Or by ID: crons.delete(ctx, { id: cronId })
  },
});
```

## Static Registration (Init Script)

```typescript
// convex/init.ts
import { internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { crons } from "./crons";

export const registerCrons = internalMutation({
  handler: async (ctx) => {
    // Only register if not exists
    if ((await crons.get(ctx, { name: "daily" })) === null) {
      await crons.register(
        ctx,
        { kind: "cron", cronspec: "0 0 * * *" },
        internal.jobs.dailyReport,
        { type: "daily" },
        "daily"
      );
    }

    if ((await crons.get(ctx, { name: "hourly" })) === null) {
      await crons.register(
        ctx,
        { kind: "interval", ms: 3600000 },
        internal.jobs.hourlySync,
        {},
        "hourly"
      );
    }
  },
});
```

Run with: `npx convex run init:registerCrons`

## Self-Deleting Cron

```typescript
export const runOnce = internalMutation({
  args: { cronName: v.string() },
  handler: async (ctx, args) => {
    // Do work...
    
    // Delete self after execution
    await crons.delete(ctx, { name: args.cronName });
  },
});

export const scheduleOnce = mutation({
  handler: async (ctx) => {
    await crons.register(
      ctx,
      { kind: "interval", ms: 60000 },  // Run in 1 minute
      internal.jobs.runOnce,
      { cronName: "one-time-job" },
      "one-time-job"
    );
  },
});
```

## Schedule Types

| Type | Format | Example |
|------|--------|---------|
| Cron | `{ kind: "cron", cronspec: "..." }` | `"0 9 * * *"` |
| Interval | `{ kind: "interval", ms: number }` | `3600000` (1 hour) |

## API Methods

| Method | Description |
|--------|-------------|
| `register(ctx, schedule, fn, args, name?)` | Create scheduled job |
| `get(ctx, { name } \| { id })` | Get job by identifier |
| `list(ctx)` | List all jobs |
| `delete(ctx, { name } \| { id })` | Remove job |

## Use Cases

- User-configurable scheduled tasks
- One-time delayed execution
- Dynamic job scheduling based on user actions
- Self-cleaning temporary jobs
