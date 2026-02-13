# Better Auth Last Login Method Plugin

Track the most recent authentication method used by users.

## Setup

```ts
// Server (convex/auth.ts)
import { lastLoginMethod } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      lastLoginMethod({
        storeInDatabase: false, // optional: persist to database
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { lastLoginMethodClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), lastLoginMethodClient()],
});
```

## Get Last Used Method

```ts
const method = authClient.getLastUsedLoginMethod();
// Returns: "email" | "google" | "github" | etc.
```

## Check Specific Method

```ts
const isGoogle = authClient.isLastUsedLoginMethod("google");
// Returns: boolean
```

## Clear Stored Method

```ts
authClient.clearLastUsedLoginMethod();
```

## Tracked Methods

- `email` - Email/password sign-in
- `google` - Google OAuth
- `github` - GitHub OAuth
- `discord` - Discord OAuth
- Other OAuth providers

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `cookieName` | `"better-auth.last_used_login_method"` | Cookie name |
| `maxAge` | `2592000` (30 days) | Cookie expiration in seconds |
| `storeInDatabase` | `false` | Persist to user table |
| `customResolveMethod` | - | Custom method resolution |

## Database Storage

Enable persistent storage:

```ts
lastLoginMethod({
  storeInDatabase: true,
});
```

Requires migration to add `lastLoginMethod` field to user table.

## Custom Method Resolution

For custom authentication flows:

```ts
lastLoginMethod({
  customResolveMethod: (ctx) => {
    // Custom logic for SAML, magic links, etc.
    if (ctx.path.includes("/saml/")) {
      return "saml";
    }
    return null; // Use default resolution
  },
});
```

## Example: Login Page with Method Indicator

```tsx
"use client";
import { authClient } from "@/lib/auth-client";

const providers = [
  { id: "google", name: "Google", icon: GoogleIcon },
  { id: "github", name: "GitHub", icon: GitHubIcon },
  { id: "email", name: "Email", icon: EmailIcon },
];

export default function LoginPage() {
  const lastMethod = authClient.getLastUsedLoginMethod();

  return (
    <div>
      <h1>Sign In</h1>
      {providers.map((provider) => (
        <button
          key={provider.id}
          onClick={() => handleSignIn(provider.id)}
          className={lastMethod === provider.id ? "last-used" : ""}
        >
          <provider.icon />
          {provider.name}
          {lastMethod === provider.id && <span>Last used</span>}
        </button>
      ))}
    </div>
  );
}
```

## Example: Auto-select Last Method

```tsx
"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SmartLoginPage() {
  const [preferredMethod, setPreferredMethod] = useState<string | null>(null);

  useEffect(() => {
    const lastMethod = authClient.getLastUsedLoginMethod();
    if (lastMethod) {
      setPreferredMethod(lastMethod);
    }
  }, []);

  if (preferredMethod === "google") {
    return (
      <div>
        <p>Welcome back! Continue with Google?</p>
        <button onClick={() => authClient.signIn.social({ provider: "google" })}>
          Continue with Google
        </button>
        <button onClick={() => setPreferredMethod(null)}>
          Use different method
        </button>
      </div>
    );
  }

  return <FullLoginForm />;
}
```
