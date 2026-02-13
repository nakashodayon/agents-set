# Better Auth 2FA Plugin

Two-factor authentication with TOTP, OTP, backup codes, and trusted devices.

## Setup

```ts
// Server (convex/auth.ts)
import { twoFactor } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    appName: "My App",
    plugins: [
      convex({ authConfig }),
      twoFactor({
        issuer: "My App",
        otpOptions: {
          async sendOTP({ user, otp }, ctx) {
            // Send OTP via email/SMS
          },
        },
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { twoFactorClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    convexClient(),
    twoFactorClient({
      onTwoFactorRedirect() {
        window.location.href = "/2fa";
      },
    }),
  ],
});
```

## Enable 2FA

```ts
const { totpURI, backupCodes } = await authClient.twoFactor.enable({
  password: "user-password",
  issuer: "My App", // optional
});

// Display QR code for totpURI
// Store/display backupCodes securely
```

## Disable 2FA

```ts
await authClient.twoFactor.disable({
  password: "user-password",
});
```

## TOTP (Authenticator App)

### Get QR Code URI

```ts
const { totpURI } = await authClient.twoFactor.getTotpUri({
  password: "user-password",
});

// Display as QR code
import QRCode from "react-qr-code";
<QRCode value={totpURI} />;
```

### Verify TOTP Code

```ts
await authClient.twoFactor.verifyTotp({
  code: "123456",
  trustDevice: true, // optional: remember device for 30 days
});
```

## OTP (Email/SMS)

### Send OTP

```ts
await authClient.twoFactor.sendOtp({
  trustDevice: true, // optional
});
```

### Verify OTP

```ts
await authClient.twoFactor.verifyOtp({
  code: "123456",
  trustDevice: true, // optional
});
```

## Backup Codes

### Generate Backup Codes

```ts
// Regenerates codes (old codes deleted)
const { backupCodes } = await authClient.twoFactor.generateBackupCodes({
  password: "user-password",
});
```

### View Backup Codes

```ts
const { backupCodes } = await authClient.twoFactor.viewBackupCodes({
  userId: "user-id", // optional
});
```

### Verify Backup Code

```ts
await authClient.twoFactor.verifyBackupCode({
  code: "backup-code",
  trustDevice: true, // optional
  disableSession: false, // optional
});
```

## Sign-In Flow

Handle 2FA redirect after password sign-in:

```ts
await authClient.signIn.email(
  { email: "user@example.com", password: "password" },
  {
    onSuccess(context) {
      if (context.data.twoFactorRedirect) {
        // Redirect to 2FA verification page
        window.location.href = "/2fa";
      }
    },
  }
);
```

## 2FA Verification Page Example

```tsx
"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function TwoFactorPage() {
  const [code, setCode] = useState("");
  const [method, setMethod] = useState<"totp" | "backup">("totp");
  const [trustDevice, setTrustDevice] = useState(false);

  const handleVerify = async () => {
    if (method === "totp") {
      await authClient.twoFactor.verifyTotp({ code, trustDevice });
    } else {
      await authClient.twoFactor.verifyBackupCode({ code, trustDevice });
    }
    window.location.href = "/dashboard";
  };

  return (
    <div>
      <h1>Two-Factor Authentication</h1>
      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Enter code"
      />
      <label>
        <input
          type="checkbox"
          checked={trustDevice}
          onChange={(e) => setTrustDevice(e.target.checked)}
        />
        Trust this device for 30 days
      </label>
      <button onClick={handleVerify}>Verify</button>
      <button onClick={() => setMethod(method === "totp" ? "backup" : "totp")}>
        Use {method === "totp" ? "backup code" : "authenticator"}
      </button>
    </div>
  );
}
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `issuer` | App name | Name shown in authenticator apps |
| `totpDigits` | `6` | TOTP code length |
| `totpPeriod` | `30` | TOTP validity (seconds) |
| `otpPeriod` | `3` | OTP validity (minutes) |
| `backupCodeAmount` | `10` | Number of backup codes |
| `backupCodeLength` | `10` | Backup code character length |
| `skipVerificationOnEnable` | `false` | Skip verification when enabling |

## Trusted Devices

When `trustDevice: true` is passed during verification:
- Device is remembered for 30 days
- Subsequent logins skip 2FA
- Trust period refreshes on each login

## Database Schema

User table additions:
- `twoFactorEnabled` (boolean): 2FA status

TwoFactor table:
| Field | Type |
|-------|------|
| `id` | string (PK) |
| `userId` | string (FK) |
| `secret` | string (encrypted TOTP secret) |
| `backupCodes` | string (encrypted codes) |
