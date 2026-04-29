# ADR 002 — Authentication with Better Auth

**Status:** Accepted

---

## Context

Planr needs multi-tenant authentication where users can belong to multiple workspaces with different roles. Requirements include:

- Email/password sign-up and login
- OAuth (Google, GitHub) support
- Workspace (organisation) membership and role management
- Secure session handling
- Minimal custom auth code to maintain

Alternatives considered:

| Option             | Reason not chosen                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Custom JWT         | Significant implementation surface: token issuance, refresh rotation, revocation, CSRF. High ongoing maintenance. |
| NextAuth / Auth.js | Designed for Next.js. NestJS integration is unofficial and incomplete.                                            |
| Clerk / Auth0      | Third-party SaaS adds vendor lock-in and per-user costs that scale poorly.                                        |
| Lucia              | Lower-level than Better Auth; would require building the Organizations layer manually.                            |

---

## Decision

We will use **Better Auth** with the **Organizations plugin**.

Better Auth is a TypeScript-first authentication library with a NestJS adapter. The Organizations plugin models multi-tenancy with first-class support for organizations, members, and roles — which maps directly to Planr workspaces.

Key configuration choices:

- Sessions stored server-side (database-backed) and transmitted via **httpOnly cookies** — no JWT in localStorage
- The `organizations` plugin provides `workspace` (organization) CRUD, `member` management, and role-based access out of the box
- OAuth providers (Google, GitHub) configured via Better Auth's built-in provider support

The `AuthGuard` in `apps/api/src/common/guards/` verifies the session cookie on every protected request and attaches `req.user` (with workspace memberships) for downstream guards to use.

---

## Consequences

**Positive:**

- httpOnly cookies eliminate XSS token theft vectors
- Organizations plugin provides the multi-workspace data model without custom schema work
- Built-in OAuth removes the need to implement OAuth flows manually
- Session management (creation, expiry, revocation) is handled by the library
- TypeScript-native: client SDK generates typed auth actions and hooks

**Negative:**

- Better Auth is newer than Passport.js; community resources are sparser
- Session storage in the database adds a DB query per request for session validation (mitigated by caching at the middleware level)
- Customising Beyond what the library provides (e.g., SSO/SAML for enterprise) will require either a plugin or custom extension

**Guidance:**

- Never roll custom JWT logic — use Better Auth sessions for all authentication
- The `WorkspaceMemberGuard` checks the Better Auth membership table, not a custom `workspace_members` table — keep these in sync via Better Auth's Organizations API
- For workspace-scoped Electric shapes, derive the workspace ID from `req.user.activeWorkspaceId` (set by Better Auth session)
