# Nano Banana

AI image generation with Gemini, persistent storage, and reactive status.

```bash
npm install convex-nano-banana
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import nanoBanana from "convex-nano-banana/convex.config";

const app = defineApp();
app.use(nanoBanana);
export default app;
```

## Initialize Client

```typescript
// convex/images.ts
import { NanoBanana } from "convex-nano-banana";
import { components } from "./_generated/api";

const nanoBanana = new NanoBanana(components.nanoBanana, {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  defaultModel: "gemini-2.5-flash-image",
});
```

## Generate Image

```typescript
import { action } from "./_generated/server";
import { v } from "convex/values";

export const generateImage = action({
  args: {
    userId: v.string(),
    prompt: v.string(),
    aspectRatio: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const generationId = await nanoBanana.generate(ctx, {
      userId: args.userId,
      prompt: args.prompt,
      aspectRatio: args.aspectRatio,
    });
    return generationId;
  },
});
```

## Edit Existing Image

```typescript
// Edit from base64
export const editImage = action({
  args: {
    userId: v.string(),
    prompt: v.string(),
    imageBase64: v.string(),
    mimeType: v.string(),
  },
  handler: async (ctx, args) => {
    return await nanoBanana.edit(ctx, {
      userId: args.userId,
      prompt: args.prompt,
      inputImages: [{
        base64: args.imageBase64,
        mimeType: args.mimeType,
      }],
    });
  },
});

// Edit from storage
export const editFromStorage = action({
  args: {
    userId: v.string(),
    prompt: v.string(),
    storageIds: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    return await nanoBanana.editFromStorage(ctx, {
      userId: args.userId,
      prompt: args.prompt,
      inputStorageIds: args.storageIds,
    });
  },
});
```

## Query Status

```typescript
import { query } from "./_generated/server";
import { v } from "convex/values";

export const getGeneration = query({
  args: { generationId: v.string() },
  handler: async (ctx, args) => {
    return await nanoBanana.get(ctx, args);
  },
});

export const listGenerations = query({
  args: {
    userId: v.string(),
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await nanoBanana.list(ctx, args);
    // Returns: { generations, hasMore, cursor }
  },
});

export const listByStatus = query({
  args: { status: v.string() },
  handler: async (ctx, args) => {
    return await nanoBanana.listByStatus(ctx, {
      status: args.status as "pending" | "generating" | "complete" | "failed",
    });
  },
});
```

## Delete Generations

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const deleteGeneration = mutation({
  args: { generationId: v.string() },
  handler: async (ctx, args) => {
    await nanoBanana.delete(ctx, args);
  },
});

export const deleteAllForUser = mutation({
  args: { userId: v.string() },
  handler: async (ctx, args) => {
    await nanoBanana.deleteAllForUser(ctx, args);
  },
});
```

## React Client

```tsx
import { useAction, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useState } from "react";

function ImageGenerator({ userId }: { userId: string }) {
  const [prompt, setPrompt] = useState("");
  const [generationId, setGenerationId] = useState<string | null>(null);

  const generate = useAction(api.images.generateImage);
  const generation = useQuery(
    api.images.getGeneration,
    generationId ? { generationId } : "skip"
  );

  const handleGenerate = async () => {
    const id = await generate({ userId, prompt });
    setGenerationId(id);
  };

  return (
    <div>
      <input
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe your image..."
      />
      <button onClick={handleGenerate}>Generate</button>

      {generation?.status === "generating" && <p>Generating...</p>}
      
      {generation?.status === "complete" && generation.imageUrl && (
        <img src={generation.imageUrl} alt={generation.prompt} />
      )}
      
      {generation?.status === "failed" && (
        <p>Error: {generation.error}</p>
      )}
    </div>
  );
}
```

## Models

| Model | Description | Max Resolution |
|-------|-------------|----------------|
| `gemini-2.5-flash-image` | Fast (default) | 1024px |
| `gemini-3-pro-image-preview` | High quality | 4096px |

## Aspect Ratios

`"1:1"`, `"2:3"`, `"3:2"`, `"3:4"`, `"4:3"`, `"4:5"`, `"5:4"`, `"9:16"`, `"16:9"`, `"21:9"`

## Image Sizes (Pro Model)

`"1K"`, `"2K"`, `"4K"` (only for `gemini-3-pro-image-preview`)

## Generation Status

| Status | Description |
|--------|-------------|
| `pending` | Created, not started |
| `generating` | Currently processing |
| `complete` | Success (check `imageUrl`) |
| `failed` | Failed (check `error`) |

## API Key Security

```bash
# Set via environment
npx convex env set GEMINI_API_KEY your-key-here
```

Or per-user keys:

```typescript
export const generateImage = action({
  args: { prompt: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const apiKey = await getUserApiKey(ctx, user.id);

    return await nanoBanana.generate(ctx, {
      userId: user.id,
      prompt: args.prompt,
      GEMINI_API_KEY: apiKey,
    });
  },
});
```

## API Methods

| Method | Description |
|--------|-------------|
| `generate(ctx, opts)` | Create image from prompt |
| `edit(ctx, opts)` | Edit image with base64 input |
| `editFromStorage(ctx, opts)` | Edit image from storage ID |
| `get(ctx, { generationId })` | Get generation status |
| `list(ctx, opts)` | List user's generations |
| `listByStatus(ctx, opts)` | Filter by status |
| `delete(ctx, { generationId })` | Delete generation |
| `deleteAllForUser(ctx, opts)` | Delete all for user |

## Features

- Text-to-image generation
- Image editing with instructions
- Persistent file storage in Convex
- Real-time reactive status queries
- Generation history with timing metrics
