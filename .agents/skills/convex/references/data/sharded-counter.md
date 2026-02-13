# Sharded Counter

High-throughput counters distributed across multiple shards.

```bash
npm install @convex-dev/sharded-counter
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import shardedCounter from "@convex-dev/sharded-counter/convex.config.js";

const app = defineApp();
app.use(shardedCounter);
export default app;
```

## Initialize Counter

```typescript
// convex/counter.ts
import { ShardedCounter } from "@convex-dev/sharded-counter";
import { components } from "./_generated/api";

export const counter = new ShardedCounter(components.shardedCounter);

// With custom sharding
export const counter = new ShardedCounter(components.shardedCounter, {
  shards: { checkboxes: 100 },  // 100 shards for "checkboxes"
  defaultShards: 8,             // 8 shards for other keys
});
```

## Basic Operations

```typescript
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { counter } from "./counter";

// Increment
export const increment = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    await counter.inc(ctx, args.key);
  },
});

// Decrement
export const decrement = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    await counter.dec(ctx, args.key);
  },
});

// Add/subtract amount
export const addAmount = mutation({
  args: { key: v.string(), amount: v.number() },
  handler: async (ctx, args) => {
    await counter.add(ctx, args.key, args.amount);
  },
});

// Get count
export const getCount = query({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    return await counter.count(ctx, args.key);
  },
});

// Reset counter
export const reset = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    await counter.reset(ctx, args.key);
  },
});
```

## Scoped Counter Pattern

```typescript
const numCheckboxes = counter.for("checkboxes");

export const checkBox = mutation({
  args: { i: v.number() },
  handler: async (ctx, args) => {
    const checkbox = await ctx.db
      .query("checkboxes")
      .withIndex("i", (q) => q.eq("i", args.i))
      .unique();
    
    if (!checkbox?.isChecked) {
      await ctx.db.patch(checkbox!._id, { isChecked: true });
      await numCheckboxes.inc(ctx);
    }
  },
});

export const getCheckboxCount = query({
  handler: async (ctx) => {
    return await numCheckboxes.count(ctx);
  },
});
```

## Typed Keys (Per-User Counts)

```typescript
import { Id } from "./_generated/dataModel";

const friendCounts = new ShardedCounter<Id<"users">>(
  components.shardedCounter,
  { defaultShards: 1 }
);

export const addFriend = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await friendCounts.inc(ctx, args.userId);
  },
});

export const getFriendCount = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await friendCounts.count(ctx, args.userId);
  },
});
```

## Estimated Counts

Reduce read contention by sampling shards:

```typescript
// Estimate from all shards (default)
const estimated = await counter.estimateCount(ctx, "checkboxes");

// Estimate from 3 shards only
const quickEstimate = await counter.estimateCount(ctx, "checkboxes", 3);
```

## Counting Table Documents

```typescript
// Wrap table operations to maintain counter
async function insertUser(ctx: MutationCtx, user: User) {
  await ctx.db.insert("users", user);
  await counter.inc(ctx, "users");
}

async function deleteUser(ctx: MutationCtx, userId: Id<"users">) {
  await ctx.db.delete(userId);
  await counter.dec(ctx, "users");
}

export const createUsers = mutation({
  handler: async (ctx) => {
    await insertUser(ctx, user1);
    await insertUser(ctx, user2);
  },
});
```

## Rebalancing

Even out uneven shard distribution:

```typescript
export const rebalance = mutation({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    await counter.rebalance(ctx, args.key);
  },
});
```

Use sparingly - reads/writes all shards.

## API Methods

| Method | Description |
|--------|-------------|
| `inc(ctx, key)` | Increment by 1 |
| `dec(ctx, key)` | Decrement by 1 |
| `add(ctx, key, amount)` | Add amount |
| `subtract(ctx, key, amount)` | Subtract amount |
| `count(ctx, key)` | Get current count |
| `estimateCount(ctx, key, shards?)` | Estimated count (faster) |
| `reset(ctx, key)` | Reset to 0 |
| `rebalance(ctx, key)` | Redistribute across shards |
| `for(key)` | Create scoped counter |

## Sharding Trade-offs

| More Shards | Fewer Shards |
|-------------|--------------|
| Higher write throughput | Lower query latency |
| More read dependencies | Fewer read dependencies |
| Better for hot keys | Better for cold keys |

## Notes

- Default: 16 shards per key
- Floating-point counts may accumulate fractions - use `Math.round()` for integers
- Best when writes >> reads; frequent reads negate sharding benefits
