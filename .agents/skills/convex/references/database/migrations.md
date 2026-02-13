# Migrations

Schema and data migrations with batching and progress tracking.

```bash
npm install @convex-dev/migrations
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import migrations from "@convex-dev/migrations/convex.config.js";

const app = defineApp();
app.use(migrations);
export default app;
```

## Initialize Migrations

```typescript
// convex/migrations.ts
import { Migrations } from "@convex-dev/migrations";
import { components } from "./_generated/api";
import { DataModel } from "./_generated/dataModel";

export const migrations = new Migrations<DataModel>(components.migrations);
export const run = migrations.runner();
```

## Define Migrations

### Basic Migration

```typescript
import { internal } from "./_generated/api";
import { migrations } from "./migrations";

export const setDefaultValue = migrations.define({
  table: "users",
  migrateOne: async (ctx, doc) => {
    if (doc.status === undefined) {
      await ctx.db.patch(doc._id, { status: "active" });
    }
  },
});
```

### Shorthand (Return Patch)

```typescript
export const clearField = migrations.define({
  table: "users",
  migrateOne: (ctx, doc) => ({ legacyField: undefined }),
});
```

### Subset Migration (Using Index)

```typescript
export const fixEmptyNames = migrations.define({
  table: "users",
  customRange: (query) =>
    query.withIndex("by_name", (q) => q.eq("name", "")),
  migrateOne: (ctx, doc) => ({ name: "<unknown>" }),
});
```

## Run Migrations

### Single Migration (CLI)

```bash
npx convex run migrations:run
npx convex run migrations:run --prod
```

### Single Migration (Programmatically)

```typescript
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { migrations } from "./migrations";

export const runSetDefault = mutation({
  handler: async (ctx) => {
    await migrations.runOne(ctx, internal.migrations.setDefaultValue);
  },
});
```

### Serial Migrations

```typescript
// Define runner with migration list
export const runAll = migrations.runner([
  internal.migrations.setDefaultValue,
  internal.migrations.fixEmptyNames,
  internal.migrations.clearField,
]);
```

```bash
npx convex run migrations:runAll
```

Or programmatically:

```typescript
await migrations.runSerially(ctx, [
  internal.migrations.setDefaultValue,
  internal.migrations.fixEmptyNames,
]);
```

## Configuration Options

### Batch Size

```typescript
export const clearField = migrations.define({
  table: "users",
  batchSize: 10,  // Default: 100
  migrateOne: (ctx, doc) => ({ field: undefined }),
});

// Override at runtime
await migrations.runOne(ctx, internal.migrations.clearField, {
  batchSize: 1,
});
```

### Parallel Processing

```typescript
export const processInParallel = migrations.define({
  table: "users",
  parallelize: true,  // Process batch in parallel
  migrateOne: async (ctx, doc) => {
    // Ensure no shared state assumptions
    return { processed: true };
  },
});
```

## Migration Control

### Dry Run

```bash
npx convex run migrations:run '{dryRun: true}'
```

### Restart Migration

```bash
npx convex run migrations:run '{cursor: null}'
```

### Cancel Migration

```bash
npx convex run --component migrations lib:cancel '{name: "migrations:setDefaultValue"}'
```

Or programmatically:

```typescript
await migrations.cancel(ctx, internal.migrations.setDefaultValue);
```

### Check Status

```bash
npx convex run --component migrations lib:getStatus --watch
```

```typescript
const status = await migrations.getStatus(ctx, { limit: 10 });

const status = await migrations.getStatus(ctx, {
  migrations: [internal.migrations.setDefaultValue],
});
```

## Sync Migration (Actions/Tests)

```typescript
import { internalAction } from "./_generated/server";
import { runToCompletion } from "@convex-dev/migrations";
import { components, internal } from "./_generated/api";

export const runMigrationSync = internalAction({
  handler: async (ctx) => {
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.setDefaultValue
    );
  },
});
```

## Testing

```typescript
import { convexTest } from "convex-test";
import component from "@convex-dev/migrations/test";
import { runToCompletion } from "@convex-dev/migrations";

test("migration works", async () => {
  const t = convexTest(schema);
  component.register(t);

  await t.run(async (ctx) => {
    await ctx.db.insert("users", { name: "" });
    await runToCompletion(
      ctx,
      components.migrations,
      internal.migrations.fixEmptyNames
    );
    // Verify migration
  });
});
```

## Migration Workflow

1. **Update schema** to allow both old and new values
2. **Update code** to handle both versions
3. **Define migration** to transform data
4. **Deploy** migration and schema changes
5. **Run migration** to completion
6. **Update schema/code** to require new format only

## Production Deployment

```bash
npx convex deploy --cmd 'npm run build' && \
npx convex run migrations:runAll --prod
```

## API Methods

| Method | Description |
|--------|-------------|
| `define(opts)` | Define a migration |
| `runner(migrations?)` | Create CLI runner |
| `runOne(ctx, migration, opts?)` | Run single migration |
| `runSerially(ctx, migrations)` | Run migrations in order |
| `cancel(ctx, migration)` | Stop migration |
| `getStatus(ctx, opts)` | Check migration status |

## Define Options

| Option | Default | Description |
|--------|---------|-------------|
| `table` | - | Table to migrate |
| `migrateOne` | - | Function to migrate each doc |
| `customRange` | - | Filter docs with index |
| `batchSize` | 100 | Docs per batch |
| `parallelize` | false | Process batch in parallel |
