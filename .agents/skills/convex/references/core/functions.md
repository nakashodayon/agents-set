# Functions & Database Reference

## Query Functions

Queries are read-only functions that subscribe to real-time updates.

```typescript
import { query } from "./_generated/server";
import { v } from "convex/values";

// Basic query with validation
export const list = query({
  args: {
    limit: v.optional(v.number()),
  },
  returns: v.array(v.object({
    _id: v.id("tasks"),
    _creationTime: v.number(),
    title: v.string(),
    completed: v.boolean(),
  })),
  handler: async (ctx, args) => {
    return ctx.db.query("tasks").take(args.limit ?? 10);
  },
});

// Query with index
export const getByUser = query({
  args: { userId: v.id("users") },
  returns: v.array(v.object({ _id: v.id("tasks"), title: v.string() })),
  handler: async (ctx, args) => {
    return ctx.db
      .query("tasks")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

// Query with filter
export const getCompleted = query({
  args: {},
  handler: async (ctx) => {
    return ctx.db
      .query("tasks")
      .withIndex("by_completed", (q) => q.eq("completed", true))
      .order("desc")
      .take(100);
  },
});
```

## Mutation Functions

Mutations are transactional write operations. All writes in a mutation are atomic.

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";

// Create document
export const create = mutation({
  args: {
    title: v.string(),
    userId: v.id("users"),
  },
  returns: v.id("tasks"),
  handler: async (ctx, args) => {
    return ctx.db.insert("tasks", {
      title: args.title,
      completed: false,
      userId: args.userId,
      createdAt: Date.now(),
    });
  },
});

// Update document
export const update = mutation({
  args: {
    id: v.id("tasks"),
    title: v.optional(v.string()),
    completed: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const existing = await ctx.db.get(id);
    if (!existing) {
      throw new Error("Task not found");
    }
    await ctx.db.patch(id, updates);
  },
});

// Delete document
export const remove = mutation({
  args: { id: v.id("tasks") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// Atomic transaction example
export const transfer = mutation({
  args: {
    fromId: v.id("accounts"),
    toId: v.id("accounts"),
    amount: v.number(),
  },
  handler: async (ctx, args) => {
    const from = await ctx.db.get(args.fromId);
    const to = await ctx.db.get(args.toId);
    if (!from || !to) throw new Error("Account not found");
    if (from.balance < args.amount) throw new Error("Insufficient balance");

    // Both operations are atomic
    await ctx.db.patch(args.fromId, { balance: from.balance - args.amount });
    await ctx.db.patch(args.toId, { balance: to.balance + args.amount });
  },
});
```

## Action Functions

Actions can call external APIs but cannot directly access the database.

```typescript
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

// Public action
export const sendEmail = action({
  args: {
    to: v.string(),
    subject: v.string(),
    body: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    // Call external API
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "noreply@example.com",
        to: args.to,
        subject: args.subject,
        html: args.body,
      }),
    });
  },
});

// Action using runQuery/runMutation for DB access
export const processWebhook = internalAction({
  args: { payload: v.any() },
  handler: async (ctx, args) => {
    // Read from DB via query
    const user = await ctx.runQuery(internal.users.getByEmail, {
      email: args.payload.email,
    });

    // Write to DB via mutation
    await ctx.runMutation(internal.events.create, {
      userId: user?._id,
      type: "webhook",
      data: args.payload,
    });

    // Call external API
    await fetch("https://api.analytics.com/track", {
      method: "POST",
      body: JSON.stringify({ event: "webhook_processed" }),
    });
  },
});
```

## Internal Functions

Internal functions can only be called from other Convex functions.

```typescript
import { internalQuery, internalMutation, internalAction } from "./_generated/server";
import { v } from "convex/values";

export const getByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
  },
});

export const processJob = internalMutation({
  args: { jobId: v.id("jobs") },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.status !== "pending") return;

    await ctx.db.patch(args.jobId, { status: "processing" });
    // Process job...
    await ctx.db.patch(args.jobId, { status: "completed" });
  },
});
```

## Database Query Methods

```typescript
// Get by ID
const doc = await ctx.db.get(id);

// Query all documents
const all = await ctx.db.query("table").collect();

// First result
const first = await ctx.db.query("table").first();

// Unique result (throws if multiple)
const unique = await ctx.db
  .query("table")
  .withIndex("by_field", (q) => q.eq("field", value))
  .unique();

// Order results
const ordered = await ctx.db.query("table").order("desc").collect();

// Take N results
const limited = await ctx.db.query("table").take(10);

// Filter with index (efficient)
const filtered = await ctx.db
  .query("table")
  .withIndex("by_status", (q) => q.eq("status", "active"))
  .collect();

// Filter without index (less efficient)
const filtered2 = await ctx.db
  .query("table")
  .filter((q) => q.eq(q.field("status"), "active"))
  .collect();

// Pagination
const paginated = await ctx.db
  .query("table")
  .paginate({ numItems: 10, cursor: null });
// Returns: { page: [...], continueCursor: "...", isDone: boolean }
```

## Schema Definition

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    name: v.string(),
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("user")),
    settings: v.optional(v.object({
      theme: v.string(),
      notifications: v.boolean(),
    })),
  })
    .index("by_email", ["email"])
    .index("by_role", ["role"]),

  posts: defineTable({
    title: v.string(),
    content: v.string(),
    authorId: v.id("users"),
    status: v.union(v.literal("draft"), v.literal("published")),
    tags: v.array(v.string()),
    publishedAt: v.optional(v.number()),
  })
    .index("by_author", ["authorId"])
    .index("by_status", ["status"])
    .index("by_author_status", ["authorId", "status"])
    .searchIndex("search_content", {
      searchField: "content",
      filterFields: ["status", "authorId"],
    }),

  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.id("users"),
    content: v.string(),
  })
    .index("by_post", ["postId"]),
});
```

## Validators Reference

```typescript
// Primitives
v.string()
v.number()
v.boolean()
v.null()
v.int64()        // 64-bit integer
v.float64()      // 64-bit float
v.bytes()        // Binary data

// References
v.id("tableName")

// Composites
v.array(v.string())
v.object({ key: v.string(), nested: v.object({ x: v.number() }) })
v.optional(v.string())
v.union(v.string(), v.null())
v.literal("exactValue")

// Any (use sparingly)
v.any()
```

## Error Handling

```typescript
export const getTask = query({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const task = await ctx.db.get(args.id);
    if (!task) {
      throw new Error("Task not found");
    }
    return task;
  },
});

// Client receives ConvexError with message
```
