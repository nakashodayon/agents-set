# Better Auth Captcha Plugin

Bot protection with reCAPTCHA, Cloudflare Turnstile, hCaptcha, or CaptchaFox.

## Setup

```ts
// Server (convex/auth.ts)
import { captcha } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      captcha({
        provider: "cloudflare-turnstile", // or "google-recaptcha", "hcaptcha", "captchafox"
        secretKey: process.env.CAPTCHA_SECRET_KEY!,
      }),
    ],
  });
}
```

## Supported Providers

| Provider | Config Key |
|----------|------------|
| Google reCAPTCHA | `"google-recaptcha"` |
| Cloudflare Turnstile | `"cloudflare-turnstile"` |
| hCaptcha | `"hcaptcha"` |
| CaptchaFox | `"captchafox"` |

## Client Usage

Pass captcha token in request headers:

```ts
await authClient.signIn.email({
  email: "user@example.com",
  password: "password",
  fetchOptions: {
    headers: {
      "x-captcha-response": captchaToken,
    },
  },
});

await authClient.signUp.email({
  email: "user@example.com",
  password: "password",
  name: "John",
  fetchOptions: {
    headers: {
      "x-captcha-response": captchaToken,
    },
  },
});
```

## Configuration Options

| Option | Required | Description |
|--------|----------|-------------|
| `provider` | Yes | Captcha service provider |
| `secretKey` | Yes | Server-side validation key |
| `endpoints` | No | Protected paths (default: sign-up, sign-in, password reset) |
| `minScore` | No | reCAPTCHA v3 minimum score (default: 0.5) |
| `siteKey` | No | hCaptcha/CaptchaFox site key validation |
| `siteVerifyURLOverride` | No | Custom verification endpoint |

## Example: Cloudflare Turnstile

```tsx
"use client";
import { useState } from "react";
import Turnstile from "react-turnstile";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await authClient.signIn.email({
      email,
      password,
      fetchOptions: {
        headers: {
          "x-captcha-response": captchaToken,
        },
      },
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
      />
      <Turnstile
        sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
        onVerify={(token) => setCaptchaToken(token)}
      />
      <button type="submit" disabled={!captchaToken}>
        Sign In
      </button>
    </form>
  );
}
```

## Example: Google reCAPTCHA v3

```tsx
"use client";
import { useGoogleReCaptcha } from "react-google-recaptcha-v3";
import { authClient } from "@/lib/auth-client";

export function SignInButton() {
  const { executeRecaptcha } = useGoogleReCaptcha();

  const handleSignIn = async () => {
    if (!executeRecaptcha) return;
    
    const token = await executeRecaptcha("sign_in");
    
    await authClient.signIn.email({
      email: "user@example.com",
      password: "password",
      fetchOptions: {
        headers: {
          "x-captcha-response": token,
        },
      },
    });
  };

  return <button onClick={handleSignIn}>Sign In</button>;
}
```

## Custom Protected Endpoints

```ts
captcha({
  provider: "cloudflare-turnstile",
  secretKey: process.env.CAPTCHA_SECRET_KEY!,
  endpoints: [
    "/sign-in/email",
    "/sign-up/email",
    "/forgot-password",
    "/api/auth/custom-endpoint", // custom endpoint
  ],
});
```

## How It Works

1. Plugin intercepts POST requests to protected endpoints
2. Extracts token from `x-captcha-response` header
3. Validates token with provider's verification API
4. Rejects request if token is missing or invalid
5. Allows request to proceed if token is valid
