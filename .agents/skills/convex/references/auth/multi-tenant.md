# Multi-Tenant / Organization Reference

Better Auth provides a built-in organization plugin for multi-tenant applications.

## Installation

```bash
npm install better-auth
```

## Server Setup

### Basic Configuration (`convex/auth.ts`)

```typescript
import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import type { DataModel } from "./_generated/dataModel";
import { components } from "./_generated/api";
import authConfig from "./auth.config";

const siteUrl = process.env.SITE_URL!;

export const authComponent = createClient<DataModel>(components.betterAuth);

export function createAuth(ctx: GenericCtx<DataModel>) {
  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    database: authComponent.adapter(ctx),
    emailAndPassword: { enabled: true },
    plugins: [
      convex({ authConfig }),
      organization({
        // Optional: Custom invitation email
        async sendInvitationEmail(data) {
          await ctx.runAction(internal.email.sendInvitation, {
            to: data.email,
            organizationName: data.organization.name,
            inviteLink: `${siteUrl}/invite/${data.id}`,
            inviterName: data.inviter.name,
          });
        },
      }),
    ],
  });
}
```

### Advanced Configuration

```typescript
organization({
  // Restrict who can create organizations
  allowUserToCreateOrganization: async (user) => {
    const subscription = await getSubscription(user.id);
    return subscription.plan === "pro";
  },

  // Default role for organization creator
  creatorRole: "owner",

  // Custom invitation email
  async sendInvitationEmail(data) {
    await sendEmail({
      to: data.email,
      subject: `Invitation to ${data.organization.name}`,
      body: `Click here to join: ${siteUrl}/invite/${data.id}`,
    });
  },

  // Schema customization
  schema: {
    organization: {
      additionalFields: {
        plan: {
          type: "string",
          defaultValue: "free",
        },
        maxMembers: {
          type: "number",
          defaultValue: 5,
        },
      },
    },
  },
})
```

## Client Setup

### Auth Client (`lib/auth-client.ts`)

```typescript
import { createAuthClient } from "better-auth/react";
import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { organizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    convexClient(),
    organizationClient(),
  ],
});
```

### With Type Inference

```typescript
import { createAuthClient } from "better-auth/react";
import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { organizationClient, inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/convex/auth";

export const authClient = createAuthClient({
  plugins: [
    convexClient(),
    inferAdditionalFields<typeof auth>(),
    organizationClient(),
  ],
});
```

## Organization Operations

### Create Organization

```typescript
const { data: org, error } = await authClient.organization.create({
  name: "My Company",
  slug: "my-company",
  logo: "https://example.com/logo.png",
});

if (error) {
  console.error("Failed to create organization:", error);
  return;
}

console.log("Created organization:", org.id);
```

### List User's Organizations

```typescript
const { data: organizations } = await authClient.organization.list();

// Returns array of organizations the user belongs to
organizations.forEach((org) => {
  console.log(org.name, org.slug, org.role);
});
```

### Get Organization by ID or Slug

```typescript
// By ID
const { data: org } = await authClient.organization.getFullOrganization({
  organizationId: "org-id",
});

// By slug
const { data: org } = await authClient.organization.getFullOrganization({
  organizationSlug: "my-company",
});

// Returns organization with members
console.log(org.name, org.members);
```

### Update Organization

```typescript
await authClient.organization.update({
  organizationId: "org-id",
  data: {
    name: "New Company Name",
    logo: "https://example.com/new-logo.png",
  },
});
```

### Delete Organization

```typescript
// Only owner can delete
await authClient.organization.delete({
  organizationId: "org-id",
});
```

## Active Organization

### Set Active Organization

```typescript
// By ID
await authClient.organization.setActive({
  organizationId: "org-id",
});

// By slug
await authClient.organization.setActive({
  organizationSlug: "my-company",
});

// Unset active organization
await authClient.organization.setActive({
  organizationId: null,
});
```

### Get Active Organization (React Hook)

```typescript
"use client";
import { authClient } from "@/lib/auth-client";

export function OrganizationHeader() {
  const { data: activeOrg, isPending } = authClient.useActiveOrganization();

  if (isPending) return <div>Loading...</div>;
  if (!activeOrg) return <div>No organization selected</div>;

  return (
    <div>
      <h1>{activeOrg.name}</h1>
      <p>Your role: {activeOrg.role}</p>
    </div>
  );
}
```

## Member Management

### Invite Member

```typescript
await authClient.organization.inviteMember({
  email: "newuser@example.com",
  role: "member", // "owner", "admin", or "member"
  organizationId: "org-id", // Optional, uses active org if not provided
});

// Invite with multiple roles
await authClient.organization.inviteMember({
  email: "newuser@example.com",
  role: ["admin", "billing"],
});
```

### Accept Invitation

```typescript
// Get invitation ID from URL (e.g., /invite/[invitationId])
await authClient.organization.acceptInvitation({
  invitationId: "invitation-id",
});
```

### Reject Invitation

```typescript
await authClient.organization.rejectInvitation({
  invitationId: "invitation-id",
});
```

### List Pending Invitations

```typescript
const { data: invitations } = await authClient.organization.listInvitations({
  organizationId: "org-id",
});

invitations.forEach((inv) => {
  console.log(inv.email, inv.role, inv.status);
});
```

### Cancel Invitation

```typescript
await authClient.organization.cancelInvitation({
  invitationId: "invitation-id",
});
```

### List Members

```typescript
const { data: members } = await authClient.organization.listMembers({
  organizationId: "org-id",
});

members.forEach((member) => {
  console.log(member.user.name, member.user.email, member.role);
});
```

### Update Member Role

```typescript
await authClient.organization.updateMemberRole({
  memberId: "member-id",
  role: "admin",
  organizationId: "org-id",
});

// Multiple roles
await authClient.organization.updateMemberRole({
  memberId: "member-id",
  role: ["admin", "billing"],
});
```

### Remove Member

```typescript
// By member ID
await authClient.organization.removeMember({
  memberIdOrEmail: "member-id",
  organizationId: "org-id",
});

// By email
await authClient.organization.removeMember({
  memberIdOrEmail: "user@example.com",
});
```

## Roles and Permissions

### Default Roles

| Role | Permissions |
|------|-------------|
| `owner` | Full control, can delete organization |
| `admin` | Full control except delete organization and change owner |
| `member` | Read-only access |

### Permission Matrix

| Permission | Owner | Admin | Member |
|------------|-------|-------|--------|
| `organization:update` | ✓ | ✓ | ✗ |
| `organization:delete` | ✓ | ✗ | ✗ |
| `member:create` | ✓ | ✓ | ✗ |
| `member:update` | ✓ | ✓ | ✗ |
| `member:delete` | ✓ | ✓ | ✗ |
| `invitation:create` | ✓ | ✓ | ✗ |
| `invitation:cancel` | ✓ | ✓ | ✗ |

### Check Permissions

```typescript
const canDelete = await authClient.organization.hasPermission({
  permission: {
    organization: ["delete"],
  },
});

if (canDelete) {
  // Show delete button
}

// Check multiple permissions
const permissions = await authClient.organization.hasPermission({
  permission: {
    organization: ["update"],
    member: ["create", "delete"],
  },
});
```

### Custom Access Control

```typescript
import { createAccessControl } from "better-auth/plugins/access";

// Define custom permissions
const statement = {
  project: ["create", "read", "update", "delete"],
  billing: ["view", "manage"],
} as const;

const ac = createAccessControl(statement);

// Create custom roles
const viewer = ac.newRole({
  project: ["read"],
  billing: ["view"],
});

const editor = ac.newRole({
  project: ["create", "read", "update"],
  billing: ["view"],
});

const admin = ac.newRole({
  project: ["create", "read", "update", "delete"],
  billing: ["view", "manage"],
});

// Use in server config
organization({
  ac,
  roles: {
    viewer,
    editor,
    admin,
  },
})
```

## Server-Side Organization Access

### Get Organization in Convex Functions

```typescript
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { authComponent } from "./auth";

export const getOrgData = query({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Get user's membership in this organization
    const membership = await ctx.db
      .query("members")
      .withIndex("by_user_org", (q) =>
        q.eq("userId", user._id).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership) throw new Error("Not a member of this organization");

    // Get organization data
    return ctx.db
      .query("projects")
      .withIndex("by_org", (q) => q.eq("organizationId", args.organizationId))
      .collect();
  },
});

export const createProject = mutation({
  args: {
    organizationId: v.string(),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) throw new Error("Not authenticated");

    // Check membership and role
    const membership = await ctx.db
      .query("members")
      .withIndex("by_user_org", (q) =>
        q.eq("userId", user._id).eq("organizationId", args.organizationId)
      )
      .unique();

    if (!membership) throw new Error("Not a member");
    if (membership.role === "member") throw new Error("Insufficient permissions");

    return ctx.db.insert("projects", {
      organizationId: args.organizationId,
      name: args.name,
      createdBy: user._id,
      createdAt: Date.now(),
    });
  },
});
```

## Organization Switcher Component

```typescript
"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function OrganizationSwitcher() {
  const { data: organizations } = authClient.useListOrganizations();
  const { data: activeOrg } = authClient.useActiveOrganization();
  const [isOpen, setIsOpen] = useState(false);

  const handleSwitch = async (orgId: string) => {
    await authClient.organization.setActive({ organizationId: orgId });
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 border rounded-lg"
      >
        {activeOrg?.logo && (
          <img src={activeOrg.logo} alt="" className="w-6 h-6 rounded" />
        )}
        <span>{activeOrg?.name || "Select Organization"}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full mt-2 w-64 bg-white border rounded-lg shadow-lg">
          {organizations?.map((org) => (
            <button
              key={org.id}
              onClick={() => handleSwitch(org.id)}
              className={`w-full px-4 py-2 text-left hover:bg-gray-50 ${
                activeOrg?.id === org.id ? "bg-blue-50" : ""
              }`}
            >
              <div className="font-medium">{org.name}</div>
              <div className="text-sm text-gray-500">{org.role}</div>
            </button>
          ))}

          <hr className="my-2" />

          <button
            onClick={() => {/* Open create org modal */}}
            className="w-full px-4 py-2 text-left text-blue-600 hover:bg-gray-50"
          >
            + Create Organization
          </button>
        </div>
      )}
    </div>
  );
}
```

## Invitation Accept Page

```typescript
"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function AcceptInvitationPage() {
  const { invitationId } = useParams();
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [error, setError] = useState("");

  const { data: session } = authClient.useSession();

  useEffect(() => {
    if (!session) return; // Wait for auth

    async function acceptInvitation() {
      const result = await authClient.organization.acceptInvitation({
        invitationId: invitationId as string,
      });

      if (result.error) {
        setStatus("error");
        setError(result.error.message);
      } else {
        setStatus("success");
        // Set as active organization and redirect
        await authClient.organization.setActive({
          organizationId: result.data.member.organizationId,
        });
        router.push("/dashboard");
      }
    }

    acceptInvitation();
  }, [session, invitationId, router]);

  if (!session) {
    return (
      <div className="text-center p-8">
        <p>Please sign in to accept this invitation</p>
        <button
          onClick={() => router.push(`/signin?redirect=/invite/${invitationId}`)}
          className="mt-4 px-4 py-2 bg-blue-500 text-white rounded"
        >
          Sign In
        </button>
      </div>
    );
  }

  if (status === "loading") {
    return <div className="text-center p-8">Accepting invitation...</div>;
  }

  if (status === "error") {
    return (
      <div className="text-center p-8">
        <p className="text-red-600">Failed to accept invitation</p>
        <p className="text-gray-500">{error}</p>
      </div>
    );
  }

  return <div className="text-center p-8">Redirecting to dashboard...</div>;
}
```

## Multi-Tenant Schema Example

```typescript
// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Organization-scoped data
  projects: defineTable({
    organizationId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    createdBy: v.id("user"),
    createdAt: v.number(),
  })
    .index("by_org", ["organizationId"])
    .index("by_org_name", ["organizationId", "name"]),

  tasks: defineTable({
    organizationId: v.string(),
    projectId: v.id("projects"),
    title: v.string(),
    status: v.union(v.literal("todo"), v.literal("in_progress"), v.literal("done")),
    assigneeId: v.optional(v.id("user")),
    createdAt: v.number(),
  })
    .index("by_org", ["organizationId"])
    .index("by_project", ["projectId"])
    .index("by_assignee", ["assigneeId"]),

  // Organization settings
  orgSettings: defineTable({
    organizationId: v.string(),
    features: v.object({
      aiEnabled: v.boolean(),
      maxProjects: v.number(),
    }),
  }).index("by_org", ["organizationId"]),
});
```

## Environment Variables

```env
# Required
SITE_URL=http://localhost:3000
BETTER_AUTH_SECRET=your-secret

# For invitation emails (if using email service)
RESEND_API_KEY=your-resend-api-key
```
