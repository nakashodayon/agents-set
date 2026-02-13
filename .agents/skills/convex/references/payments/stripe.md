# Stripe Integration (@convex-dev/stripe)

Payment processing and subscription management for Convex.

## Installation

```bash
npm install @convex-dev/stripe
```

## Setup

### 1. Configure Component

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import stripe from "@convex-dev/stripe/convex.config.js";

const app = defineApp();
app.use(stripe);
export default app;
```

### 2. Environment Variables

Set in Convex Dashboard (Settings > Environment Variables):

| Variable | Description |
|----------|-------------|
| `STRIPE_SECRET_KEY` | `sk_test_...` or `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` from Stripe webhook config |

### 3. Register HTTP Routes

```typescript
// convex/http.ts
import { httpRouter } from "convex/server";
import { registerRoutes } from "@convex-dev/stripe";
import { components } from "./_generated/api";

const http = httpRouter();

registerRoutes(http, components.stripe, {
  webhookPath: "/stripe/webhook",
});

export default http;
```

### 4. Configure Stripe Webhook

In Stripe Dashboard > Developers > Webhooks:

- **Endpoint URL**: `https://<your-deployment>.convex.site/stripe/webhook`
- **Events to listen**:
  - `customer.created`, `customer.updated`
  - `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
  - `invoice.created`, `invoice.finalized`, `invoice.paid`, `invoice.payment_failed`
  - `payment_intent.succeeded`, `payment_intent.payment_failed`
  - `checkout.session.completed`

## Initialize Client

```typescript
// convex/stripe.ts
import { StripeSubscriptions } from "@convex-dev/stripe";
import { components } from "./_generated/api";

export const stripeSubscriptions = new StripeSubscriptions(components.stripe);
```

## Database Tables (Auto-created)

| Table | Fields |
|-------|--------|
| `customers` | stripeCustomerId, email, name, metadata, userId/orgId |
| `subscriptions` | status, priceId, periodEnd, cancelAtPeriodEnd, userId/orgId |
| `payments` | amount, currency, status, userId/orgId |
| `invoices` | amountDue, amountPaid, status, userId/orgId |

## Checkout Session

```typescript
// convex/stripe.ts
import { action } from "./_generated/server";
import { v } from "convex/values";
import { stripeSubscriptions } from "./stripe";

export const createCheckoutSession = action({
  args: {
    priceId: v.string(),
    successUrl: v.string(),
    cancelUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const { url } = await stripeSubscriptions.createCheckoutSession(ctx, {
      priceId: args.priceId,
      userId: identity.subject,
      successUrl: args.successUrl,
      cancelUrl: args.cancelUrl,
    });

    return url;
  },
});
```

### With Organization

```typescript
export const createOrgCheckoutSession = action({
  args: {
    priceId: v.string(),
    orgId: v.string(),
    successUrl: v.string(),
    cancelUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const { url } = await stripeSubscriptions.createCheckoutSession(ctx, {
      priceId: args.priceId,
      orgId: args.orgId,
      successUrl: args.successUrl,
      cancelUrl: args.cancelUrl,
    });

    return url;
  },
});
```

## Customer Management

```typescript
// Get or create customer
export const ensureCustomer = action({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const customer = await stripeSubscriptions.getOrCreateCustomer(ctx, {
      userId: identity.subject,
      email: identity.email,
      name: identity.name,
    });

    return customer;
  },
});
```

## Customer Portal

```typescript
export const createPortalSession = action({
  args: { returnUrl: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const { url } = await stripeSubscriptions.createCustomerPortalSession(ctx, {
      userId: identity.subject,
      returnUrl: args.returnUrl,
    });

    return url;
  },
});
```

## Subscription Management

### Cancel Subscription

```typescript
export const cancelSubscription = action({
  args: { subscriptionId: v.string() },
  handler: async (ctx, args) => {
    await stripeSubscriptions.cancelSubscription(ctx, {
      subscriptionId: args.subscriptionId,
    });
  },
});
```

### Reactivate Subscription

```typescript
export const reactivateSubscription = action({
  args: { subscriptionId: v.string() },
  handler: async (ctx, args) => {
    await stripeSubscriptions.reactivateSubscription(ctx, {
      subscriptionId: args.subscriptionId,
    });
  },
});
```

### Update Seat Count

```typescript
export const updateSeats = action({
  args: {
    subscriptionId: v.string(),
    quantity: v.number(),
  },
  handler: async (ctx, args) => {
    await stripeSubscriptions.updateSubscriptionQuantity(ctx, {
      subscriptionId: args.subscriptionId,
      quantity: args.quantity,
    });
  },
});
```

## Query Subscription Data

```typescript
// convex/subscriptions.ts
import { query } from "./_generated/server";
import { stripeSubscriptions } from "./stripe";

export const getMySubscriptions = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await stripeSubscriptions.listSubscriptionsByUserId(ctx, {
      userId: identity.subject,
    });
  },
});

export const getOrgSubscription = query({
  args: { orgId: v.string() },
  handler: async (ctx, args) => {
    return await stripeSubscriptions.getSubscriptionByOrgId(ctx, {
      orgId: args.orgId,
    });
  },
});
```

## Query Payments & Invoices

```typescript
export const getMyPayments = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await stripeSubscriptions.listPaymentsByUserId(ctx, {
      userId: identity.subject,
    });
  },
});

export const getMyInvoices = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await stripeSubscriptions.listInvoicesByUserId(ctx, {
      userId: identity.subject,
    });
  },
});
```

## React Hooks Usage

```tsx
import { useAction, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

function PricingPage() {
  const createCheckout = useAction(api.stripe.createCheckoutSession);
  const subscriptions = useQuery(api.subscriptions.getMySubscriptions);

  const handleSubscribe = async (priceId: string) => {
    const url = await createCheckout({
      priceId,
      successUrl: `${window.location.origin}/dashboard?success=true`,
      cancelUrl: `${window.location.origin}/pricing`,
    });
    if (url) window.location.href = url;
  };

  const hasActiveSubscription = subscriptions?.some(
    (s) => s.status === "active"
  );

  return (
    <div>
      {hasActiveSubscription ? (
        <p>You have an active subscription</p>
      ) : (
        <button onClick={() => handleSubscribe("price_xxx")}>
          Subscribe to Pro
        </button>
      )}
    </div>
  );
}
```

## Billing Portal Button

```tsx
function BillingButton() {
  const createPortal = useAction(api.stripe.createPortalSession);

  const handleManageBilling = async () => {
    const url = await createPortal({
      returnUrl: window.location.href,
    });
    if (url) window.location.href = url;
  };

  return <button onClick={handleManageBilling}>Manage Billing</button>;
}
```

## Custom Webhook Handler

```typescript
// convex/http.ts
import { httpRouter } from "convex/server";
import { registerRoutes } from "@convex-dev/stripe";
import { components } from "./_generated/api";
import { internal } from "./_generated/api";

const http = httpRouter();

registerRoutes(http, components.stripe, {
  webhookPath: "/stripe/webhook",
  onCustomerCreated: async (ctx, event) => {
    // Custom logic when customer created
    await ctx.runMutation(internal.users.linkStripeCustomer, {
      email: event.data.object.email,
      stripeCustomerId: event.data.object.id,
    });
  },
  onSubscriptionUpdated: async (ctx, event) => {
    // Custom logic when subscription changes
    const subscription = event.data.object;
    if (subscription.status === "active") {
      await ctx.runMutation(internal.users.grantAccess, {
        stripeCustomerId: subscription.customer,
      });
    }
  },
});

export default http;
```

## Local Development

Use Stripe CLI to forward webhooks:

```bash
stripe listen --forward-to localhost:3000/stripe/webhook
```

Copy the webhook signing secret (`whsec_...`) and set it as `STRIPE_WEBHOOK_SECRET`.

## Subscription Status Values

| Status | Description |
|--------|-------------|
| `active` | Currently active and paid |
| `trialing` | In trial period |
| `past_due` | Payment failed, retrying |
| `canceled` | Canceled but may still be active until period end |
| `unpaid` | Payment failed, no longer retrying |
| `incomplete` | Initial payment failed |
| `incomplete_expired` | Initial payment window expired |

## Check Subscription Access

```typescript
// convex/access.ts
import { query } from "./_generated/server";
import { stripeSubscriptions } from "./stripe";

export const hasProAccess = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return false;

    const subscriptions = await stripeSubscriptions.listSubscriptionsByUserId(
      ctx,
      { userId: identity.subject }
    );

    return subscriptions.some(
      (s) => s.status === "active" || s.status === "trialing"
    );
  },
});
```
