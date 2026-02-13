# Aggregate

O(log n) counts, sums, and rankings for large datasets.

```bash
npm install @convex-dev/aggregate
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import aggregate from "@convex-dev/aggregate/convex.config.js";

const app = defineApp();
app.use(aggregate);
export default app;
```

For multiple aggregates:

```typescript
app.use(aggregate, { name: "aggregateScores" });
app.use(aggregate, { name: "aggregateByGame" });
```

## Initialize TableAggregate

```typescript
// convex/aggregate.ts
import { TableAggregate } from "@convex-dev/aggregate";
import { components } from "./_generated/api";
import { DataModel } from "./_generated/dataModel";

export const aggregate = new TableAggregate<{
  Key: number;
  DataModel: DataModel;
  TableName: "mytable";
}>(components.aggregate, {
  sortKey: (doc) => doc._creationTime,
  sumValue: (doc) => doc.value,
});
```

## Sync with Table Operations

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { aggregate } from "./aggregate";

// Insert
export const create = mutation({
  args: { value: v.number() },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("mytable", { value: args.value });
    const doc = await ctx.db.get(id);
    await aggregate.insert(ctx, doc!);
    return id;
  },
});

// Update
export const update = mutation({
  args: { id: v.id("mytable"), value: v.number() },
  handler: async (ctx, args) => {
    const oldDoc = await ctx.db.get(args.id);
    await ctx.db.patch(args.id, { value: args.value });
    const newDoc = await ctx.db.get(args.id);
    await aggregate.replace(ctx, oldDoc!, newDoc!);
  },
});

// Delete
export const remove = mutation({
  args: { id: v.id("mytable") },
  handler: async (ctx, args) => {
    const oldDoc = await ctx.db.get(args.id);
    await ctx.db.delete(args.id);
    await aggregate.delete(ctx, oldDoc!);
  },
});
```

## Count Operations

```typescript
import { query } from "./_generated/server";
import { aggregate } from "./aggregate";

// Total count
export const totalCount = query({
  handler: async (ctx) => {
    return await aggregate.count(ctx);
  },
});

// Bounded count
export const countAbove65 = query({
  handler: async (ctx) => {
    return await aggregate.count(ctx, {
      bounds: {
        lower: { key: 65, inclusive: false },
      },
    });
  },
});

// Batch counts
export const countRanges = query({
  handler: async (ctx) => {
    return await aggregate.countBatch(ctx, [
      { bounds: { lower: { key: 0 }, upper: { key: 50 } } },
      { bounds: { lower: { key: 50 }, upper: { key: 100 } } },
    ]);
  },
});
```

## Sum Operations

```typescript
// Total sum
export const totalSum = query({
  handler: async (ctx) => {
    return await aggregate.sum(ctx);
  },
});

// Batch sums
export const sumRanges = query({
  handler: async (ctx) => {
    return await aggregate.sumBatch(ctx, [
      { bounds: { lower: { key: 0 }, upper: { key: 50 } } },
      { bounds: { lower: { key: 50 }, upper: { key: 100 } } },
    ]);
  },
});
```

## Ranking & Lookup

```typescript
// Max value in range
export const maxScore = query({
  handler: async (ctx) => {
    return await aggregate.max(ctx, {
      bounds: { lower: { key: 90 } },
    });
  },
});

// Item at index (for pagination)
export const itemAtRank = query({
  args: { offset: v.number() },
  handler: async (ctx, args) => {
    return await aggregate.at(ctx, args.offset);
  },
});

// Find ranking/position
export const getRanking = query({
  args: { key: v.number() },
  handler: async (ctx, args) => {
    return await aggregate.indexOf(ctx, args.key);
  },
});
```

## Namespaced Aggregates

Partition data for higher throughput:

```typescript
const leaderboardByGame = new TableAggregate<{
  Namespace: Id<"games">;
  Key: number;
  DataModel: DataModel;
  TableName: "scores";
}>(components.leaderboardByGame, {
  namespace: (doc) => doc.gameId,
  sortKey: (doc) => doc.score,
});

// Query within namespace
export const gameHighScore = query({
  args: { gameId: v.id("games") },
  handler: async (ctx, args) => {
    return await leaderboardByGame.max(ctx, {
      namespace: args.gameId,
    });
  },
});
```

## API Methods

| Method | Description |
|--------|-------------|
| `count(ctx, options?)` | Total or bounded count |
| `countBatch(ctx, queries)` | Multiple counts efficiently |
| `sum(ctx, options?)` | Total or bounded sum |
| `sumBatch(ctx, queries)` | Multiple sums efficiently |
| `max(ctx, options?)` | Maximum value in range |
| `at(ctx, offset)` | Item at specific index |
| `atBatch(ctx, offsets)` | Multiple index lookups |
| `indexOf(ctx, key)` | Find position of key |
| `insert(ctx, doc)` | Add document to aggregate |
| `replace(ctx, oldDoc, newDoc)` | Update document |
| `delete(ctx, doc)` | Remove document |

## Features

- **O(log n) Performance**: Efficient for large datasets
- **Reactive Queries**: Automatic UI updates
- **Atomic Transactions**: Consistent with table operations
- **Namespace Partitioning**: Higher write throughput
- **Batch Operations**: Reduced read dependencies
