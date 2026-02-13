# Convex FS

Path-based file management with CDN delivery via Bunny.net.

```bash
npm install convex-fs
```

> **Note:** This component is in Alpha. APIs may change before 1.0.

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import convexFs from "convex-fs/convex.config";

const app = defineApp();
app.use(convexFs);
export default app;
```

## Environment Variables

Set via `npx convex env set`:

| Variable | Description |
|----------|-------------|
| `BUNNY_API_KEY` | Bunny.net API key |
| `BUNNY_STORAGE_ZONE` | Storage zone name |
| `BUNNY_STORAGE_PASSWORD` | Storage zone password |
| `BUNNY_CDN_URL` | CDN hostname URL |

## Core Features

### Path-Based Organization

Files are organized using familiar filesystem paths:

```typescript
// Store file at specific path
await fs.upload(ctx, "/images/profile/avatar.png", blob);

// Read file
const file = await fs.get(ctx, "/images/profile/avatar.png");

// Delete file
await fs.delete(ctx, "/images/profile/avatar.png");
```

### Directory Operations

```typescript
// List files in directory
const files = await fs.list(ctx, "/images/profile/");

// Move file
await fs.move(ctx, "/old/path.png", "/new/path.png");

// Copy file (zero-copy, reference-counted)
await fs.copy(ctx, "/source.png", "/destination.png");
```

### Signed CDN URLs

Generate time-limited download URLs:

```typescript
// Generate signed URL with expiration
const url = await fs.getSignedUrl(ctx, "/files/document.pdf", {
  expiresIn: 3600, // 1 hour
});
```

### Atomic Transactions

Operations support preconditions for safe concurrent modifications:

```typescript
// Move only if destination doesn't exist
await fs.move(ctx, "/source.txt", "/dest.txt", {
  precondition: { destMustNotExist: true },
});

// Delete only if file hasn't changed
await fs.delete(ctx, "/file.txt", {
  precondition: { etag: expectedEtag },
});
```

### Soft Deletes

Configure grace period for accidental deletion recovery:

```typescript
// Files can be recovered within grace period
await fs.delete(ctx, "/important.pdf");

// Restore deleted file
await fs.restore(ctx, "/important.pdf");
```

### File Expiration

Automatic cleanup of temporary files:

```typescript
// File expires after 24 hours
await fs.upload(ctx, "/temp/upload.zip", blob, {
  expiresAt: Date.now() + 24 * 60 * 60 * 1000,
});
```

### Reference-Counted Blobs

Duplicate files are automatically deduplicated:

```typescript
// Both paths share same blob storage
await fs.copy(ctx, "/original.png", "/copy1.png");
await fs.copy(ctx, "/original.png", "/copy2.png");
// Blob deleted only when all references removed
```

## CDN Parameters

Pass Bunny.net edge rule transformations:

```typescript
const url = await fs.getSignedUrl(ctx, "/images/photo.jpg", {
  expiresIn: 3600,
  cdnParams: {
    width: 800,
    height: 600,
    quality: 85,
  },
});
```

## Authentication

Custom auth logic for uploads/downloads:

```typescript
// In HTTP routes
registerRoutes(http, components.convexFs, {
  checkAuth: async (ctx, path, operation) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;
    
    // Custom path-based authorization
    if (path.startsWith("/private/")) {
      return path.includes(identity.subject);
    }
    return true;
  },
});
```

## Features

- **Path-Based Management**: Familiar filesystem-style organization
- **Atomic Transactions**: Safe concurrent modifications with preconditions
- **Reference-Counted Blobs**: Automatic deduplication for storage efficiency
- **Signed CDN URLs**: Time-limited downloads via Bunny.net edge network
- **Soft Deletes**: Configurable grace periods for recovery
- **File Expiration**: Automatic cleanup of temporary content
- **Edge Transformations**: Bunny.net CDN parameter support

## Documentation

Full documentation: [convexfs.dev](https://convexfs.dev)
