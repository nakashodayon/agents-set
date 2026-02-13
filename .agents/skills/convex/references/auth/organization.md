# Better Auth Organization Plugin

Multi-tenant organizations with members, invitations, teams, and access control.

## Setup

```ts
// Server (convex/auth.ts)
import { organization } from "better-auth/plugins";

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    // ...existing config
    plugins: [
      convex({ authConfig }),
      organization({
        async sendInvitationEmail(data) {
          const inviteLink = `${siteUrl}/accept-invitation/${data.id}`;
          // Send email with inviteLink
        },
      }),
    ],
  });
}
```

```ts
// Client (lib/auth-client.ts)
import { organizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [convexClient(), organizationClient()],
});
```

## Organization Management

### Create Organization

```ts
const { data, error } = await authClient.organization.create({
  name: "My Organization",
  slug: "my-org",
  logo: "https://example.com/logo.png", // optional
  metadata: { plan: "pro" }, // optional
});
```

### Check Slug Availability

```ts
const { data } = await authClient.organization.checkSlug({
  slug: "my-org",
});
```

### List Organizations

```ts
// React hook
const { data: organizations } = authClient.useListOrganizations();

// Direct call
const { data } = await authClient.organization.list({});
```

### Set Active Organization

```ts
await authClient.organization.setActive({
  organizationId: "org-id",
  // or
  organizationSlug: "my-org",
});

// Get active organization (React hook)
const { data: activeOrg } = authClient.useActiveOrganization();
```

### Get Full Organization Details

```ts
const { data } = await authClient.organization.getFullOrganization({
  organizationId: "org-id",
  membersLimit: 100,
});
```

### Update Organization

```ts
await authClient.organization.update({
  data: {
    name: "Updated Name",
    slug: "updated-slug",
    logo: "new-logo.png",
  },
});
```

### Delete Organization

```ts
await authClient.organization.delete({
  organizationId: "org-id",
});
```

## Member Management

### List Members

```ts
const { data } = await authClient.organization.listMembers({
  organizationId: "org-id", // optional, uses active org
  limit: 100,
  offset: 0,
  sortBy: "createdAt",
  sortDirection: "desc",
});
```

### Add Member (Server Only)

```ts
// Server-side: bypass invitation
await auth.api.addMember({
  body: {
    userId: "user-id",
    role: "member",
    organizationId: "org-id",
  },
});
```

### Update Member Role

```ts
await authClient.organization.updateMemberRole({
  memberId: "member-id",
  role: "admin", // or array: ["admin", "billing"]
  organizationId: "org-id",
});
```

### Remove Member

```ts
await authClient.organization.removeMember({
  memberIdOrEmail: "user@example.com",
  organizationId: "org-id",
});
```

### Get Active Member Info

```ts
// Get current user's member details
const { data } = await authClient.organization.getActiveMember({});

// Get current user's role
const { data } = await authClient.organization.getActiveMemberRole({});
```

### Leave Organization

```ts
await authClient.organization.leave({
  organizationId: "org-id",
});
```

## Invitations

### Send Invitation

```ts
await authClient.organization.inviteMember({
  email: "user@example.com",
  role: "member",
  organizationId: "org-id", // optional
  resend: true, // resend if already invited
  teamId: "team-id", // optional
});
```

### Accept Invitation

```ts
await authClient.organization.acceptInvitation({
  invitationId: "invitation-id",
});
```

### Reject Invitation

```ts
await authClient.organization.rejectInvitation({
  invitationId: "invitation-id",
});
```

### Cancel Invitation

```ts
await authClient.organization.cancelInvitation({
  invitationId: "invitation-id",
});
```

### List Invitations

```ts
// Organization invitations
const { data } = await authClient.organization.listInvitations({
  organizationId: "org-id",
});

// User's pending invitations
const invitations = await authClient.organization.listUserInvitations();
```

### Get Invitation

```ts
const { data } = await authClient.organization.getInvitation({
  id: "invitation-id",
});
```

## Roles & Permissions

### Default Roles

| Role | Permissions |
|------|-------------|
| `owner` | Full control, can delete organization |
| `admin` | Full access except delete org/change owner |
| `member` | Read-only access |

### Check Permission

```ts
// Server-side
await auth.api.hasPermission({
  headers: await headers(),
  body: { permissions: { project: ["create"] } },
});

// Client-side
const canCreate = await authClient.organization.hasPermission({
  permissions: { project: ["create"] },
});

// Local check (no server call)
const canDelete = authClient.organization.checkRolePermission({
  permissions: { organization: ["delete"] },
  role: "admin",
});
```

### Custom Access Control

```ts
import { createAccessControl } from "better-auth/plugins/access";

const statement = {
  organization: ["update", "delete"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  project: ["create", "update", "delete"], // custom
} as const;

const ac = createAccessControl(statement);

const customRole = ac.newRole({
  project: ["create", "update"],
  organization: ["update"],
});

// Server
organization({
  ac,
  roles: { owner, admin, member, customRole },
});

// Client
organizationClient({
  ac,
  roles: { owner, admin, member, customRole },
});
```

## Dynamic Roles

Enable runtime role creation:

```ts
// Server
organization({
  ac,
  dynamicAccessControl: {
    enabled: true,
    maximumRolesPerOrganization: 10,
  },
});

// Client
organizationClient({
  dynamicAccessControl: { enabled: true },
});
```

### Create Role

```ts
await authClient.organization.createRole({
  role: "billing-admin",
  permission: { billing: ["view", "manage"] },
  organizationId: "org-id",
});
```

### List/Get Roles

```ts
const { data } = await authClient.organization.listRoles({
  organizationId: "org-id",
});

const { data } = await authClient.organization.getRole({
  roleName: "billing-admin",
  organizationId: "org-id",
});
```

### Update/Delete Role

```ts
await authClient.organization.updateRole({
  roleId: "role-id",
  permission: { billing: ["view", "manage", "delete"] },
});

await authClient.organization.deleteRole({
  roleName: "billing-admin",
  organizationId: "org-id",
});
```

## Teams

Enable teams within organizations:

```ts
// Server
organization({
  teams: {
    enabled: true,
    maximumTeams: 10,
    allowRemovingAllTeams: false,
  },
});

// Client
organizationClient({
  teams: { enabled: true },
});
```

### Create Team

```ts
await authClient.organization.createTeam({
  name: "Engineering",
  organizationId: "org-id",
});
```

### List Teams

```ts
const { data } = await authClient.organization.listTeams({
  organizationId: "org-id",
});
```

### Update/Remove Team

```ts
await authClient.organization.updateTeam({
  teamId: "team-id",
  data: { name: "Updated Name" },
});

await authClient.organization.removeTeam({
  teamId: "team-id",
  organizationId: "org-id",
});
```

### Set Active Team

```ts
await authClient.organization.setActiveTeam({
  teamId: "team-id", // or null to unset
});
```

### Team Members

```ts
// List team members
const { data } = await authClient.organization.listTeamMembers({
  teamId: "team-id",
});

// Add member to team
await authClient.organization.addTeamMember({
  teamId: "team-id",
  userId: "user-id",
});

// Remove member from team
await authClient.organization.removeTeamMember({
  teamId: "team-id",
  userId: "user-id",
});

// Get user's teams
const { data } = await authClient.organization.listUserTeams({});
```

## Hooks

```ts
organization({
  organizationHooks: {
    // Organization lifecycle
    beforeCreateOrganization: async ({ organization, user }) => {
      return { data: { ...organization, metadata: { createdBy: user.id } } };
    },
    afterCreateOrganization: async ({ organization, member, user }) => {
      await setupDefaultResources(organization.id);
    },

    // Member lifecycle
    beforeAddMember: async ({ member, user, organization }) => {
      // Validate before adding
      return { data: { ...member } };
    },
    afterAddMember: async ({ member, user, organization }) => {
      await sendWelcomeEmail(user.email);
    },

    // Invitation lifecycle
    beforeCreateInvitation: async ({ invitation, inviter, organization }) => {
      return { data: { ...invitation } };
    },
    afterAcceptInvitation: async ({ invitation, member, user, organization }) => {
      await onboardNewMember(user, organization);
    },

    // Team lifecycle
    beforeCreateTeam: async ({ team, user, organization }) => {
      return { data: { ...team } };
    },
    afterCreateTeam: async ({ team, user, organization }) => {
      await createDefaultTeamResources(team.id);
    },
  },
});
```

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `allowUserToCreateOrganization` | `true` | Boolean or async function |
| `organizationLimit` | `undefined` | Max orgs per user |
| `creatorRole` | `"owner"` | Initial role for creator |
| `membershipLimit` | `100` | Max members per org |
| `invitationExpiresIn` | `172800` | Invitation expiry (seconds, 48h) |
| `invitationLimit` | `undefined` | Max pending invitations per user |
| `cancelPendingInvitationsOnReInvite` | `false` | Cancel old invitations on resend |
| `requireEmailVerificationOnInvitation` | `false` | Require verified email to accept |

## Database Schema

### Organization Table

| Field | Type |
|-------|------|
| `id` | string (PK) |
| `name` | string |
| `slug` | string |
| `logo` | string (optional) |
| `metadata` | string (optional) |
| `createdAt` | Date |

### Member Table

| Field | Type |
|-------|------|
| `id` | string (PK) |
| `userId` | string (FK) |
| `organizationId` | string (FK) |
| `role` | string |
| `createdAt` | Date |

### Invitation Table

| Field | Type |
|-------|------|
| `id` | string (PK) |
| `email` | string |
| `inviterId` | string (FK) |
| `organizationId` | string (FK) |
| `role` | string |
| `status` | string |
| `teamId` | string (FK, optional) |
| `expiresAt` | Date |
| `createdAt` | Date |

### Team Table (optional)

| Field | Type |
|-------|------|
| `id` | string (PK) |
| `name` | string |
| `organizationId` | string (FK) |
| `createdAt` | Date |

### Session Additions

- `activeOrganizationId` (string, optional)
- `activeTeamId` (string, optional)
