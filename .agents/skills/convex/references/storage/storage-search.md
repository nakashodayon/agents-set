# File Storage & Search Reference

## File Storage

### Generate Upload URL

```typescript
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// Generate upload URL (call from client before uploading)
export const generateUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});
```

### Save File Reference

```typescript
export const saveFile = mutation({
  args: {
    storageId: v.id("_storage"),
    filename: v.string(),
    contentType: v.string(),
  },
  returns: v.id("files"),
  handler: async (ctx, args) => {
    return ctx.db.insert("files", {
      storageId: args.storageId,
      filename: args.filename,
      contentType: args.contentType,
      uploadedAt: Date.now(),
    });
  },
});
```

### Get File URL

```typescript
export const getFileUrl = query({
  args: { storageId: v.id("_storage") },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});

// Get file with metadata
export const getFile = query({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const file = await ctx.db.get(args.fileId);
    if (!file) return null;

    const url = await ctx.storage.getUrl(file.storageId);
    return { ...file, url };
  },
});
```

### Delete File

```typescript
export const deleteFile = mutation({
  args: { fileId: v.id("files") },
  handler: async (ctx, args) => {
    const file = await ctx.db.get(args.fileId);
    if (!file) throw new Error("File not found");

    await ctx.storage.delete(file.storageId);
    await ctx.db.delete(args.fileId);
  },
});
```

### Client Upload Flow (React)

```typescript
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";

export function FileUpload() {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const saveFile = useMutation(api.files.saveFile);

  async function handleUpload(file: File) {
    // Step 1: Get upload URL
    const uploadUrl = await generateUploadUrl();

    // Step 2: Upload file to URL
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });

    const { storageId } = await response.json();

    // Step 3: Save file reference to database
    await saveFile({
      storageId,
      filename: file.name,
      contentType: file.type,
    });
  }

  return (
    <input
      type="file"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) handleUpload(file);
      }}
    />
  );
}
```

### Store File in Action

```typescript
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

export const downloadAndStore = internalAction({
  args: { url: v.string() },
  handler: async (ctx, args) => {
    // Download from external URL
    const response = await fetch(args.url);
    const blob = await response.blob();

    // Store in Convex
    const storageId = await ctx.storage.store(blob);

    // Save reference
    await ctx.runMutation(internal.files.saveFile, {
      storageId,
      filename: args.url.split("/").pop() || "download",
      contentType: response.headers.get("content-type") || "application/octet-stream",
    });

    return storageId;
  },
});
```

## Full-Text Search

### Schema with Search Index

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  articles: defineTable({
    title: v.string(),
    content: v.string(),
    category: v.string(),
    authorId: v.id("users"),
    publishedAt: v.optional(v.number()),
  })
    .index("by_category", ["category"])
    .index("by_author", ["authorId"])
    .searchIndex("search_content", {
      searchField: "content",
      filterFields: ["category", "authorId"],
    }),

  messages: defineTable({
    body: v.string(),
    channelId: v.id("channels"),
    authorId: v.id("users"),
  })
    .index("by_channel", ["channelId"])
    .searchIndex("search_body", {
      searchField: "body",
      filterFields: ["channelId"],
    }),
});
```

### Search Queries

```typescript
import { query } from "./_generated/server";
import { v } from "convex/values";

// Basic search
export const searchArticles = query({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return ctx.db
      .query("articles")
      .withSearchIndex("search_content", (q) => q.search("content", args.query))
      .take(args.limit ?? 10);
  },
});

// Search with filters
export const searchByCategory = query({
  args: {
    query: v.string(),
    category: v.string(),
  },
  handler: async (ctx, args) => {
    return ctx.db
      .query("articles")
      .withSearchIndex("search_content", (q) =>
        q.search("content", args.query).eq("category", args.category)
      )
      .take(20);
  },
});

// Search with optional filters
export const advancedSearch = query({
  args: {
    query: v.string(),
    category: v.optional(v.string()),
    authorId: v.optional(v.id("users")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let searchQuery = ctx.db
      .query("articles")
      .withSearchIndex("search_content", (q) => {
        let search = q.search("content", args.query);
        if (args.category) {
          search = search.eq("category", args.category);
        }
        if (args.authorId) {
          search = search.eq("authorId", args.authorId);
        }
        return search;
      });

    return searchQuery.take(args.limit ?? 25);
  },
});
```

### Search Messages in Channel

```typescript
export const searchMessages = query({
  args: {
    channelId: v.id("channels"),
    query: v.string(),
  },
  handler: async (ctx, args) => {
    return ctx.db
      .query("messages")
      .withSearchIndex("search_body", (q) =>
        q.search("body", args.query).eq("channelId", args.channelId)
      )
      .take(50);
  },
});
```

## Vector Search

### Schema with Vector Index

```typescript
export default defineSchema({
  documents: defineTable({
    content: v.string(),
    embedding: v.array(v.float64()),
    category: v.optional(v.string()),
  }).vectorIndex("by_embedding", {
    vectorField: "embedding",
    dimensions: 1536, // OpenAI embedding dimensions
    filterFields: ["category"],
  }),
});
```

### Vector Search Query

```typescript
import { action } from "./_generated/server";
import { v } from "convex/values";

export const searchSimilar = action({
  args: {
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // Generate embedding for query
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: args.query,
        model: "text-embedding-3-small",
      }),
    });

    const { data } = await response.json();
    const embedding = data[0].embedding;

    // Vector search
    const results = await ctx.vectorSearch("documents", "by_embedding", {
      vector: embedding,
      limit: args.limit ?? 10,
    });

    // Fetch full documents
    const documents = await Promise.all(
      results.map(async (result) => {
        const doc = await ctx.runQuery(internal.documents.getById, {
          id: result._id,
        });
        return { ...doc, score: result._score };
      })
    );

    return documents;
  },
});
```

### Store Document with Embedding

```typescript
export const createDocument = action({
  args: {
    content: v.string(),
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Generate embedding
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: args.content,
        model: "text-embedding-3-small",
      }),
    });

    const { data } = await response.json();
    const embedding = data[0].embedding;

    // Store document with embedding
    return ctx.runMutation(internal.documents.insert, {
      content: args.content,
      embedding,
      category: args.category,
    });
  },
});
```

## Pagination

### Basic Pagination

```typescript
export const listPaginated = query({
  args: {
    cursor: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("articles")
      .order("desc")
      .paginate({
        numItems: args.limit ?? 10,
        cursor: args.cursor ?? null,
      });

    return {
      items: result.page,
      nextCursor: result.continueCursor,
      isDone: result.isDone,
    };
  },
});
```

### Client Usage

```typescript
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { useState } from "react";

export function ArticleList() {
  const [cursor, setCursor] = useState<string | null>(null);
  const data = useQuery(api.articles.listPaginated, { cursor });

  if (!data) return <div>Loading...</div>;

  return (
    <div>
      {data.items.map((article) => (
        <div key={article._id}>{article.title}</div>
      ))}
      {!data.isDone && (
        <button onClick={() => setCursor(data.nextCursor)}>Load More</button>
      )}
    </div>
  );
}
```
