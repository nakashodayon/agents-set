# Better Auth Multi-Session Plugin

Manage multiple active sessions across different accounts in the same browser.

## Setup

```ts
// Server (convex/auth.ts)
import { multiSession } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    plugins: [
      convex({ authConfig }),
      multiSession({
        maximumSessions: 5, // default
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { multiSessionClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), multiSessionClient()],
});
```

## List Active Sessions

```ts
const { data: sessions } = await authClient.multiSession.listDeviceSessions({});

// sessions: [{ token, user, session }, ...]
```

## Switch Active Session

```ts
await authClient.multiSession.setActive({
  sessionToken: "session-token",
});
```

## Revoke a Session

```ts
await authClient.multiSession.revoke({
  sessionToken: "session-token",
});
```

## Sign Out All Sessions

```ts
// Standard signOut revokes all sessions on the device
await authClient.signOut();
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `maximumSessions` | `5` | Max concurrent sessions per device |

## Example: Account Switcher

```tsx
"use client";
import { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";

export function AccountSwitcher() {
  const [sessions, setSessions] = useState([]);
  const [currentSession, setCurrentSession] = useState(null);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    const { data } = await authClient.multiSession.listDeviceSessions({});
    setSessions(data || []);
    
    // Find current active session
    const { data: session } = await authClient.getSession();
    setCurrentSession(session);
  };

  const switchAccount = async (sessionToken: string) => {
    await authClient.multiSession.setActive({ sessionToken });
    window.location.reload();
  };

  const removeAccount = async (sessionToken: string) => {
    await authClient.multiSession.revoke({ sessionToken });
    loadSessions();
  };

  const addAccount = () => {
    // Open sign-in in new context
    window.open("/sign-in?add-account=true", "_blank");
  };

  return (
    <div className="account-switcher">
      <h3>Accounts</h3>
      {sessions.map((s) => (
        <div
          key={s.token}
          className={s.token === currentSession?.token ? "active" : ""}
        >
          <img src={s.user.image} alt={s.user.name} />
          <div>
            <p>{s.user.name}</p>
            <p>{s.user.email}</p>
          </div>
          {s.token !== currentSession?.token && (
            <>
              <button onClick={() => switchAccount(s.token)}>Switch</button>
              <button onClick={() => removeAccount(s.token)}>Remove</button>
            </>
          )}
        </div>
      ))}
      <button onClick={addAccount}>Add another account</button>
    </div>
  );
}
```

## Example: Session Dropdown

```tsx
"use client";
import { useState, useEffect } from "react";
import { authClient } from "@/lib/auth-client";

export function SessionDropdown() {
  const [sessions, setSessions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const { data: currentUser } = authClient.useSession();

  useEffect(() => {
    authClient.multiSession.listDeviceSessions({}).then(({ data }) => {
      setSessions(data || []);
    });
  }, []);

  if (!currentUser) return null;

  return (
    <div className="relative">
      <button onClick={() => setIsOpen(!isOpen)}>
        <img src={currentUser.user.image} alt="" />
        <span>{currentUser.user.name}</span>
      </button>

      {isOpen && (
        <div className="dropdown">
          {sessions.map((s) => (
            <button
              key={s.token}
              onClick={() => {
                authClient.multiSession.setActive({ sessionToken: s.token });
                window.location.reload();
              }}
            >
              <img src={s.user.image} alt="" />
              <span>{s.user.email}</span>
            </button>
          ))}
          <hr />
          <button onClick={() => authClient.signOut()}>
            Sign out of all accounts
          </button>
        </div>
      )}
    </div>
  );
}
```

## Notes

- Uses additional cookies to maintain multiple session states
- Each session is independent with its own token
- Signing in with a new account adds to existing sessions
- `signOut()` clears all sessions on the device
