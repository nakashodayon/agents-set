# Twilio Integration

SMS/MMS messaging with Twilio API.

## Installation

```bash
npm install @convex-dev/twilio
```

## Setup

Add environment variables:

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
```

## Configure

```ts
// convex/twilio.ts
import { Twilio } from "@convex-dev/twilio";
import { components } from "./_generated/api";

export const twilio = new Twilio(components.twilio);

// Export actions
export const sendMessage = twilio.sendMessage;
```

Register component:

```ts
// convex/convex.config.ts
import { defineApp } from "convex/server";
import twilio from "@convex-dev/twilio/convex.config";

const app = defineApp();
app.use(twilio);
export default app;
```

## Send SMS

```ts
import { twilio } from "./twilio";

// In an action
const result = await twilio.sendMessage(ctx, {
  to: "+1234567890",
  body: "Hello from Convex!",
  from: "+0987654321", // Optional: defaults to TWILIO_PHONE_NUMBER env var
});
```

## Receive SMS (Webhooks)

Register HTTP routes for incoming messages:

```ts
// convex/http.ts
import { httpRouter } from "convex/server";
import { twilio } from "./twilio";

const http = httpRouter();

// Register Twilio webhook routes
twilio.registerRoutes(http, {
  path: "/twilio",
  callback: async (ctx, message) => {
    // Handle incoming SMS
    console.log("Received:", message.Body, "from:", message.From);
    
    // Optionally return a response message
    return { body: "Thanks for your message!" };
  },
});

export default http;
```

Configure webhook in Twilio Console: `https://your-deployment.convex.site/twilio`

## Query Messages

```ts
// List all messages
const messages = await twilio.list(ctx, { limit: 50 });

// List incoming messages
const incoming = await twilio.listIncoming(ctx, { limit: 20 });

// List outgoing messages
const outgoing = await twilio.listOutgoing(ctx, { limit: 20 });

// Get specific message by SID
const message = await twilio.getMessageBySid(ctx, { sid: "SM..." });

// Get message by internal ID
const msg = await twilio.getMessage(ctx, { id: messageId });
```

## API Methods

| Method | Description |
|--------|-------------|
| `sendMessage(ctx, { to, body, from? })` | Send SMS/MMS |
| `registerRoutes(http, { path, callback })` | Register webhook for incoming messages |
| `list(ctx, { limit? })` | List all messages |
| `listIncoming(ctx, { limit? })` | List received messages |
| `listOutgoing(ctx, { limit? })` | List sent messages |
| `getMessageBySid(ctx, { sid })` | Get message by Twilio SID |
| `getMessage(ctx, { id })` | Get message by internal ID |

## MMS (Media Messages)

```ts
// Send MMS with media
await twilio.sendMessage(ctx, {
  to: "+1234567890",
  body: "Check out this image!",
  mediaUrl: ["https://example.com/image.jpg"],
});
```

## Features

- Send/receive SMS and MMS
- Webhook support for incoming messages
- Message history stored in Convex
- Query sent and received messages
- Automatic message status tracking
