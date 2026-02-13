# Presence

Track online users in real-time with automatic heartbeat and disconnect handling.

```bash
npm install @convex-dev/presence
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import presence from "@convex-dev/presence/convex.config.js";

const app = defineApp();
app.use(presence);
export default app;
```

## Server Implementation

```typescript
// convex/presence.ts
import { mutation, query } from "./_generated/server";
import { components } from "./_generated/api";
import { v } from "convex/values";
import { Presence } from "@convex-dev/presence";

const presence = new Presence(components.presence);

// Heartbeat - called periodically to maintain presence
export const heartbeat = mutation({
  args: {
    roomId: v.string(),
    userId: v.string(),
    sessionId: v.string(),
    interval: v.number(),
  },
  handler: async (ctx, { roomId, userId, sessionId, interval }) => {
    return await presence.heartbeat(ctx, roomId, userId, sessionId, interval);
  },
});

// List active users in a room
export const list = query({
  args: { roomToken: v.string() },
  handler: async (ctx, { roomToken }) => {
    return await presence.list(ctx, roomToken);
  },
});

// Disconnect user session
export const disconnect = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, { sessionToken }) => {
    return await presence.disconnect(ctx, sessionToken);
  },
});
```

## React Client

```tsx
import { useState } from "react";
import { api } from "../convex/_generated/api";
import usePresence from "@convex-dev/presence/react";
import FacePile from "@convex-dev/presence/facepile";

function ChatRoom({ roomId }: { roomId: string }) {
  const [name] = useState(() => "User " + Math.floor(Math.random() * 10000));
  const presenceState = usePresence(api.presence, roomId, name);

  return (
    <div>
      <h2>Online Users</h2>
      <FacePile presenceState={presenceState ?? []} />
    </div>
  );
}
```

## Custom Presence Display

```tsx
import usePresence from "@convex-dev/presence/react";
import { api } from "../convex/_generated/api";

function OnlineUsers({ roomId }: { roomId: string }) {
  const users = usePresence(api.presence, roomId, currentUser.name);

  if (!users) return <div>Loading...</div>;

  return (
    <ul>
      {users.map((user) => (
        <li key={user.sessionId}>
          <span className="online-dot" />
          {user.name}
        </li>
      ))}
    </ul>
  );
}
```

## React Native Support

```bash
npx expo install react-native expo-crypto
```

```typescript
import { usePresence } from "@convex-dev/presence/react-native";
```

## Hook Parameters

| Parameter | Description |
|-----------|-------------|
| `api.presence` | Presence API functions |
| `roomId` | Room/channel identifier |
| `userName` | Display name for current user |

## API Methods

| Method | Description |
|--------|-------------|
| `heartbeat` | Update user's presence status |
| `list` | Get all active users in a room |
| `disconnect` | Remove user from presence tracking |
| `listUser` | Check if user is online in any room |

## Features

- **Automatic Heartbeat**: Hook handles periodic status updates
- **Graceful Disconnect**: Cleanup on tab close/navigation
- **Efficient Updates**: Only notifies on join/leave events
- **Multi-Room Support**: Track presence across different rooms
- **Built-in FacePile**: Ready-to-use avatar component

## Use Cases

- Show who's online in a chat room
- Display active collaborators in a document
- Track user activity in real-time apps
- Typing indicators and cursor presence
