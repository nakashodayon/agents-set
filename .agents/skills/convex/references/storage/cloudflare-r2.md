# Cloudflare R2 Storage (@convex-dev/r2)

Integrate Cloudflare R2 object storage with Convex for file uploads, downloads, and management.

## Installation

```bash
npm install @convex-dev/r2
```

## Setup

### 1. Configure Component

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import r2 from "@convex-dev/r2/convex.config.js";

const app = defineApp();
app.use(r2);
export default app;
```

### 2. Environment Variables

Set via `npx convex env set`:

| Variable | Description |
|----------|-------------|
| `R2_BUCKET` | Your R2 bucket name |
| `R2_TOKEN` | API token value |
| `R2_ACCESS_KEY_ID` | Access key identifier |
| `R2_SECRET_ACCESS_KEY` | Secret access key |
| `R2_ENDPOINT` | Cloudflare endpoint URL (e.g., `https://<account_id>.r2.cloudflarestorage.com`) |

### 3. Configure CORS

In Cloudflare R2 bucket settings, add CORS policy:

```json
[
  {
    "AllowedOrigins": ["https://your-domain.com", "http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

## Initialize Client

```typescript
// convex/r2.ts
import { R2 } from "@convex-dev/r2";
import { components } from "./_generated/api";

export const r2 = new R2(components.r2);
```

## Generate Upload URL

```typescript
// convex/r2.ts
import { action } from "./_generated/server";
import { v } from "convex/values";
import { r2 } from "./r2";

export const generateUploadUrl = action({
  args: {
    key: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await r2.generateUploadUrl(args.key);
  },
});
```

## Client-Side Upload (React)

```tsx
import { useUploadFile } from "@convex-dev/r2/react";
import { api } from "../convex/_generated/api";

function FileUploader() {
  const uploadFile = useUploadFile(api.r2);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const key = await uploadFile(file);
    console.log("Uploaded file key:", key);
  };

  return <input type="file" onChange={handleUpload} />;
}
```

### With Progress Tracking

```tsx
function FileUploaderWithProgress() {
  const uploadFile = useUploadFile(api.r2);
  const [progress, setProgress] = useState(0);

  const handleUpload = async (file: File) => {
    const key = await uploadFile(file, {
      onProgress: (p) => setProgress(Math.round(p * 100)),
    });
    return key;
  };

  return (
    <div>
      <input type="file" onChange={(e) => handleUpload(e.target.files![0])} />
      {progress > 0 && <p>Upload: {progress}%</p>}
    </div>
  );
}
```

## Server-Side Upload

```typescript
// convex/files.ts
import { action } from "./_generated/server";
import { v } from "convex/values";
import { r2 } from "./r2";

export const storeFromUrl = action({
  args: { url: v.string(), filename: v.string() },
  handler: async (ctx, args) => {
    const response = await fetch(args.url);
    const blob = await response.blob();

    const key = await r2.store(ctx, blob, {
      key: args.filename,
      type: blob.type,
    });

    return key;
  },
});

export const storeWithMetadata = action({
  args: { data: v.bytes(), filename: v.string(), contentType: v.string() },
  handler: async (ctx, args) => {
    const blob = new Blob([args.data], { type: args.contentType });

    const key = await r2.store(ctx, blob, {
      key: args.filename,
      type: args.contentType,
      disposition: `attachment; filename="${args.filename}"`,
    });

    return key;
  },
});
```

## Get File URL (Presigned)

```typescript
// convex/r2.ts
export const getFileUrl = action({
  args: {
    key: v.string(),
    expiresIn: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // Default expiration: 900 seconds (15 minutes)
    return await r2.getUrl(args.key, {
      expiresIn: args.expiresIn ?? 900,
    });
  },
});

// For longer expiration (e.g., 24 hours)
export const getLongLivedUrl = action({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    return await r2.getUrl(args.key, {
      expiresIn: 86400, // 24 hours
    });
  },
});
```

## Delete File

```typescript
export const deleteFile = action({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    await r2.deleteObject(ctx, args.key);
  },
});
```

## Get File Metadata

```typescript
export const getMetadata = action({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    // Returns: ContentType, ContentLength, LastModified
    return await r2.getMetadata(args.key);
  },
});
```

## List Files

```typescript
export const listFiles = action({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await r2.listMetadata(ctx, args.limit);
  },
});

// With pagination
export const listFilesPaginated = action({
  args: {
    cursor: v.optional(v.string()),
    numItems: v.number(),
  },
  handler: async (ctx, args) => {
    return await r2.pageMetadata(ctx, {
      cursor: args.cursor ?? null,
      numItems: args.numItems,
    });
  },
});
```

## Metadata Sync Callback

Track uploaded files in your Convex database:

```typescript
// convex/r2.ts
import { R2 } from "@convex-dev/r2";
import { components, internal } from "./_generated/api";

export const r2 = new R2(components.r2, {
  onSyncMetadata: internal.files.syncMetadata,
});

// convex/files.ts
import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const syncMetadata = internalMutation({
  args: {
    key: v.string(),
    contentType: v.string(),
    contentLength: v.number(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("files", {
      key: args.key,
      contentType: args.contentType,
      size: args.contentLength,
      uploadedAt: Date.now(),
    });
  },
});
```

## React: Display Image

```tsx
import { useAction } from "convex/react";
import { api } from "../convex/_generated/api";
import { useState, useEffect } from "react";

function R2Image({ fileKey }: { fileKey: string }) {
  const getUrl = useAction(api.r2.getFileUrl);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    getUrl({ key: fileKey }).then(setUrl);
  }, [fileKey, getUrl]);

  if (!url) return <div>Loading...</div>;
  return <img src={url} alt="" />;
}
```

## React: File Download

```tsx
function DownloadButton({ fileKey, filename }: { fileKey: string; filename: string }) {
  const getUrl = useAction(api.r2.getFileUrl);

  const handleDownload = async () => {
    const url = await getUrl({ key: fileKey });
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
  };

  return <button onClick={handleDownload}>Download</button>;
}
```

## Custom Key Naming

```typescript
// Generate unique key with user ID prefix
export const uploadWithUserPrefix = action({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const key = `${identity.subject}/${crypto.randomUUID()}`;
    return await r2.generateUploadUrl(key);
  },
});

// Organized by date
export const uploadWithDatePrefix = action({
  args: { filename: v.string() },
  handler: async (ctx, args) => {
    const date = new Date().toISOString().split("T")[0];
    const key = `uploads/${date}/${args.filename}`;
    return await r2.generateUploadUrl(key);
  },
});
```

## Complete Upload Flow Example

```tsx
import { useUploadFile } from "@convex-dev/r2/react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";

function ImageUploadForm() {
  const uploadFile = useUploadFile(api.r2);
  const saveImage = useMutation(api.images.save);
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("image") as HTMLInputElement;
    const file = fileInput.files?.[0];

    if (!file) return;

    setUploading(true);
    try {
      const key = await uploadFile(file);
      await saveImage({ key, filename: file.name });
      form.reset();
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input type="file" name="image" accept="image/*" required />
      <button type="submit" disabled={uploading}>
        {uploading ? "Uploading..." : "Upload"}
      </button>
    </form>
  );
}
```

## API Methods Summary

| Method | Purpose |
|--------|---------|
| `generateUploadUrl(key?)` | Create presigned upload URL |
| `store(ctx, blob, options?)` | Server-side file storage |
| `getUrl(key, options?)` | Get presigned download URL |
| `deleteObject(ctx, key)` | Delete file by key |
| `getMetadata(key)` | Get file metadata |
| `listMetadata(ctx, limit?)` | List all file metadata |
| `pageMetadata(ctx, opts)` | Paginated metadata listing |

## Comparison: R2 vs Convex File Storage

| Feature | Convex Storage | Cloudflare R2 |
|---------|----------------|---------------|
| **Cost** | Included in Convex | Separate R2 billing |
| **Size Limit** | 50MB | 5GB+ |
| **CDN** | Convex CDN | Cloudflare CDN |
| **Custom Keys** | No (auto-generated) | Yes |
| **Best For** | Simple uploads | Large files, custom paths |
