# Better Auth Device Authorization Plugin

OAuth 2.0 Device Authorization Grant (RFC 8628) for devices with limited input capabilities (Smart TVs, CLI apps, IoT devices).

## Setup

```ts
// Server (convex/auth.ts)
import { deviceAuthorization } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      deviceAuthorization({
        verificationUri: "/device",
        expiresIn: 30 * 60, // 30 minutes
        interval: 5, // polling interval in seconds
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { deviceAuthorizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), deviceAuthorizationClient()],
});
```

## Device Flow

1. Device requests codes from server
2. User visits verification URL and enters code
3. Device polls server until user completes authorization
4. Device receives access token

## Request Device Code

```ts
const { data } = await authClient.device.code({
  client_id: "your-client-id",
  scope: "openid profile email", // optional
});

// Response:
// - user_code: "ABCD-1234" (user enters this)
// - verification_uri: "/device"
// - verification_uri_complete: "/device?code=ABCD-1234"
// - device_code: "..." (device uses for polling)
// - interval: 5 (polling interval in seconds)
```

## Poll for Token

```ts
const { data, error } = await authClient.device.token({
  grant_type: "urn:ietf:params:oauth:grant-type:device_code",
  device_code: deviceCode,
  client_id: clientId,
});

if (error) {
  switch (error.code) {
    case "authorization_pending":
      // Continue polling
      break;
    case "slow_down":
      // Increase polling interval
      break;
    case "expired_token":
      // Code expired, restart flow
      break;
    case "access_denied":
      // User rejected
      break;
  }
} else {
  // Success: data.access_token
}
```

## User Approval (on verification page)

```ts
// Approve device
await authClient.device.approve({
  userCode: "ABCD-1234",
});

// Deny device
await authClient.device.deny({
  userCode: "ABCD-1234",
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `verificationUri` | `"/device"` | Verification page path |
| `expiresIn` | `30m` | Code expiration time |
| `interval` | `5s` | Minimum polling interval |
| `userCodeLength` | `8` | User code length |
| `deviceCodeLength` | `40` | Device code length |
| `generateUserCode` | - | Custom user code generator |
| `generateDeviceCode` | - | Custom device code generator |
| `validateClient` | - | Client ID validation function |
| `onDeviceAuthRequest` | - | Hook on authorization request |

## Example: CLI Application

```ts
async function deviceAuthFlow() {
  // 1. Get codes
  const { data } = await authClient.device.code({
    client_id: "cli-app",
  });

  console.log(`Visit: ${data.verification_uri}`);
  console.log(`Enter code: ${data.user_code}`);

  // 2. Poll for token
  const pollInterval = data.interval * 1000;
  
  while (true) {
    await new Promise((r) => setTimeout(r, pollInterval));
    
    const { data: token, error } = await authClient.device.token({
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code: data.device_code,
      client_id: "cli-app",
    });

    if (token) {
      console.log("Authenticated!");
      return token.access_token;
    }

    if (error?.code === "expired_token") {
      throw new Error("Code expired");
    }
    if (error?.code === "access_denied") {
      throw new Error("User denied");
    }
    // Continue polling for authorization_pending
  }
}
```

## Example: Verification Page

```tsx
"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function DeviceVerificationPage() {
  const searchParams = useSearchParams();
  const [code, setCode] = useState(searchParams.get("code") || "");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  const handleApprove = async () => {
    try {
      await authClient.device.approve({ userCode: code });
      setStatus("success");
    } catch {
      setStatus("error");
    }
  };

  const handleDeny = async () => {
    await authClient.device.deny({ userCode: code });
    setStatus("error");
  };

  if (status === "success") {
    return <p>Device authorized! You can close this window.</p>;
  }

  return (
    <div>
      <h1>Authorize Device</h1>
      <input
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="Enter code"
        maxLength={9}
      />
      <button onClick={handleApprove}>Approve</button>
      <button onClick={handleDeny}>Deny</button>
    </div>
  );
}
```

## Database Schema

deviceCode table:
| Field | Type |
|-------|------|
| `id` | string (PK) |
| `deviceCode` | string |
| `userCode` | string |
| `userId` | string (optional) |
| `clientId` | string (optional) |
| `scope` | string (optional) |
| `status` | string (pending/approved/denied) |
| `expiresAt` | Date |
| `createdAt` | Date |
