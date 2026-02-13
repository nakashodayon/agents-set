# Resend

Email sending with queueing, batching, and delivery tracking.

```bash
npm install @convex-dev/resend
```

## Setup

### 1. Environment Variables

```bash
npx convex env set RESEND_API_KEY=re_xxxxx
npx convex env set RESEND_WEBHOOK_SECRET=whsec_xxxxx  # Optional
```

### 2. Register Component

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import resend from "@convex-dev/resend/convex.config.js";

const app = defineApp();
app.use(resend);
export default app;
```

### 3. Initialize Client

```typescript
// convex/email.ts
import { Resend } from "@convex-dev/resend";
import { components } from "./_generated/api";

export const resend = new Resend(components.resend, {
  testMode: false,  // Set false for production
});
```

## Send Email

```typescript
import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { resend } from "./email";

export const sendWelcomeEmail = internalMutation({
  args: { to: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    const emailId = await resend.sendEmail(ctx, {
      from: "App <noreply@myapp.com>",
      to: args.to,
      subject: "Welcome!",
      html: `<h1>Hello ${args.name}</h1><p>Welcome to our app!</p>`,
    });
    return emailId;
  },
});
```

## Send with Template

```typescript
export const sendTemplateEmail = internalMutation({
  args: { to: v.string(), name: v.string() },
  handler: async (ctx, args) => {
    await resend.sendEmail(ctx, {
      from: "App <noreply@myapp.com>",
      to: args.to,
      subject: "Welcome",
      template: {
        id: "welcome-template-id",
        variables: {
          name: args.name,
          verificationLink: "https://myapp.com/verify",
        },
      },
    });
  },
});
```

> **Note:** Cannot use both `template` and `html`/`text` in same email.

## Check Status

```typescript
import { query } from "./_generated/server";
import { v } from "convex/values";
import { resend } from "./email";

export const getEmailStatus = query({
  args: { emailId: v.string() },
  handler: async (ctx, args) => {
    const status = await resend.status(ctx, args.emailId);
    // Returns: { status, bounced, opened, ... }
    return status;
  },
});
```

## Cancel Email

```typescript
export const cancelEmail = internalMutation({
  args: { emailId: v.string() },
  handler: async (ctx, args) => {
    await resend.cancelEmail(ctx, args.emailId);
  },
});
```

> Already-sent emails cannot be cancelled.

## Webhook Integration

### HTTP Route

```typescript
// convex/http.ts
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { resend } from "./email";

const http = httpRouter();

http.route({
  path: "/resend-webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    return await resend.handleResendEventWebhook(ctx, req);
  }),
});

export default http;
```

Webhook URL: `https://[project].convex.site/resend-webhook`

### Event Handler

```typescript
import { Resend, vOnEmailEventArgs } from "@convex-dev/resend";
import { internal } from "./_generated/api";

export const resend = new Resend(components.resend, {
  onEmailEvent: internal.email.handleEmailEvent,
});

export const handleEmailEvent = internalMutation({
  args: vOnEmailEventArgs,
  handler: async (ctx, args) => {
    console.log(`Email ${args.id}: ${args.event}`);
    // Handle delivered, bounced, opened, etc.
  },
});
```

## React Email

```typescript
"use node";
import { action } from "./_generated/server";
import { render, pretty } from "@react-email/render";
import { Button, Html } from "@react-email/components";
import { resend } from "./email";

export const sendReactEmail = action({
  args: { to: v.string() },
  handler: async (ctx, args) => {
    const html = await pretty(
      await render(
        <Html>
          <Button href="https://myapp.com">Get Started</Button>
        </Html>
      )
    );

    await resend.sendEmail(ctx, {
      from: "App <noreply@myapp.com>",
      to: args.to,
      subject: "Welcome",
      html,
    });
  },
});
```

> React Email requires Node action (`"use node"`).

## Cleanup Old Emails

```typescript
// convex/crons.ts
import { cronJobs } from "convex/server";
import { components } from "./_generated/api";

const crons = cronJobs();

const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

crons.weekly(
  "cleanup emails",
  { dayOfWeek: "sunday", hourUTC: 0, minuteUTC: 0 },
  components.resend.lib.cleanupOldEmails,
  { olderThan: ONE_WEEK_MS }
);

export default crons;
```

## Configuration Options

| Option | Description |
|--------|-------------|
| `apiKey` | Override env RESEND_API_KEY |
| `webhookSecret` | Override env RESEND_WEBHOOK_SECRET |
| `testMode` | `true` (default): only test addresses; `false`: production |
| `onEmailEvent` | Callback for email events |

## Features

- **Queueing**: Send unlimited emails, delivered eventually
- **Batching**: Auto-batches via `/emails/batch` endpoint
- **Durable Execution**: Workpool-based guaranteed delivery
- **Idempotency**: Prevents duplicate sends
- **Rate Limiting**: Honors Resend API limits
- **Status Tracking**: Delivery, bounce, open tracking
