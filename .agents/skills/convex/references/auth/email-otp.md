# Better Auth Email OTP Plugin

One-time password authentication via email for sign-in, verification, and password reset.

## Setup

```ts
// Server (convex/auth.ts)
import { emailOTP } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      emailOTP({
        async sendVerificationOTP({ email, otp, type }) {
          // type: "sign-in" | "email-verification" | "forget-password"
          await sendEmail({
            to: email,
            subject: `Your verification code: ${otp}`,
            html: `<p>Your code is: <strong>${otp}</strong></p>`,
          });
        },
        otpLength: 6,
        expiresIn: 300, // 5 minutes
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { emailOTPClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), emailOTPClient()],
});
```

## Send OTP

```ts
await authClient.emailOtp.sendVerificationOtp({
  email: "user@example.com",
  type: "sign-in", // or "email-verification", "forget-password"
});
```

## Sign In with OTP

```ts
// Auto-registers new users unless disableSignUp: true
await authClient.signIn.emailOtp({
  email: "user@example.com",
  otp: "123456",
});
```

## Verify Email

```ts
await authClient.emailOtp.verifyEmail({
  email: "user@example.com",
  otp: "123456",
});
```

## Password Reset

```ts
// 1. Request reset code
await authClient.forgetPassword.emailOtp({
  email: "user@example.com",
});

// 2. Reset password with OTP
await authClient.emailOtp.resetPassword({
  email: "user@example.com",
  otp: "123456",
  password: "newSecurePassword",
});
```

## Check OTP (Optional)

Validate OTP without performing action:

```ts
const { data } = await authClient.emailOtp.checkVerificationOtp({
  email: "user@example.com",
  type: "sign-in",
  otp: "123456",
});

if (data.valid) {
  // OTP is correct
}
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `sendVerificationOTP` | Required | Function to send OTP email |
| `otpLength` | `6` | Number of digits |
| `expiresIn` | `300` | OTP validity in seconds (5 min) |
| `allowedAttempts` | `3` | Max failed attempts before new OTP required |
| `disableSignUp` | `false` | Prevent new user registration |
| `sendVerificationOnSignUp` | `false` | Auto-send OTP on registration |
| `overrideDefaultEmailVerification` | `false` | Replace default email verification |
| `storeOTP` | `"plain"` | `"plain"`, `"encrypted"`, `"hashed"`, or custom |

### Custom OTP Storage

```ts
emailOTP({
  // Encrypted storage
  storeOTP: {
    encrypt: async (otp) => customEncrypt(otp),
    decrypt: async (otp) => customDecrypt(otp),
  },
  // Or hashed storage
  storeOTP: {
    hash: async (otp) => customHash(otp),
  },
});
```

## Example: OTP Sign-In Page

```tsx
"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function OTPSignInPage() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [error, setError] = useState("");

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    await authClient.emailOtp.sendVerificationOtp({
      email,
      type: "sign-in",
    });
    setStep("otp");
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authClient.signIn.emailOtp({ email, otp });
      window.location.href = "/dashboard";
    } catch {
      setError("Invalid code. Please try again.");
    }
  };

  if (step === "email") {
    return (
      <form onSubmit={handleSendOTP}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email"
          required
        />
        <button type="submit">Send Code</button>
      </form>
    );
  }

  return (
    <form onSubmit={handleVerifyOTP}>
      <p>Enter the code sent to {email}</p>
      {error && <p className="error">{error}</p>}
      <input
        type="text"
        value={otp}
        onChange={(e) => setOtp(e.target.value)}
        placeholder="123456"
        maxLength={6}
        required
      />
      <button type="submit">Verify</button>
      <button type="button" onClick={() => setStep("email")}>
        Use different email
      </button>
    </form>
  );
}
```

## Error Handling

After exceeding `allowedAttempts`, returns `TOO_MANY_ATTEMPTS` error. User must request a new OTP.

## Security Note

Avoid awaiting email sending to prevent timing attacks. Use background processing (e.g., `waitUntil` in serverless).
