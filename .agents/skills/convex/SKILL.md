---
name: convex
description: Full guidance for building Convex backends with TypeScript. Use when creating queries, mutations, actions, schemas, HTTP endpoints, file storage, scheduling, authentication with @convex-dev/better-auth, or payments with @convex-dev/stripe. Triggers on any Convex backend development task.
---

# Convex Backend Development

Build real-time, type-safe backends with Convex.

## Function Types

| Type | Description | DB Access | External APIs |
|------|-------------|-----------|---------------|
| `query` | Read-only, real-time subscriptions | `ctx.db` (read) | No |
| `mutation` | Transactional writes | `ctx.db` (read/write) | No |
| `action` | Side effects, external calls | via `runQuery`/`runMutation` | Yes |
| `internalQuery` | Backend-only read | `ctx.db` (read) | No |
| `internalMutation` | Backend-only write | `ctx.db` (read/write) | No |
| `internalAction` | Backend-only side effects | via `runQuery`/`runMutation` | Yes |
| `httpAction` | HTTP endpoints | via `runQuery`/`runMutation` | Yes |

## Basic Function Pattern

```typescript
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

// Query - always include args and returns validators
export const list = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(v.object({ _id: v.id("tasks"), title: v.string() })),
  handler: async (ctx, args) => {
    return ctx.db.query("tasks").take(args.limit ?? 10);
  },
});

// Mutation - transactional, atomic writes
export const create = mutation({
  args: { title: v.string() },
  returns: v.id("tasks"),
  handler: async (ctx, args) => {
    return ctx.db.insert("tasks", { title: args.title, completed: false });
  },
});
```

## Schema Definition

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  tasks: defineTable({
    title: v.string(),
    completed: v.boolean(),
    userId: v.id("users"),
  })
    .index("by_user", ["userId"])
    .index("by_completed", ["completed"]),

  users: defineTable({
    name: v.string(),
    email: v.string(),
  }).index("by_email", ["email"]),
});
```

## Validators Reference

```typescript
v.string()              // string
v.number()              // number (int or float)
v.boolean()             // boolean
v.null()                // null
v.id("tableName")       // document ID reference
v.array(v.string())     // array of strings
v.object({ key: v.string() })  // object
v.optional(v.string())  // optional field
v.union(v.string(), v.number())  // union type
v.literal("value")      // literal value
v.any()                 // any type (avoid if possible)
```

## Database Operations

```typescript
// Read
const doc = await ctx.db.get(id);
const docs = await ctx.db.query("table").collect();
const first = await ctx.db.query("table").first();
const unique = await ctx.db.query("table").withIndex("idx", q => q.eq("field", value)).unique();

// Write (mutations only)
const id = await ctx.db.insert("table", { field: "value" });
await ctx.db.patch(id, { field: "newValue" });
await ctx.db.replace(id, { field: "value" });
await ctx.db.delete(id);
```

## Scheduling

```typescript
// Schedule after delay (ms)
await ctx.scheduler.runAfter(5000, internal.jobs.process, { id });

// Schedule at specific time
await ctx.scheduler.runAt(timestamp, internal.jobs.remind, { id });

// Cancel scheduled job
await ctx.scheduler.cancel(jobId);
```

## Cron Jobs

```typescript
// convex/crons.ts
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("cleanup", { hours: 1 }, internal.jobs.cleanup);
crons.cron("daily", "0 9 * * *", internal.jobs.report);
export default crons;
```

## HTTP Endpoints

```typescript
// convex/http.ts
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";

const http = httpRouter();

http.route({
  path: "/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.json();
    await ctx.runMutation(internal.webhooks.process, { data: body });
    return new Response("OK", { status: 200 });
  }),
});

export default http;
```

## File Storage

```typescript
// Generate upload URL
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

// Get file URL
export const getFileUrl = query({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});
```

## References

### Core
- **Functions & Database**: See [references/core/functions.md](references/core/functions.md)
- **Scheduling & HTTP**: See [references/core/scheduling-http.md](references/core/scheduling-http.md)
- **Rate Limiting**: See [references/core/rate-limiter.md](references/core/rate-limiter.md)

### AI / Machine Learning
- **AI Agents**: See [references/ai/agent.md](references/ai/agent.md)
- **RAG (Vector Search)**: See [references/ai/rag.md](references/ai/rag.md)
- **AI Cost Tracking**: See [references/ai/neutral-cost.md](references/ai/neutral-cost.md)

### Authentication
- **Authentication**: See [references/auth/auth.md](references/auth/auth.md)
- **Admin Plugin**: See [references/auth/admin.md](references/auth/admin.md)
- **Organization Plugin**: See [references/auth/organization.md](references/auth/organization.md)
- **Two-Factor Auth (2FA)**: See [references/auth/2fa.md](references/auth/2fa.md)
- **Username Auth**: See [references/auth/username.md](references/auth/username.md)
- **Magic Link**: See [references/auth/magic-link.md](references/auth/magic-link.md)
- **Email OTP**: See [references/auth/email-otp.md](references/auth/email-otp.md)
- **Passkey (WebAuthn)**: See [references/auth/passkey.md](references/auth/passkey.md)
- **Device Authorization**: See [references/auth/device-authorization.md](references/auth/device-authorization.md)
- **Captcha**: See [references/auth/captcha.md](references/auth/captcha.md)
- **Last Login Method**: See [references/auth/last-login-method.md](references/auth/last-login-method.md)
- **Multi-Session**: See [references/auth/multi-session.md](references/auth/multi-session.md)
- **One-Time Token**: See [references/auth/one-time-token.md](references/auth/one-time-token.md)
- **JWT**: See [references/auth/jwt.md](references/auth/jwt.md)
- **Multi-Tenant / Organizations**: See [references/auth/multi-tenant.md](references/auth/multi-tenant.md)

### Payments
- **Stripe Integration**: See [references/payments/stripe.md](references/payments/stripe.md)

### Real-time / Collaboration
- **Text Streaming**: See [references/realtime/persistent-text-streaming.md](references/realtime/persistent-text-streaming.md)
- **Presence**: See [references/realtime/presence.md](references/realtime/presence.md)
- **ProseMirror Sync**: See [references/realtime/prosemirror-sync.md](references/realtime/prosemirror-sync.md)

### Data / Aggregation
- **Aggregate**: See [references/data/aggregate.md](references/data/aggregate.md)
- **Sharded Counter**: See [references/data/sharded-counter.md](references/data/sharded-counter.md)
- **Geospatial**: See [references/data/geospatial.md](references/data/geospatial.md)
- **Timeline**: See [references/data/timeline.md](references/data/timeline.md)

### Background Jobs
- **Workpool**: See [references/jobs/workpool.md](references/jobs/workpool.md)
- **Workflow**: See [references/jobs/workflow.md](references/jobs/workflow.md)
- **Action Retrier**: See [references/jobs/retrier.md](references/jobs/retrier.md)
- **Dynamic Crons**: See [references/jobs/crons.md](references/jobs/crons.md)
- **Action Cache**: See [references/jobs/action-cache.md](references/jobs/action-cache.md)

### Database
- **Migrations**: See [references/database/migrations.md](references/database/migrations.md)
- **Nano Banana**: See [references/database/nano-banana.md](references/database/nano-banana.md)

### Storage
- **File Storage & Search**: See [references/storage/storage-search.md](references/storage/storage-search.md)
- **Cloudflare R2**: See [references/storage/cloudflare-r2.md](references/storage/cloudflare-r2.md)
- **Files Control**: See [references/storage/files-control.md](references/storage/files-control.md)
- **Convex FS**: See [references/storage/convex-fs.md](references/storage/convex-fs.md)

### Integrations
- **Resend (Email)**: See [references/integrations/resend.md](references/integrations/resend.md)
- **Twilio (SMS)**: See [references/integrations/twilio.md](references/integrations/twilio.md)
