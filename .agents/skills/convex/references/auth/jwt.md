# Better Auth JWT Plugin

JWT token generation and verification using JWKS (JSON Web Key Set).

## Setup

```ts
// Server (convex/auth.ts)
import { jwt } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      jwt({
        jwt: {
          issuer: "https://your-app.com",
          audience: "https://your-app.com",
          expirationTime: "1h",
        },
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { jwtClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), jwtClient()],
});
```

## Generate JWT Token

```ts
const { data } = await authClient.token();
const jwtToken = data.token;
```

## Verify JWT Token

Use JWKS endpoint for verification:

```ts
import { jwtVerify, createRemoteJWKSet } from "jose";

async function validateToken(token: string) {
  const JWKS = createRemoteJWKSet(
    new URL("https://your-app.com/api/auth/jwks")
  );
  
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: "https://your-app.com",
    audience: "https://your-app.com",
  });
  
  return payload;
}
```

## JWKS Endpoint

Public keys available at `/api/auth/jwks`:

```json
{
  "keys": [{
    "crv": "Ed25519",
    "x": "...",
    "kty": "OKP",
    "kid": "..."
  }]
}
```

## Configuration Options

### JWT Options

```ts
jwt({
  jwt: {
    issuer: "https://your-app.com",
    audience: "https://your-app.com",
    expirationTime: "1h", // or "15m", "7d", etc.
    getSubject: (session) => session.user.email,
    definePayload: ({ user, session }) => ({
      id: user.id,
      email: user.email,
      role: user.role,
    }),
  },
});
```

### JWKS Options

```ts
jwt({
  jwks: {
    keyPairConfig: {
      alg: "EdDSA", // default
      crv: "Ed25519", // or Ed448
    },
    rotationInterval: 60 * 60 * 24 * 30, // 30 days
    gracePeriod: 60 * 60 * 24 * 30, // old key validity
    jwksPath: "/.well-known/jwks.json", // custom path
    disablePrivateKeyEncryption: false, // default: encrypted
  },
});
```

### Supported Algorithms

- `EdDSA` (Ed25519, Ed448) - default
- `ES256`
- `RS256`
- `PS256`
- `ECDH-ES`
- `ES512`

## Custom JWT Payload

```ts
jwt({
  jwt: {
    definePayload: ({ user, session }) => ({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      permissions: user.permissions,
      sessionId: session.id,
    }),
  },
});
```

## Key Rotation

```ts
jwt({
  jwks: {
    rotationInterval: 60 * 60 * 24 * 30, // Rotate every 30 days
    gracePeriod: 60 * 60 * 24 * 7, // Old key valid for 7 days after rotation
  },
});
```

## Example: External Service Auth

```ts
// Generate token for external API
const { data } = await authClient.token();

// Use token with external service
const response = await fetch("https://api.external-service.com/data", {
  headers: {
    Authorization: `Bearer ${data.token}`,
  },
});
```

## Example: Microservice Verification

```ts
// In microservice
import { jwtVerify, createRemoteJWKSet } from "jose";

const JWKS = createRemoteJWKSet(
  new URL(process.env.AUTH_JWKS_URL!)
);

async function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  
  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: process.env.AUTH_ISSUER,
      audience: process.env.AUTH_AUDIENCE,
    });
    
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}
```

## Example: React Hook

```tsx
"use client";
import { useState, useCallback } from "react";
import { authClient } from "@/lib/auth-client";

export function useJwtToken() {
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getToken = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await authClient.token();
      setToken(data.token);
      return data.token;
    } finally {
      setLoading(false);
    }
  }, []);

  return { token, loading, getToken };
}
```

## Database Schema

jwks table:
| Field | Type |
|-------|------|
| `id` | string (PK) |
| `publicKey` | string |
| `privateKey` | string (encrypted) |
| `createdAt` | Date |
| `expiresAt` | Date (optional) |

## Notes

- JWT is complementary to sessions, not a replacement
- Use for external service authentication
- JWKS enables verification without database access
- Default algorithm (EdDSA) is recommended for security
