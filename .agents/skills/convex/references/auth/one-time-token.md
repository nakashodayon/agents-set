# Better Auth One-Time Token Plugin

Generate and verify single-use tokens for secure session transfer.

## Setup

```ts
// Server (convex/auth.ts)
import { oneTimeToken } from "better-auth/plugins/one-time-token";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      oneTimeToken({
        expiresIn: 3, // minutes (default)
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { oneTimeTokenClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), oneTimeTokenClient()],
});
```

## Generate Token

```ts
const { data } = await authClient.oneTimeToken.generate({});
const token = data.token;
// Token is valid for 3 minutes by default
```

## Verify Token

```ts
const { data } = await authClient.oneTimeToken.verify({
  token: "the-token",
});
// Returns session data if valid
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `expiresIn` | `3` | Token validity in minutes |
| `disableClientRequest` | `false` | Restrict to server-side only |
| `generateToken` | - | Custom token generator |
| `storeToken` | `"plain"` | `"plain"`, `"hashed"`, or custom |

### Custom Token Storage

```ts
oneTimeToken({
  storeToken: "hashed", // Hash tokens in database
});

// Or custom hasher
oneTimeToken({
  storeToken: {
    hash: async (token) => customHash(token),
  },
});
```

### Server-Only Generation

```ts
oneTimeToken({
  disableClientRequest: true, // Only allow server-side generation
});
```

## Use Cases

### Cross-Domain Session Transfer

Transfer authenticated session between domains:

```ts
// On source domain
const { data } = await authClient.oneTimeToken.generate({});
const transferUrl = `https://other-domain.com/auth/transfer?token=${data.token}`;
window.location.href = transferUrl;

// On target domain (/auth/transfer page)
const token = new URLSearchParams(window.location.search).get("token");
const { data: session } = await authClient.oneTimeToken.verify({ token });
if (session) {
  // User is now authenticated
  window.location.href = "/dashboard";
}
```

### Mobile App Deep Link Auth

```ts
// Web app generates token
const { data } = await authClient.oneTimeToken.generate({});
const deepLink = `myapp://auth?token=${data.token}`;

// Mobile app verifies
const session = await authClient.oneTimeToken.verify({ token });
```

### Secure Email Links

```ts
// Server-side: generate token for email
const { data } = await auth.api.generateOneTimeToken({
  headers: await headers(),
});
const link = `https://app.com/action?token=${data.token}`;
await sendEmail({ to: user.email, link });

// When user clicks link
const { data: session } = await authClient.oneTimeToken.verify({
  token: searchParams.get("token"),
});
```

## Example: Session Transfer Component

```tsx
"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function TransferSession() {
  const [loading, setLoading] = useState(false);

  const handleTransfer = async (targetDomain: string) => {
    setLoading(true);
    const { data } = await authClient.oneTimeToken.generate({});
    window.location.href = `${targetDomain}/auth/receive?token=${data.token}`;
  };

  return (
    <button
      onClick={() => handleTransfer("https://other-app.com")}
      disabled={loading}
    >
      {loading ? "Transferring..." : "Continue to Other App"}
    </button>
  );
}
```

## Example: Receive Session Page

```tsx
// app/auth/receive/page.tsx
"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function ReceiveSessionPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      setError("No token provided");
      return;
    }

    authClient.oneTimeToken
      .verify({ token })
      .then(({ data, error }) => {
        if (error) {
          setError("Invalid or expired token");
        } else {
          router.push("/dashboard");
        }
      });
  }, [searchParams, router]);

  if (error) {
    return <p className="error">{error}</p>;
  }

  return <p>Authenticating...</p>;
}
```

## Security Notes

- Tokens are single-use (invalidated after verification)
- Short expiration time (default 3 minutes)
- Consider using `storeToken: "hashed"` for additional security
- Use HTTPS in production
