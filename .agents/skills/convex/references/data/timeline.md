# Timeline

Undo/redo history with checkpoints for state management.

```bash
npm install convex-timeline
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import timeline from "convex-timeline/convex.config.js";

const app = defineApp();
app.use(timeline);
export default app;
```

## Initialize Timeline

```typescript
// convex/timeline.ts
import { Timeline } from "convex-timeline";
import { components } from "./_generated/api";

// Unlimited history
export const timeline = new Timeline(components.timeline);

// Global limit
export const timeline = new Timeline(components.timeline, {
  maxNodesPerScope: 100,
});

// Per-prefix limits (longest match wins)
export const timeline = new Timeline(components.timeline, {
  maxNodesPerScope: {
    "doc:": 200,
    "scratch:": 50,
  },
});
```

## Basic Operations

```typescript
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { timeline } from "./timeline";

// Push new state
export const pushState = mutation({
  args: { scope: v.string(), state: v.any() },
  handler: async (ctx, args) => {
    await timeline.push(ctx, args.scope, args.state);
  },
});

// Undo
export const undo = mutation({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    return await timeline.undo(ctx, args.scope);
    // Returns previous state or null if at start
  },
});

// Redo
export const redo = mutation({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    return await timeline.redo(ctx, args.scope);
    // Returns next state or null if at end
  },
});

// Get current state
export const getCurrentState = query({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    return await timeline.currentDocument(ctx, args.scope);
  },
});

// Get status
export const getStatus = query({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    return await timeline.status(ctx, args.scope);
    // Returns { canUndo, canRedo, position, length }
  },
});
```

## Scoped Timeline Pattern

```typescript
// Create scoped facade
const docTimeline = timeline.forScope("doc:123");

export const pushDocState = mutation({
  args: { state: v.any() },
  handler: async (ctx, args) => {
    await docTimeline.push(ctx, args.state);
  },
});

export const undoDoc = mutation({
  handler: async (ctx) => {
    return await docTimeline.undo(ctx);
  },
});
```

## Checkpoints

Named snapshots independent of linear history:

```typescript
// Create checkpoint
export const saveCheckpoint = mutation({
  args: { scope: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    await timeline.createCheckpoint(ctx, args.scope, args.name);
  },
});

// Restore checkpoint (pushes as new node, undoable)
export const restoreCheckpoint = mutation({
  args: { scope: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    await timeline.restoreCheckpoint(ctx, args.scope, args.name);
  },
});

// Get checkpoint state without restoring
export const getCheckpoint = query({
  args: { scope: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    return await timeline.getCheckpointDocument(ctx, args.scope, args.name);
  },
});

// List all checkpoints
export const listCheckpoints = query({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    return await timeline.listCheckpoints(ctx, args.scope);
    // Returns checkpoints with names and positions
  },
});

// Delete checkpoint
export const deleteCheckpoint = mutation({
  args: { scope: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    await timeline.deleteCheckpoint(ctx, args.scope, args.name);
  },
});
```

## Inspection

```typescript
// Get state at specific position
export const getStateAtPosition = query({
  args: { scope: v.string(), position: v.number() },
  handler: async (ctx, args) => {
    return await timeline.getDocumentAtPosition(ctx, args.scope, args.position);
  },
});

// List all nodes
export const listHistory = query({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    return await timeline.listNodes(ctx, args.scope);
    // Returns nodes with positions and documents
  },
});
```

## Clear/Delete

```typescript
// Clear history (preserves checkpoints)
export const clearHistory = mutation({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    await timeline.clear(ctx, args.scope);
  },
});

// Delete scope and all data including checkpoints
export const deleteScope = mutation({
  args: { scope: v.string() },
  handler: async (ctx, args) => {
    await timeline.deleteScope(ctx, args.scope);
  },
});
```

## API Methods

| Method | Description |
|--------|-------------|
| `push(ctx, scope, state)` | Push new state |
| `undo(ctx, scope, count?)` | Move head back |
| `redo(ctx, scope, count?)` | Move head forward |
| `currentDocument(ctx, scope)` | Get current state |
| `status(ctx, scope)` | Get canUndo/canRedo/position/length |
| `clear(ctx, scope)` | Clear history (keep checkpoints) |
| `deleteScope(ctx, scope)` | Delete all data |
| `createCheckpoint(ctx, scope, name)` | Save named checkpoint |
| `restoreCheckpoint(ctx, scope, name)` | Restore checkpoint |
| `getCheckpointDocument(ctx, scope, name)` | Get checkpoint state |
| `listCheckpoints(ctx, scope)` | List all checkpoints |
| `deleteCheckpoint(ctx, scope, name)` | Delete checkpoint |
| `getDocumentAtPosition(ctx, scope, pos)` | Get state at position |
| `listNodes(ctx, scope)` | List all history nodes |
| `forScope(scope)` | Create scoped facade |

## Pruning Behavior

When you undo and then push new state, the redo branch is pruned to save storage. Checkpoints persist through pruning and can recover removed states.

## Use Cases

- Document editing with undo/redo
- Form state history
- Game state snapshots
- Version control for user content
