# ProseMirror Sync

Real-time collaborative text editing with BlockNote or Tiptap.

```bash
npm install @convex-dev/prosemirror-sync
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import prosemirrorSync from "@convex-dev/prosemirror-sync/convex.config.js";

const app = defineApp();
app.use(prosemirrorSync);
export default app;
```

## Server Implementation

```typescript
// convex/editor.ts
import { components } from "./_generated/api";
import { ProsemirrorSync } from "@convex-dev/prosemirror-sync";

const prosemirrorSync = new ProsemirrorSync(components.prosemirrorSync);

export const {
  getSnapshot,
  submitSnapshot,
  latestVersion,
  getSteps,
  submitSteps,
} = prosemirrorSync.syncApi({});
```

## BlockNote Editor

```tsx
import { useBlockNoteSync } from "@convex-dev/prosemirror-sync/blocknote";
import { BlockNoteView } from "@blocknote/mantine";
import { api } from "../convex/_generated/api";

function BlockNoteEditor({ docId }: { docId: string }) {
  const sync = useBlockNoteSync(api.editor, docId);

  if (sync.isLoading) {
    return <p>Loading...</p>;
  }

  if (sync.editor) {
    return <BlockNoteView editor={sync.editor} />;
  }

  return (
    <button onClick={() => sync.create({ type: "doc", content: [] })}>
      Create document
    </button>
  );
}
```

**Note:** BlockNote requires disabling React StrictMode:
- Remove `<React.StrictMode>` wrapper
- Set `reactStrictMode: false` in `next.config.ts`

## Tiptap Editor

```tsx
import { useTiptapSync } from "@convex-dev/prosemirror-sync/tiptap";
import { EditorContent, EditorProvider } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { api } from "../convex/_generated/api";

function TiptapEditor({ docId }: { docId: string }) {
  const sync = useTiptapSync(api.editor, docId);

  if (sync.isLoading) {
    return <p>Loading...</p>;
  }

  if (sync.initialContent !== null) {
    return (
      <EditorProvider
        content={sync.initialContent}
        extensions={[StarterKit, sync.extension]}
      >
        <EditorContent editor={null} />
      </EditorProvider>
    );
  }

  return (
    <button onClick={() => sync.create({ type: "doc", content: [] })}>
      Create document
    </button>
  );
}
```

## Server-Side Document Creation

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const createDocument = mutation({
  args: { id: v.string(), title: v.string() },
  handler: async (ctx, args) => {
    await prosemirrorSync.create(ctx, args.id, {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: args.title }],
        },
      ],
    });
  },
});
```

## Server-Side Transformation

```typescript
import { action } from "./_generated/server";
import { v } from "convex/values";
import { EditorState } from "@tiptap/pm/state";
import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";

const extensions = [StarterKit];

export const insertText = action({
  args: { id: v.string(), text: v.string() },
  handler: async (ctx, args) => {
    const schema = getSchema(extensions);
    await prosemirrorSync.transform(ctx, args.id, schema, (doc) => {
      const tr = EditorState.create({ doc }).tr;
      tr.insertText(args.text, 0);
      return tr;
    });
  },
});
```

## AI Content Integration

```typescript
import { action } from "./_generated/server";
import { Transform } from "@tiptap/pm/transform";

export const insertAIContent = action({
  args: { id: v.string(), prompt: v.string() },
  handler: async (ctx, args) => {
    const schema = getSchema(extensions);
    
    // Get current document state
    const { doc, version } = await prosemirrorSync.getDoc(ctx, args.id, schema);
    
    // Generate AI content
    const content = await generateAIContent(args.prompt);
    
    // Apply transformation with version check
    await prosemirrorSync.transform(ctx, args.id, schema, (doc, v) => {
      if (v !== version) return null; // Document changed, abort
      const tr = new Transform(doc);
      tr.insert(0, schema.text(content));
      return tr;
    });
  },
});
```

## Sync Hook Options

```typescript
const sync = useTiptapSync(api.editor, docId, {
  snapshotDebounceMs: 1000, // Snapshot debounce interval (default: 1000)
});
```

## Sync Hook Return Values

| Field | Description |
|-------|-------------|
| `isLoading` | Document loading state |
| `editor` | BlockNote editor instance (BlockNote) |
| `initialContent` | Initial content for editor (Tiptap) |
| `extension` | Sync extension to add to Tiptap |
| `create` | Function to create new document |

## Conflict Resolution

The component uses **Operational Transformations (OT)**:

- Changes submitted as fine-grained "steps"
- Server maintains version history
- Clients automatically rebase local changes against remote
- Position mapping handles concurrent edits
- Use `getSteps` for manual position mapping across versions

## Features

- **Real-time Sync**: Changes propagate instantly to all clients
- **Offline Support**: Local changes sync when reconnected
- **Debounced Snapshots**: Efficient persistence at idle moments
- **Server Transforms**: Programmatic document modifications
- **Version Control**: Track and merge concurrent changes
