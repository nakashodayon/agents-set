# Authentication Reference (@convex-dev/better-auth)

## Installation

```bash
npm install convex@latest @convex-dev/better-auth
npm install better-auth@1.4.9 --save-exact
```

**Requires Convex 1.25.0 or later.**

## Server Setup

### 1. Convex Config (`convex/convex.config.ts`)

```typescript
import betterAuth from "@convex-dev/better-auth/convex.config";
import { defineApp } from "convex/server";

const app = defineApp();
app.use(betterAuth);

export default app;
```

### 2. Auth Config (`convex/auth.config.ts`)

```typescript
import type { AuthConfig } from "convex/server";
import { getAuthConfigProvider } from "@convex-dev/better-auth/auth-config";

export default {
  providers: [getAuthConfigProvider()],
} satisfies AuthConfig;
```

### 3. Environment Variables

```bash
# Generate and set secret
npx convex env set BETTER_AUTH_SECRET=$(openssl rand -base64 32)

# Set site URL
npx convex env set SITE_URL=http://localhost:3000
```

### 4. Auth Client (`convex/auth.ts`)

```typescript
import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth/minimal";
import type { DataModel } from "./_generated/dataModel";
import { components } from "./_generated/api";
import { query } from "./_generated/server";
import authConfig from "./auth.config";

const siteUrl = process.env.SITE_URL!;

export const authComponent = createClient<DataModel>(components.betterAuth);

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    database: authComponent.adapter(ctx),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    plugins: [
      convex({ authConfig, jwksRotateOnTokenGenerationError: true }),
    ],
  });
}

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    return await authComponent.safeGetAuthUser(ctx);
  },
});
```

### 5. HTTP Routes (`convex/http.ts`)

```typescript
import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth);

export default http;
```

## Component Client API

The `authComponent` provides these methods:

### adapter()
Returns database adapter for Better Auth.

```typescript
database: authComponent.adapter(ctx)
```

### safeGetAuthUser()
Get current authenticated user (returns null if not authenticated).

```typescript
const user = await authComponent.safeGetAuthUser(ctx);
```

### getAuth()
Get auth instance with headers for server-side API calls.

```typescript
export const changePassword = mutation({
  args: { newPassword: v.string(), currentPassword: v.string() },
  handler: async (ctx, args) => {
    const { auth, headers } = await authComponent.getAuth(createAuth, ctx);
    await auth.api.changePassword({
      body: { newPassword: args.newPassword, currentPassword: args.currentPassword },
      headers,
    });
  },
});
```

### getAnyUserById()
Get any user by their ID.

```typescript
const user = await authComponent.getAnyUserById(ctx, userId);
```

## Convex Plugin Options

```typescript
convex({
  authConfig,  // Required
  jwt: {
    expirationSeconds: 60 * 30,  // 30 minutes (default: 15 min)
    definePayload: ({ user, session }) => ({
      name: user.name,
      email: user.email,
      role: user.role,
      sessionId: session.id,
    }),
  },
  jwks: process.env.JWKS,  // Static JWKS for performance
})
```

## Auth Triggers

Execute transactional callbacks when auth data changes.

```typescript
import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { internal } from "./_generated/api";

const authFunctions = internal.auth;

export const authComponent = createClient<DataModel>(components.betterAuth, {
  authFunctions,
  triggers: {
    user: {
      onCreate: async (ctx, user) => {
        // Create initial data for new user
        await ctx.db.insert("profiles", {
          userId: user._id,
          createdAt: Date.now(),
        });
      },
      onUpdate: async (ctx, newUser, oldUser) => {
        // Detect changes
        if (newUser.email !== oldUser.email) {
          // Handle email change
        }
      },
      onDelete: async (ctx, user) => {
        // Cleanup user data
        const profile = await ctx.db
          .query("profiles")
          .withIndex("by_user", (q) => q.eq("userId", user._id))
          .unique();
        if (profile) await ctx.db.delete(profile._id);
      },
    },
    session: {
      onCreate: async (ctx, session) => {
        // Track session creation
      },
    },
  },
});

// Export trigger functions
export const { onCreate, onUpdate, onDelete } = authComponent.triggersApi();
```

**Note:** Throwing in a trigger only fails the current operation; previous operations in the transaction still commit.

## Google OAuth Setup

### 1. Google Cloud Console Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
2. Create a new project or select existing one
3. Navigate to **APIs & Services** → **Credentials**
4. Click **Create Credentials** → **OAuth client ID**
5. Select **Web application**
6. Add **Authorized redirect URIs**:
   - Development: `https://[your-deployment].convex.site/api/auth/callback/google`
   - Production: `https://[your-deployment].convex.site/api/auth/callback/google`

**Important:** Use your Convex site URL (ending in `.convex.site`), NOT your app domain.

Example: `https://adjective-animal-123.convex.site/api/auth/callback/google`

7. Copy **Client ID** and **Client Secret**

### 2. Set Environment Variables

```bash
npx convex env set GOOGLE_CLIENT_ID=your-client-id
npx convex env set GOOGLE_CLIENT_SECRET=your-client-secret
```

### 3. Server Configuration (`convex/auth.ts`)

```typescript
export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    database: authComponent.adapter(ctx),
    emailAndPassword: { enabled: true },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      },
    },
    plugins: [convex({ authConfig })],
  });
}
```

### 4. Client-Side Sign In

```typescript
import { authClient } from "@/lib/auth-client";

// Basic Google sign in
await authClient.signIn.social({
  provider: "google",
});

// With callback URLs
await authClient.signIn.social({
  provider: "google",
  callbackURL: "/dashboard",           // Redirect after success
  errorCallbackURL: "/error",          // Redirect on error
  newUserCallbackURL: "/welcome",      // Redirect for new users
});

// Without auto-redirect (get URL to redirect manually)
const { url } = await authClient.signIn.social({
  provider: "google",
  disableRedirect: true,
});
window.location.href = url;
```

### 5. Google Sign In Button Component

```typescript
"use client";
import { authClient } from "@/lib/auth-client";

export function GoogleSignInButton() {
  const handleGoogleSignIn = async () => {
    await authClient.signIn.social({
      provider: "google",
      callbackURL: "/dashboard",
    });
  };

  return (
    <button
      onClick={handleGoogleSignIn}
      className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      Continue with Google
    </button>
  );
}
```

## GitHub OAuth Setup

### 1. GitHub OAuth App Setup

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click **New OAuth App**
3. Fill in:
   - **Application name**: Your app name
   - **Homepage URL**: `http://localhost:3000` (or your domain)
   - **Authorization callback URL**: `https://[your-deployment].convex.site/api/auth/callback/github`
4. Click **Register application**
5. Copy **Client ID** and generate **Client Secret**

### 2. Set Environment Variables

```bash
npx convex env set GITHUB_CLIENT_ID=your-client-id
npx convex env set GITHUB_CLIENT_SECRET=your-client-secret
```

### 3. Server Configuration

```typescript
socialProviders: {
  github: {
    clientId: process.env.GITHUB_CLIENT_ID!,
    clientSecret: process.env.GITHUB_CLIENT_SECRET!,
  },
}
```

### 4. Client-Side Sign In

```typescript
await authClient.signIn.social({
  provider: "github",
  callbackURL: "/dashboard",
});
```

## Multiple Social Providers

```typescript
// Server configuration
export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    database: authComponent.adapter(ctx),
    emailAndPassword: { enabled: true },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      },
      github: {
        clientId: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      },
      discord: {
        clientId: process.env.DISCORD_CLIENT_ID!,
        clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      },
      apple: {
        clientId: process.env.APPLE_CLIENT_ID!,
        clientSecret: process.env.APPLE_CLIENT_SECRET!,
      },
    },
    plugins: [convex({ authConfig })],
  });
}
```

## Complete Sign In Page Example

```typescript
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    await authClient.signIn.email(
      { email, password },
      {
        onSuccess: () => router.push("/dashboard"),
        onError: (ctx) => {
          setError(ctx.error.message);
          setLoading(false);
        },
      }
    );
  };

  const handleSocialSignIn = async (provider: "google" | "github") => {
    await authClient.signIn.social({
      provider,
      callbackURL: "/dashboard",
      errorCallbackURL: "/signin?error=auth_failed",
    });
  };

  return (
    <div className="max-w-md mx-auto mt-8 p-6">
      <h1 className="text-2xl font-bold mb-6">Sign In</h1>

      {error && (
        <div className="bg-red-100 text-red-700 p-3 rounded mb-4">{error}</div>
      )}

      {/* Social Sign In Buttons */}
      <div className="space-y-3 mb-6">
        <button
          onClick={() => handleSocialSignIn("google")}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
        >
          <GoogleIcon />
          Continue with Google
        </button>
        <button
          onClick={() => handleSocialSignIn("github")}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
        >
          <GitHubIcon />
          Continue with GitHub
        </button>
      </div>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-sm">
          <span className="px-2 bg-white text-gray-500">Or continue with email</span>
        </div>
      </div>

      {/* Email Sign In Form */}
      <form onSubmit={handleEmailSignIn} className="space-y-4">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="w-full px-4 py-2 border rounded-lg"
          required
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full px-4 py-2 border rounded-lg"
          required
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-500 text-white py-2 rounded-lg hover:bg-blue-600 disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
```

## Redirect URI Reference

| Provider | Redirect URI Format |
|----------|---------------------|
| Google | `https://[deployment].convex.site/api/auth/callback/google` |
| GitHub | `https://[deployment].convex.site/api/auth/callback/github` |
| Discord | `https://[deployment].convex.site/api/auth/callback/discord` |
| Apple | `https://[deployment].convex.site/api/auth/callback/apple` |

**Find your deployment name:** Run `npx convex dashboard` or check your Convex dashboard URL.

## Protected Functions

```typescript
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { authComponent } from "./auth";

export const getMyPosts = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) throw new Error("Not authenticated");

    return ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", user._id))
      .collect();
  },
});

export const createPost = mutation({
  args: { title: v.string(), content: v.string() },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) throw new Error("Not authenticated");

    return ctx.db.insert("posts", {
      ...args,
      authorId: user._id,
      createdAt: Date.now(),
    });
  },
});
```

### Reusable Auth Helper

```typescript
// convex/lib/auth.ts
import { authComponent } from "../auth";
import type { QueryCtx, MutationCtx } from "../_generated/server";

export async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user) throw new Error("Authentication required");
  return user;
}

export async function requireAdmin(ctx: QueryCtx | MutationCtx) {
  const user = await requireAuth(ctx);
  if (user.role !== "admin") throw new Error("Admin access required");
  return user;
}
```

## Client Setup (Next.js)

### Auth Client (`lib/auth-client.ts`)

```typescript
import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [convexClient()],
});
```

### Server Utilities (`lib/auth-server.ts`)

```typescript
import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";

export const {
  handler,
  getToken,
  isAuthenticated,
  preloadAuthQuery,
  fetchAuthQuery,
  fetchAuthMutation,
  fetchAuthAction,
} = convexBetterAuthNextJs({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  convexSiteUrl: process.env.NEXT_PUBLIC_CONVEX_SITE_URL!,
});
```

### API Route (`app/api/auth/[...all]/route.ts`)

```typescript
import { handler } from "@/lib/auth-server";
export const { GET, POST } = handler;
```

### Provider (`components/providers.tsx`)

```typescript
"use client";
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { ConvexReactClient } from "convex/react";
import { authClient } from "@/lib/auth-client";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export function Providers({
  children,
  initialToken,
}: {
  children: React.ReactNode;
  initialToken?: string | null;
}) {
  return (
    <ConvexBetterAuthProvider
      client={convex}
      authClient={authClient}
      initialToken={initialToken}
    >
      {children}
    </ConvexBetterAuthProvider>
  );
}
```

### Root Layout (`app/layout.tsx`)

```typescript
import { getToken } from "@/lib/auth-server";
import { Providers } from "@/components/providers";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const token = await getToken();
  return (
    <html lang="en">
      <body>
        <Providers initialToken={token}>{children}</Providers>
      </body>
    </html>
  );
}
```

## Client Setup (React Vite)

### Auth Client (`src/lib/auth-client.ts`)

```typescript
import { convexClient, crossDomainClient } from "@convex-dev/better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [convexClient(), crossDomainClient()],
});
```

### Provider (`src/main.tsx`)

```typescript
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { ConvexReactClient } from "convex/react";
import { authClient } from "./lib/auth-client";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <ConvexBetterAuthProvider client={convex} authClient={authClient}>
    <App />
  </ConvexBetterAuthProvider>
);
```

### HTTP Routes with CORS (`convex/http.ts`)

```typescript
import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./auth";

const http = httpRouter();

authComponent.registerRoutes(http, createAuth, {
  cors: {
    allowedOrigins: ["http://localhost:5173"],
    allowedHeaders: ["Content-Type", "Authorization"],
  },
});

export default http;
```

## Client Auth Flows

### Sign In / Sign Up

```typescript
// Sign in
await authClient.signIn.email(
  { email, password },
  { onSuccess: () => router.push("/dashboard"), onError: console.error }
);

// Sign up
await authClient.signUp.email(
  { name, email, password },
  { onSuccess: () => router.push("/dashboard"), onError: console.error }
);

// Social sign in
authClient.signIn.social({ provider: "google", callbackURL: "/dashboard" });

// Sign out
await authClient.signOut();
```

### Using Session

```typescript
"use client";
import { authClient } from "@/lib/auth-client";

export function UserProfile() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) return <div>Loading...</div>;
  if (!session) return <div>Not signed in</div>;

  return <div>Welcome, {session.user.name}!</div>;
}
```

## Environment Variables

```env
# Server
BETTER_AUTH_SECRET=generated-secret
SITE_URL=http://localhost:3000

# Client
NEXT_PUBLIC_CONVEX_URL=https://xxx.convex.cloud
NEXT_PUBLIC_CONVEX_SITE_URL=https://xxx.convex.site

# Social providers (optional)
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
```
