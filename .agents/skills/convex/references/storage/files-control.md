# Files Control

Access-key-based file authorization with presigned uploads and secure downloads.

```bash
npm install @gilhrpenner/convex-files-control
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import convexFilesControl from "@gilhrpenner/convex-files-control/convex.config";

const app = defineApp();
app.use(convexFilesControl);
export default app;
```

## Access Control API

```typescript
// convex/files.ts
import { components } from "./_generated/api";

// Grant access
await ctx.runMutation(
  components.convexFilesControl.accessControl.addAccessKey,
  { storageId, accessKey: userId }
);

// Revoke access
await ctx.runMutation(
  components.convexFilesControl.accessControl.removeAccessKey,
  { storageId, accessKey: userId }
);

// Set file expiration
await ctx.runMutation(
  components.convexFilesControl.accessControl.updateFileExpiration,
  { storageId, expiresAt: Date.now() + 24 * 60 * 60 * 1000 }
);

// Check access
const hasAccess = await ctx.runQuery(
  components.convexFilesControl.queries.hasAccessKey,
  { storageId, accessKey: userId }
);

// List access keys (paginated)
const keys = await ctx.runQuery(
  components.convexFilesControl.queries.listAccessKeysPage,
  { storageId, paginationOpts }
);

// Get file metadata
const file = await ctx.runQuery(
  components.convexFilesControl.queries.getFile,
  { storageId }
);
```

## Presigned Upload Flow

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { components } from "./_generated/api";

export const generateUploadUrl = mutation({
  args: { provider: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Unauthorized");

    return await ctx.runMutation(
      components.convexFilesControl.upload.generateUploadUrl,
      { provider: args.provider }
    );
  },
});

export const finalizeUpload = mutation({
  args: {
    uploadToken: v.string(),
    storageId: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Unauthorized");

    return await ctx.runMutation(
      components.convexFilesControl.upload.finalizeUpload,
      {
        uploadToken: args.uploadToken,
        storageId: args.storageId,
        accessKeys: [identity.subject],
      }
    );
  },
});
```

## Client Upload

```typescript
// Generate URL and upload
const { uploadUrl, uploadToken } = await generateUploadUrl({
  provider: "convex",
});

const uploadResponse = await fetch(uploadUrl, {
  method: "POST",
  body: file,
  headers: { "Content-Type": file.type || "application/octet-stream" },
});

const { storageId } = await uploadResponse.json();

// Finalize upload with access control
await finalizeUpload({ uploadToken, storageId });
```

## React Upload Hook

```tsx
import { useUploadFile } from "@gilhrpenner/convex-files-control/react";
import { api } from "../convex/_generated/api";

function FileUploader() {
  const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL;
  
  const { uploadFile } = useUploadFile(api.files, {
    method: "presigned",
    http: { baseUrl: convexSiteUrl },
  });

  const handleUpload = async (file: File) => {
    await uploadFile({ file, provider: "convex" });
  };

  return <input type="file" onChange={(e) => handleUpload(e.target.files![0])} />;
}
```

## Download Grants

```typescript
export const createDownloadGrant = mutation({
  args: { storageId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Unauthorized");

    return await ctx.runMutation(
      components.convexFilesControl.download.createDownloadGrant,
      {
        storageId: args.storageId,
        maxUses: 1,
        expiresAt: Date.now() + 60 * 60 * 1000, // 1 hour
        shareableLink: false,
      }
    );
  },
});
```

## HTTP Routes with Auth

```typescript
// convex/http.ts
import { httpRouter } from "convex/server";
import { registerRoutes } from "@gilhrpenner/convex-files-control";
import { components } from "./_generated/api";

const http = httpRouter();

registerRoutes(http, components.convexFilesControl, {
  pathPrefix: "files",
  enableUploadRoute: true,
  checkUploadRequest: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return { accessKeys: [identity.subject] };
  },
  checkDownloadRequest: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    return identity ? { accessKey: identity.subject } : null;
  },
});

export default http;
```

## Cleanup Cron

```typescript
// convex/crons.ts
import { cronJobs } from "convex/server";
import { components } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "cleanup expired files",
  { hours: 1 },
  components.convexFilesControl.cleanUp.cleanupExpired
);

export default crons;
```

## R2 Storage Support

```typescript
registerRoutes(http, components.convexFilesControl, {
  pathPrefix: "files",
  r2Config: {
    accountId: process.env.R2_ACCOUNT_ID!,
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    bucketName: process.env.R2_BUCKET_NAME!,
  },
});
```

## Features

- **Access Key Authorization**: Grant/revoke per-file access
- **Presigned Uploads**: Secure direct-to-storage uploads
- **Download Grants**: Time-limited, usage-limited download links
- **File Expiration**: Automatic cleanup of temporary files
- **R2 Support**: Use Cloudflare R2 as storage provider
- **Auth Hooks**: Custom authentication for uploads/downloads
