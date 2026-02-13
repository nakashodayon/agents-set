# Better Auth Username Plugin

Username-based authentication alongside email/password.

## Setup

```ts
// Server (convex/auth.ts)
import { username } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { usernameClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), usernameClient()],
});
```

## Sign Up with Username

```ts
await authClient.signUp.email({
  email: "user@example.com",
  name: "John Doe",
  password: "securePassword",
  username: "johndoe",
  displayUsername: "JohnDoe", // optional: preserves original casing
});
```

## Sign In with Username

```ts
await authClient.signIn.username({
  username: "johndoe",
  password: "securePassword",
});
```

## Check Username Availability

```ts
const { data } = await authClient.isUsernameAvailable({
  username: "johndoe",
});

if (data.available) {
  // Username is available
}
```

## Update Username

```ts
await authClient.updateUser({
  username: "newusername",
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `minUsernameLength` | `3` | Minimum username length |
| `maxUsernameLength` | `30` | Maximum username length |
| `usernameValidator` | alphanumeric, `_`, `.` | Custom validation function |
| `displayUsernameValidator` | - | Custom display name validation |
| `usernameNormalization` | lowercase | Function or `false` to disable |
| `displayUsernameNormalization` | - | Function or `false` to disable |
| `validationOrder` | `"pre-normalization"` | `"pre-normalization"` or `"post-normalization"` |

### Custom Validator Example

```ts
username({
  usernameValidator: (username) => {
    // Only allow lowercase letters and numbers
    if (!/^[a-z0-9]+$/.test(username)) {
      return {
        valid: false,
        message: "Username can only contain lowercase letters and numbers",
      };
    }
    return { valid: true };
  },
});
```

## Database Schema

User table additions:
| Field | Type | Description |
|-------|------|-------------|
| `username` | string (unique) | Normalized username |
| `displayUsername` | string (unique) | Original formatting |
