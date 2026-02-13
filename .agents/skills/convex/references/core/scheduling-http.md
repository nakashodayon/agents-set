# Scheduling & HTTP Reference

## Cron Jobs

### Setup (`convex/crons.ts`)

```typescript
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Interval-based scheduling
crons.interval("cleanup stale data", { hours: 2 }, internal.jobs.cleanup);
crons.interval("sync data", { minutes: 15 }, internal.jobs.sync);
crons.interval("heartbeat", { seconds: 30 }, internal.jobs.heartbeat);

// Cron expression syntax
crons.cron("daily report", "0 9 * * *", internal.jobs.dailyReport);
crons.cron("weekly backup", "0 0 * * 0", internal.jobs.weeklyBackup);

// Monthly scheduling
crons.monthly(
  "payment reminder",
  { day: 1, hourUTC: 16, minuteUTC: 0 },
  internal.payments.sendReminder,
  { email: "billing@example.com" }
);

export default crons;
```

### Common Cron Expressions

| Expression | Schedule |
|------------|----------|
| `* * * * *` | Every minute |
| `*/5 * * * *` | Every 5 minutes |
| `*/15 * * * *` | Every 15 minutes |
| `0 * * * *` | Every hour |
| `0 */2 * * *` | Every 2 hours |
| `0 9 * * *` | Daily at 9 AM UTC |
| `0 9 * * 1-5` | Weekdays at 9 AM UTC |
| `0 0 * * 0` | Weekly on Sunday midnight |
| `0 0 1 * *` | Monthly on the 1st |

### Cron Job Handlers

```typescript
// convex/jobs.ts
import { internalMutation, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";

export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const staleDate = Date.now() - 30 * 24 * 60 * 60 * 1000; // 30 days

    const staleSessions = await ctx.db
      .query("sessions")
      .filter((q) => q.lt(q.field("expiresAt"), staleDate))
      .take(100);

    for (const session of staleSessions) {
      await ctx.db.delete(session._id);
    }

    console.log(`Cleaned up ${staleSessions.length} stale sessions`);
  },
});

export const dailyReport = internalAction({
  args: {},
  handler: async (ctx) => {
    const stats = await ctx.runQuery(internal.analytics.getDailyStats, {});

    await fetch("https://api.slack.com/webhooks/xxx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `Daily stats: ${JSON.stringify(stats)}` }),
    });
  },
});
```

## Scheduled Functions

### runAfter (Delay Execution)

```typescript
import { mutation, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

export const createOrder = mutation({
  args: { items: v.array(v.id("products")) },
  handler: async (ctx, args) => {
    const orderId = await ctx.db.insert("orders", {
      items: args.items,
      status: "pending",
      createdAt: Date.now(),
    });

    // Process payment after 5 seconds (allows cancellation)
    await ctx.scheduler.runAfter(5000, internal.orders.processPayment, {
      orderId,
    });

    // Send reminder if not completed in 1 hour
    await ctx.scheduler.runAfter(
      60 * 60 * 1000,
      internal.orders.sendReminder,
      { orderId }
    );

    // Expire after 7 days
    await ctx.scheduler.runAfter(
      7 * 24 * 60 * 60 * 1000,
      internal.orders.expire,
      { orderId }
    );

    return orderId;
  },
});
```

### runAt (Scheduled Time)

```typescript
export const scheduleReminder = mutation({
  args: {
    message: v.string(),
    sendAt: v.number(), // Unix timestamp in ms
  },
  handler: async (ctx, args) => {
    if (args.sendAt <= Date.now()) {
      throw new Error("Time must be in the future");
    }

    const reminderId = await ctx.db.insert("reminders", {
      message: args.message,
      sendAt: args.sendAt,
      status: "scheduled",
    });

    const jobId = await ctx.scheduler.runAt(
      args.sendAt,
      internal.reminders.send,
      { reminderId }
    );

    // Store job ID for cancellation
    await ctx.db.patch(reminderId, { jobId });

    return reminderId;
  },
});
```

### Trigger Side Effects (runAfter(0))

Use `runAfter(0)` to trigger actions that should run after the mutation commits.

```typescript
export const publishPost = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.postId, {
      status: "published",
      publishedAt: Date.now(),
    });

    // Trigger after mutation commits
    await ctx.scheduler.runAfter(0, internal.notifications.notifyFollowers, {
      postId: args.postId,
    });

    await ctx.scheduler.runAfter(0, internal.analytics.trackPublish, {
      postId: args.postId,
    });
  },
});
```

### Cancel Scheduled Jobs

```typescript
export const cancelReminder = mutation({
  args: { reminderId: v.id("reminders") },
  handler: async (ctx, args) => {
    const reminder = await ctx.db.get(args.reminderId);
    if (!reminder) throw new Error("Reminder not found");

    if (reminder.jobId) {
      await ctx.scheduler.cancel(reminder.jobId);
    }

    await ctx.db.patch(args.reminderId, { status: "cancelled" });
  },
});
```

### Idempotent Job Pattern

```typescript
export const processPayment = internalMutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);

    // Idempotency check
    if (!order || order.status !== "pending") {
      return { skipped: true };
    }

    await ctx.db.patch(args.orderId, { status: "processing" });

    // Trigger actual payment
    await ctx.scheduler.runAfter(0, internal.payments.charge, {
      orderId: args.orderId,
    });

    return { skipped: false };
  },
});
```

## HTTP Endpoints

### Basic Setup (`convex/http.ts`)

```typescript
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

// Simple GET endpoint
http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(JSON.stringify({ status: "ok" }), {
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// POST webhook
http.route({
  path: "/webhooks/stripe",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.text();
    const signature = request.headers.get("stripe-signature");

    try {
      await ctx.runMutation(internal.webhooks.processStripe, {
        body,
        signature,
      });
      return new Response("OK", { status: 200 });
    } catch (error) {
      return new Response("Webhook error", { status: 400 });
    }
  }),
});

export default http;
```

### Path Prefix Routing

```typescript
// Matches /api/users/123, /api/users/456, etc.
http.route({
  pathPrefix: "/api/users/",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const userId = url.pathname.replace("/api/users/", "");

    const user = await ctx.runQuery(internal.users.getById, { id: userId });

    if (!user) {
      return new Response("Not found", { status: 404 });
    }

    return new Response(JSON.stringify(user), {
      headers: { "Content-Type": "application/json" },
    });
  }),
});
```

### CORS Configuration

```typescript
http.route({
  path: "/api/data",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const data = await ctx.runQuery(internal.data.list, {});

    return new Response(JSON.stringify(data), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }),
});

// Handle preflight requests
http.route({
  path: "/api/data",
  method: "OPTIONS",
  handler: httpAction(async () => {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }),
});
```

### Webhook Processing

```typescript
// convex/webhooks.ts
import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const processStripe = internalMutation({
  args: {
    body: v.string(),
    signature: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    // Verify signature
    // const event = stripe.webhooks.constructEvent(args.body, args.signature, secret);

    const event = JSON.parse(args.body);

    switch (event.type) {
      case "checkout.session.completed":
        await ctx.db.insert("orders", {
          stripeSessionId: event.data.object.id,
          status: "paid",
          createdAt: Date.now(),
        });
        break;
      case "customer.subscription.deleted":
        // Handle subscription cancellation
        break;
    }
  },
});
```

### File Upload Endpoint

```typescript
http.route({
  path: "/upload",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const blob = await request.blob();

    const storageId = await ctx.storage.store(blob);

    await ctx.runMutation(internal.files.create, {
      storageId,
      filename: request.headers.get("X-Filename") || "unknown",
    });

    return new Response(JSON.stringify({ storageId }), {
      headers: { "Content-Type": "application/json" },
    });
  }),
});
```
