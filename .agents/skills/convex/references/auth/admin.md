# Better Auth Admin Plugin

User management, roles, banning, and impersonation for administrators.

## Setup

```ts
// Server (convex/auth.ts)
import { admin } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    // ...existing config
    plugins: [
      convex({ authConfig }),
      admin({
        defaultRole: "user",
        adminRoles: ["admin"],
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { adminClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), adminClient()],
});
```

## User Management

### Create User

```ts
await authClient.admin.createUser({
  email: "user@example.com",
  password: "securePassword",
  name: "John Doe",
  role: "user", // optional
  data: { customField: "value" }, // optional
});
```

### List Users

```ts
const { users, total, limit, offset } = await authClient.admin.listUsers({
  limit: 10,
  offset: 0,
  searchField: "email",
  searchValue: "example.com",
  sortBy: "createdAt",
  sortDirection: "desc",
  filterField: "role",
  filterValue: "admin",
  filterOperator: "eq",
});
```

### Update User

```ts
await authClient.admin.updateUser({
  userId: "user-id",
  data: { name: "New Name", email: "new@example.com" },
});
```

### Remove User

```ts
// Hard delete from database
await authClient.admin.removeUser({ userId: "user-id" });
```

## Role Management

### Set User Role

```ts
await authClient.admin.setRole({
  userId: "user-id",
  role: "admin",
});
```

### Set User Password

```ts
await authClient.admin.setUserPassword({
  userId: "user-id",
  newPassword: "newSecurePassword",
});
```

## User Banning

### Ban User

```ts
await authClient.admin.banUser({
  userId: "user-id",
  banReason: "Violation of terms", // optional
  banExpiresIn: 86400 * 7, // 7 days in seconds, optional (permanent if undefined)
});
```

### Unban User

```ts
await authClient.admin.unbanUser({ userId: "user-id" });
```

## Session Management

### List User Sessions

```ts
const sessions = await authClient.admin.listUserSessions({
  userId: "user-id",
});
```

### Revoke Session

```ts
// Revoke specific session
await authClient.admin.revokeUserSession({
  sessionToken: "session-token",
});

// Revoke all user sessions
await authClient.admin.revokeUserSessions({
  userId: "user-id",
});
```

## Impersonation

### Impersonate User

```ts
// Start impersonation (creates admin session as user)
await authClient.admin.impersonateUser({
  userId: "user-id",
});

// Stop impersonating (return to admin account)
await authClient.admin.stopImpersonating({});
```

## Permission Checking

### Check Current User Permission

```ts
const hasPermission = await authClient.admin.hasPermission({
  permissions: { user: ["create", "delete"] },
});
```

### Check Role Permission (no server call)

```ts
const canDelete = authClient.admin.checkRolePermission({
  role: "admin",
  permissions: { user: ["delete"] },
});
```

## Custom Access Control

```ts
import { createAccessControl } from "better-auth/plugins/access";

// Define custom permissions
const statement = {
  user: ["create", "list", "set-role", "ban", "impersonate", "delete", "set-password"],
  session: ["list", "revoke", "delete"],
  project: ["create", "update", "delete"], // custom resource
} as const;

const ac = createAccessControl(statement);

// Define custom roles
const moderator = ac.newRole({
  user: ["list", "ban"],
  session: ["list"],
});

const superAdmin = ac.newRole({
  user: ["create", "list", "set-role", "ban", "impersonate", "delete", "set-password"],
  session: ["list", "revoke", "delete"],
  project: ["create", "update", "delete"],
});

// Pass to plugin
admin({
  ac,
  roles: {
    admin: superAdmin,
    moderator,
    user: ac.newRole({}),
  },
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `defaultRole` | `"user"` | Initial role for new users |
| `adminRoles` | `["admin"]` | Roles with full admin access |
| `adminUserIds` | `[]` | User IDs with admin permissions |
| `impersonationSessionDuration` | `3600` | Impersonation duration (seconds) |
| `defaultBanReason` | `"No reason"` | Default ban reason |
| `defaultBanExpiresIn` | `undefined` | Default ban duration (permanent if undefined) |
| `bannedUserMessage` | Standard | Message shown to banned users |
| `allowImpersonatingAdmins` | `false` | Allow impersonating other admins |

## Default Resources & Actions

| Resource | Actions |
|----------|---------|
| `user` | `create`, `list`, `set-role`, `ban`, `impersonate`, `delete`, `set-password` |
| `session` | `list`, `revoke`, `delete` |

## Database Schema Changes

User table additions:
- `role` (string): User's role, defaults to "user"
- `banned` (boolean): Ban status
- `banReason` (string): Reason for ban
- `banExpires` (date): Ban expiration date

Session table additions:
- `impersonatedBy` (string): Admin ID performing impersonation
