# AI Cost Tracking (neutral-cost)

Track AI and tool costs, analyze customer profitability, and implement usage-based billing.

## Installation

```bash
npm install neutral-cost
```

## Setup

```typescript
// convex/convex.config.ts
import { defineApp } from "convex/server";
import neutralCost from "neutral-cost/convex.config";

const app = defineApp();
app.use(neutralCost);
export default app;
```

## Initialize Client

```typescript
// convex/costs.ts
import { NeutralCost } from "neutral-cost";
import { components } from "./_generated/api";

export const costs = new NeutralCost(components.neutralCost);
```

## Key Features

- **Actual Cost Tracking**: Know exactly what each AI call costs
- **Customer Profitability**: Analyze which customers are profitable
- **Markup Multipliers**: Apply provider, model, or tool-level markups
- **Prepaid Credits**: Charge customers using credit-based billing

## Track AI Costs

```typescript
// convex/ai.ts
import { action } from "./_generated/server";
import { v } from "convex/values";
import { costs } from "./costs";

export const generateResponse = action({
  args: {
    threadId: v.string(),
    prompt: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    // Call AI provider
    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [{ role: "user", content: args.prompt }],
    });

    const messageId = crypto.randomUUID();
    const usage = response.usage;

    // Track the cost
    await costs.addAICost(ctx, {
      messageId,
      userId: identity.subject,
      threadId: args.threadId,
      usage: {
        promptTokens: usage?.prompt_tokens ?? 0,
        completionTokens: usage?.completion_tokens ?? 0,
        totalTokens: usage?.total_tokens ?? 0,
      },
      modelId: "gpt-4",
      providerId: "openai",
    });

    return response.choices[0].message.content;
  },
});
```

## Track Tool Costs

```typescript
export const webSearch = action({
  args: {
    threadId: v.string(),
    query: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    // Perform web search
    const results = await searchApi.search(args.query);

    const messageId = crypto.randomUUID();

    // Track tool cost
    await costs.addToolCost(ctx, {
      messageId,
      userId: identity.subject,
      threadId: args.threadId,
      providerId: "tavily",
      toolId: "web-search",
      usage: {
        calls: 1,
      },
    });

    return results;
  },
});
```

## Query Costs

### By Thread

```typescript
// convex/costs.ts
import { query } from "./_generated/server";
import { costs } from "./costs";

export const getThreadCosts = query({
  args: { threadId: v.string() },
  handler: async (ctx, args) => {
    return await costs.getAICostsByThread(ctx, {
      threadId: args.threadId,
    });
  },
});

export const getThreadTotalCost = query({
  args: { threadId: v.string() },
  handler: async (ctx, args) => {
    return await costs.getTotalAICostsByThread(ctx, {
      threadId: args.threadId,
    });
  },
});
```

### By User

```typescript
export const getUserCosts = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await costs.getAICostsByUser(ctx, {
      userId: identity.subject,
    });
  },
});

export const getUserTotalCost = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    return await costs.getTotalAICostsByUser(ctx, {
      userId: identity.subject,
    });
  },
});
```

### Tool Costs

```typescript
export const getToolCostsByThread = query({
  args: { threadId: v.string() },
  handler: async (ctx, args) => {
    return await costs.getToolCostsByThread(ctx, {
      threadId: args.threadId,
    });
  },
});

export const getUserToolCosts = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    return await costs.getToolCostsByUser(ctx, {
      userId: identity.subject,
    });
  },
});
```

## Markup Multipliers

Configure markups at different levels:

```typescript
// Provider-level: 50% markup on all OpenAI models
// Model-specific: 100% markup on GPT-4 specifically
// Tool-specific: 25% markup on web search tool
```

### Get Markup

```typescript
export const getMarkup = query({
  args: {
    providerId: v.string(),
    modelId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await costs.getMarkupMultiplier(ctx, {
      providerId: args.providerId,
      modelId: args.modelId,
    });
  },
});
```

## Pricing Data

### Search Pricing

```typescript
export const searchPricing = query({
  args: { modelName: v.string() },
  handler: async (ctx, args) => {
    return await costs.searchPricingByModelName(ctx, {
      modelName: args.modelName,
    });
  },
});
```

### Get All Pricing

```typescript
export const getAllPricing = query({
  args: {},
  handler: async (ctx) => {
    return await costs.getAllPricing(ctx);
  },
});

export const getProviderPricing = query({
  args: { providerId: v.string() },
  handler: async (ctx, args) => {
    return await costs.getPricingByProvider(ctx, {
      providerId: args.providerId,
    });
  },
});
```

### Update Pricing

```typescript
export const updatePricing = mutation({
  args: {
    providerId: v.string(),
    modelId: v.string(),
    inputPrice: v.number(),
    outputPrice: v.number(),
  },
  handler: async (ctx, args) => {
    return await costs.updatePricingData(ctx, args);
  },
});
```

## Tool Pricing

```typescript
export const getAllToolPricing = query({
  args: {},
  handler: async (ctx) => {
    return await costs.getAllToolPricing(ctx);
  },
});

export const getToolPricing = query({
  args: { providerId: v.string() },
  handler: async (ctx, args) => {
    return await costs.getToolPricingByProvider(ctx, {
      providerId: args.providerId,
    });
  },
});
```

## Get Cost by Message

```typescript
export const getMessageCost = query({
  args: { messageId: v.string() },
  handler: async (ctx, args) => {
    return await costs.getAICostByMessageId(ctx, {
      messageId: args.messageId,
    });
  },
});
```

## React Usage Example

```tsx
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

function UsageDashboard() {
  const totalCost = useQuery(api.costs.getUserTotalCost);
  const recentCosts = useQuery(api.costs.getUserCosts);

  return (
    <div>
      <h2>Usage Summary</h2>
      <p>Total Spent: ${totalCost?.toFixed(4) ?? "Loading..."}</p>

      <h3>Recent Activity</h3>
      <ul>
        {recentCosts?.map((cost) => (
          <li key={cost.messageId}>
            {cost.modelId}: {cost.usage.totalTokens} tokens - $
            {cost.cost.toFixed(6)}
          </li>
        ))}
      </ul>
    </div>
  );
}
```

## Use Case: Usage-Based Rate Limiting

Combine with rate-limiter for sophisticated billing:

```typescript
// Example: $10 of premium model usage, then unlimited lower-cost models
export const generateWithBudget = action({
  args: { prompt: v.string(), threadId: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const totalSpent = await costs.getTotalAICostsByUser(ctx, {
      userId: identity.subject,
    });

    const PREMIUM_BUDGET = 10.0; // $10
    const model = totalSpent < PREMIUM_BUDGET ? "gpt-4" : "gpt-3.5-turbo";

    // Continue with selected model...
  },
});
```

## API Methods Summary

| Method | Purpose |
|--------|---------|
| `addAICost` | Track AI model usage |
| `addToolCost` | Track external tool usage |
| `getAICostsByThread` | Get AI costs for a thread |
| `getAICostsByUser` | Get AI costs for a user |
| `getTotalAICostsByThread` | Get total AI cost for a thread |
| `getTotalAICostsByUser` | Get total AI cost for a user |
| `getToolCostsByThread` | Get tool costs for a thread |
| `getToolCostsByUser` | Get tool costs for a user |
| `getTotalToolCostsByThread` | Get total tool cost for a thread |
| `getTotalToolCostsByUser` | Get total tool cost for a user |
| `getAICostByMessageId` | Get cost for specific message |
| `getAllPricing` | Get all model pricing |
| `getPricingByProvider` | Get pricing for a provider |
| `searchPricingByModelName` | Search pricing by model name |
| `updatePricingData` | Update pricing information |
| `getAllToolPricing` | Get all tool pricing |
| `getToolPricingByProvider` | Get tool pricing for a provider |
| `getMarkupMultiplier` | Get markup for provider/model |
| `getMarkupMultiplierById` | Get markup by ID |
