# Geospatial

Location-based queries with bounding box and nearest-neighbor search.

```bash
npm install @convex-dev/geospatial
```

> **Note:** Currently in beta. Tested up to ~1,000,000 points.

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import geospatial from "@convex-dev/geospatial/convex.config.js";

const app = defineApp();
app.use(geospatial);
export default app;
```

## Initialize Index

```typescript
// convex/geospatial.ts
import { GeospatialIndex } from "@convex-dev/geospatial";
import { components } from "./_generated/api";

export const geo = new GeospatialIndex(components.geospatial);
```

## Insert Points

```typescript
import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { geo } from "./geospatial";

export const addLocation = mutation({
  args: {
    id: v.string(),
    latitude: v.number(),
    longitude: v.number(),
    category: v.string(),
    rating: v.number(),
  },
  handler: async (ctx, args) => {
    await geo.insert(
      ctx,
      args.id,                              // key
      { latitude: args.latitude, longitude: args.longitude },  // location
      { category: args.category },          // filter keys
      args.rating                           // sort key
    );
  },
});
```

## Rectangle Query (Bounding Box)

```typescript
import { query } from "./_generated/server";
import { v } from "convex/values";
import { geo } from "./geospatial";

export const searchArea = query({
  args: {
    west: v.number(),
    south: v.number(),
    east: v.number(),
    north: v.number(),
  },
  handler: async (ctx, args) => {
    const result = await geo.query(ctx, {
      shape: {
        type: "rectangle",
        rectangle: {
          west: args.west,
          south: args.south,
          east: args.east,
          north: args.north,
        },
      },
      limit: 16,
    });

    return result.results;
    // result.nextCursor available for pagination
  },
});
```

## Nearest Neighbor Search

```typescript
export const findNearest = query({
  args: {
    latitude: v.number(),
    longitude: v.number(),
    maxDistance: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return await geo.nearest(ctx, {
      point: { latitude: args.latitude, longitude: args.longitude },
      limit: 10,
      maxDistance: args.maxDistance ?? 10000, // meters
    });
  },
});
```

## Filtered Queries

```typescript
// Equality filter
export const findCoffeeShops = query({
  args: { latitude: v.number(), longitude: v.number() },
  handler: async (ctx, args) => {
    return await geo.nearest(ctx, {
      point: { latitude: args.latitude, longitude: args.longitude },
      limit: 10,
      filter: (q) => q.eq("category", "coffee"),
    });
  },
});

// Membership filter
export const findRestaurants = query({
  args: { latitude: v.number(), longitude: v.number() },
  handler: async (ctx, args) => {
    return await geo.nearest(ctx, {
      point: { latitude: args.latitude, longitude: args.longitude },
      limit: 10,
      filter: (q) => q.in("category", ["restaurant", "cafe", "bar"]),
    });
  },
});

// Range filter (sort key)
export const findHighRated = query({
  args: { latitude: v.number(), longitude: v.number() },
  handler: async (ctx, args) => {
    return await geo.nearest(ctx, {
      point: { latitude: args.latitude, longitude: args.longitude },
      limit: 10,
      filter: (q) => q.gte("sortKey", 4.0),
    });
  },
});
```

## Get/Remove Points

```typescript
export const getLocation = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    return await geo.get(ctx, args.id);
  },
});

export const removeLocation = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    await geo.remove(ctx, args.id);
  },
});
```

## Pagination

```typescript
export const searchAreaPaginated = query({
  args: {
    west: v.number(),
    south: v.number(),
    east: v.number(),
    north: v.number(),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const result = await geo.query(ctx, {
      shape: {
        type: "rectangle",
        rectangle: {
          west: args.west,
          south: args.south,
          east: args.east,
          north: args.north,
        },
      },
      limit: 16,
      cursor: args.cursor,
    });

    return {
      results: result.results,
      nextCursor: result.nextCursor,
    };
  },
});
```

## API Methods

| Method | Description |
|--------|-------------|
| `insert(ctx, key, location, filterKeys, sortKey)` | Add point |
| `get(ctx, key)` | Retrieve point by key |
| `remove(ctx, key)` | Delete point |
| `query(ctx, options)` | Bounding box search |
| `nearest(ctx, options)` | Nearest neighbor search |

## Filter Conditions

| Condition | Example |
|-----------|---------|
| Equality | `q.eq("category", "coffee")` |
| Membership | `q.in("type", ["a", "b"])` |
| Range (gte) | `q.gte("sortKey", 10)` |
| Range (lt) | `q.lt("sortKey", 30)` |

## Features

- **Bounding Box Queries**: Find points within rectangle
- **Nearest Neighbor**: Find closest points with distance limit
- **Filters**: Equality, membership, and range conditions
- **Pagination**: Cursor-based result pagination
- **Automatic Reactivity**: Real-time updates via Convex
