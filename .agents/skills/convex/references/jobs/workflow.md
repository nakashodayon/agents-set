# Workflow

Durable multi-step workflows with automatic state persistence.

```bash
npm install @convex-dev/workflow
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import workflow from "@convex-dev/workflow/convex.config.js";

const app = defineApp();
app.use(workflow);
export default app;
```

## Initialize Workflow Manager

```typescript
// convex/workflow.ts
import { WorkflowManager } from "@convex-dev/workflow";
import { components } from "./_generated/api";

export const workflow = new WorkflowManager(components.workflow, {
  workpoolOptions: {
    maxParallelism: 10,
    retryActionsByDefault: true,
    defaultRetryBehavior: {
      maxAttempts: 3,
      initialBackoffMs: 100,
      base: 2,
    },
  },
});
```

## Define Workflow

```typescript
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { workflow } from "./workflow";

// Always annotate return type to avoid type cycles
export const orderWorkflow = workflow.define({
  args: { orderId: v.id("orders") },
  returns: v.object({ success: v.boolean() }),
  handler: async (step, args): Promise<{ success: boolean }> => {
    // Step 1: Validate order
    const order = await step.runQuery(internal.orders.get, {
      id: args.orderId,
    });

    // Step 2: Process payment
    const payment = await step.runAction(internal.payments.charge, {
      amount: order.total,
    });

    // Step 3: Update order status
    await step.runMutation(internal.orders.updateStatus, {
      id: args.orderId,
      status: "paid",
    });

    return { success: true };
  },
});
```

## Start Workflow

```typescript
import { mutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { workflow } from "./workflow";

export const startOrder = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const workflowId = await workflow.start(
      ctx,
      internal.workflows.orderWorkflow,
      { orderId: args.orderId }
    );
    return workflowId;
  },
});
```

## Parallel Steps

```typescript
export const parallelWorkflow = workflow.define({
  args: { urls: v.array(v.string()) },
  returns: v.array(v.string()),
  handler: async (step, args): Promise<string[]> => {
    // All steps run in parallel
    const results = await Promise.all(
      args.urls.map((url) =>
        step.runAction(internal.scraper.fetch, { url })
      )
    );
    return results;
  },
});
```

## Nested Workflows

```typescript
export const parentWorkflow = workflow.define({
  args: { items: v.array(v.string()) },
  returns: v.null(),
  handler: async (step, args): Promise<null> => {
    for (const item of args.items) {
      await step.runWorkflow(internal.workflows.childWorkflow, { item });
    }
    return null;
  },
});
```

## Check Status

```typescript
import { query, mutation } from "./_generated/server";
import { workflow } from "./workflow";

export const getWorkflowStatus = query({
  args: { workflowId: v.string() },
  handler: async (ctx, args) => {
    return await workflow.status(ctx, args.workflowId);
  },
});
```

## Cancel Workflow

```typescript
export const cancelWorkflow = mutation({
  args: { workflowId: v.string() },
  handler: async (ctx, args) => {
    await workflow.cancel(ctx, args.workflowId);
  },
});
```

## Cleanup

```typescript
export const cleanupWorkflow = mutation({
  args: { workflowId: v.string() },
  handler: async (ctx, args) => {
    await workflow.cleanup(ctx, args.workflowId);
  },
});
```

## Events & Signals

```typescript
// Wait for external event in workflow
export const approvalWorkflow = workflow.define({
  args: { requestId: v.string() },
  returns: v.boolean(),
  handler: async (step, args): Promise<boolean> => {
    // Wait for approval event
    const approved = await step.awaitEvent({
      name: "approval",
      validator: v.boolean(),
    });
    return approved;
  },
});

// Send event from outside
export const approveRequest = mutation({
  args: { workflowId: v.string(), approved: v.boolean() },
  handler: async (ctx, args) => {
    await workflow.sendEvent(ctx, {
      name: "approval",
      workflowId: args.workflowId,
      value: args.approved,
    });
  },
});
```

## Completion Callback

```typescript
export const startWithCallback = mutation({
  args: { data: v.any() },
  handler: async (ctx, args) => {
    const workflowId = await workflow.start(
      ctx,
      internal.workflows.myWorkflow,
      args,
      {
        onComplete: internal.handlers.workflowComplete,
        context: { startedAt: Date.now() },
      }
    );
    return workflowId;
  },
});
```

## Per-Step Retry

```typescript
await step.runAction(internal.external.callApi, args, {
  retry: {
    maxAttempts: 5,
    initialBackoffMs: 500,
    base: 2,
  },
});
```

## Step Methods

| Method | Description |
|--------|-------------|
| `step.runQuery(fn, args)` | Execute internal query |
| `step.runMutation(fn, args)` | Execute internal mutation |
| `step.runAction(fn, args, opts?)` | Execute internal action |
| `step.runWorkflow(fn, args)` | Execute nested workflow |
| `step.awaitEvent(opts)` | Wait for external event |

## Limitations

- Steps can only pass/return up to 1 MiB of data
- 8 MiB journal size limit for workflow state
- Workflows must be deterministic
- No `fetch`, `crypto` in workflow handler (use in actions)
- `Math.random()` and `Date` are patched for determinism
- Max parallelism: 20 (Free), higher on Pro
