# Better Auth Passkey Plugin

Passwordless authentication using WebAuthn/FIDO2 passkeys.

## Installation

```bash
npm install @better-auth/passkey
```

## Setup

```ts
// Server (convex/auth.ts)
import { passkey } from "@better-auth/passkey";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      passkey({
        rpID: "example.com", // your domain
        rpName: "My App",
        origin: "https://example.com", // or http://localhost:3000 for dev
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { passkeyClient } from "@better-auth/passkey/client";

export const authClient = createAuthClient({
  plugins: [convexClient(), passkeyClient()],
});
```

## Register Passkey

User must be authenticated to add a passkey:

```ts
await authClient.passkey.addPasskey({
  name: "My MacBook", // optional: label for the passkey
  authenticatorAttachment: "platform", // optional: "platform" or "cross-platform"
});
```

## Sign In with Passkey

```ts
const { data, error } = await authClient.signIn.passkey({
  autoFill: true, // optional: enable browser autofill
});

// With redirect
await authClient.signIn.passkey({
  autoFill: true,
  fetchOptions: {
    onSuccess() {
      window.location.href = "/dashboard";
    },
  },
});
```

## List User Passkeys

```ts
const { data: passkeys } = await authClient.passkey.listUserPasskeys({});

// passkeys: [{ id, name, deviceType, createdAt, ... }]
```

## Update Passkey Name

```ts
await authClient.passkey.updatePasskey({
  id: "passkey-id",
  name: "Work Laptop",
});
```

## Delete Passkey

```ts
await authClient.passkey.deletePasskey({
  id: "passkey-id",
});
```

## Conditional UI (Browser Autofill)

Enable passkey suggestions in login forms:

```tsx
// 1. Add autocomplete attributes to inputs
<input
  type="text"
  name="username"
  autoComplete="username webauthn"
/>
<input
  type="password"
  name="password"
  autoComplete="current-password webauthn"
/>

// 2. Preload passkey on page mount
useEffect(() => {
  if (PublicKeyCredential.isConditionalMediationAvailable?.()) {
    authClient.signIn.passkey({ autoFill: true });
  }
}, []);
```

## Configuration Options

| Option | Description |
|--------|-------------|
| `rpID` | Relying party ID (your domain, e.g., `example.com`) |
| `rpName` | Human-readable app name |
| `origin` | Server URL (`http://localhost:PORT` valid for dev) |
| `authenticatorSelection.authenticatorAttachment` | `"platform"` or `"cross-platform"` |
| `authenticatorSelection.residentKey` | `"required"`, `"preferred"`, `"discouraged"` |
| `authenticatorSelection.userVerification` | `"required"`, `"preferred"`, `"discouraged"` |
| `advanced.webAuthnChallengeCookie` | Cookie name (default: `"better-auth-passkey"`) |

### Authenticator Types

- `"platform"`: Built-in authenticators (Touch ID, Face ID, Windows Hello)
- `"cross-platform"`: External authenticators (YubiKey, security keys)

## Example: Passkey Management UI

```tsx
"use client";
import { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";

export default function PasskeySettings() {
  const [passkeys, setPasskeys] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPasskeys();
  }, []);

  const loadPasskeys = async () => {
    const { data } = await authClient.passkey.listUserPasskeys({});
    setPasskeys(data || []);
    setLoading(false);
  };

  const addPasskey = async () => {
    await authClient.passkey.addPasskey({
      name: `Passkey ${new Date().toLocaleDateString()}`,
    });
    loadPasskeys();
  };

  const deletePasskey = async (id: string) => {
    await authClient.passkey.deletePasskey({ id });
    loadPasskeys();
  };

  if (loading) return <p>Loading...</p>;

  return (
    <div>
      <h2>Passkeys</h2>
      <button onClick={addPasskey}>Add Passkey</button>
      <ul>
        {passkeys.map((pk) => (
          <li key={pk.id}>
            {pk.name} ({pk.deviceType})
            <button onClick={() => deletePasskey(pk.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

## Example: Sign-In with Passkey Button

```tsx
"use client";
import { authClient } from "@/lib/auth-client";

export function PasskeySignInButton() {
  const handleSignIn = async () => {
    const { error } = await authClient.signIn.passkey({
      fetchOptions: {
        onSuccess() {
          window.location.href = "/dashboard";
        },
      },
    });
    if (error) {
      console.error("Passkey sign-in failed:", error);
    }
  };

  return (
    <button onClick={handleSignIn}>
      Sign in with Passkey
    </button>
  );
}
```

## Database Schema

Passkey table:
| Field | Type |
|-------|------|
| `id` | string (PK) |
| `name` | string (optional) |
| `publicKey` | string |
| `userId` | string (FK) |
| `credentialID` | string |
| `counter` | number |
| `deviceType` | string |
| `backedUp` | boolean |
| `transports` | string (optional) |
| `createdAt` | Date (optional) |
| `aaguid` | string (optional) |

## Testing

Use Chrome DevTools emulated authenticators for testing without physical devices.
