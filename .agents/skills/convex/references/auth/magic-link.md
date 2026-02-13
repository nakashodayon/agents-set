# Better Auth Magic Link Plugin

Passwordless authentication via email links.

## Setup

```ts
// Server (convex/auth.ts)
import { magicLink } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      magicLink({
        async sendMagicLink({ email, token, url }, ctx) {
          // Send email with magic link
          await sendEmail({
            to: email,
            subject: "Sign in to My App",
            html: `<a href="${url}">Click here to sign in</a>`,
          });
        },
        expiresIn: 300, // 5 minutes (default)
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { magicLinkClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), magicLinkClient()],
});
```

## Send Magic Link

```ts
await authClient.signIn.magicLink({
  email: "user@example.com",
  name: "John Doe", // optional: for new users
  callbackURL: "/dashboard", // redirect after verification
  newUserCallbackURL: "/welcome", // redirect for new users
  errorCallbackURL: "/error", // redirect on error
});
```

## Verify Magic Link

Called when user clicks the link (typically in a verification page):

```ts
// /verify-magic-link page
const token = new URLSearchParams(window.location.search).get("token");

await authClient.magicLink.verify({
  token,
  callbackURL: "/dashboard",
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `sendMagicLink` | Required | Function to send email |
| `expiresIn` | `300` | Link expiry in seconds (5 min) |
| `disableSignUp` | `false` | Prevent new user registration |
| `generateToken` | Crypto secure | Custom token generator |
| `storeToken` | `"plain"` | `"plain"`, `"hashed"`, or custom |

## Example: Magic Link Sign-In Page

```tsx
"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function MagicLinkPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await authClient.signIn.magicLink({
      email,
      callbackURL: "/dashboard",
    });
    setSent(true);
  };

  if (sent) {
    return <p>Check your email for the sign-in link!</p>;
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Enter your email"
        required
      />
      <button type="submit">Send Magic Link</button>
    </form>
  );
}
```

## Example: Verification Page

```tsx
// app/verify/page.tsx
"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function VerifyPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    if (token) {
      authClient.magicLink
        .verify({ token, callbackURL: "/dashboard" })
        .then(() => router.push("/dashboard"))
        .catch((err) => setError("Invalid or expired link"));
    }
  }, [searchParams, router]);

  if (error) return <p>{error}</p>;
  return <p>Verifying...</p>;
}
```

## Notes

- Users are auto-registered unless `disableSignUp: true`
- Without `callbackURL`, users redirect to root (`/`)
- Tokens should be cryptographically secure
