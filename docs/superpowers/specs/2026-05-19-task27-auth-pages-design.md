# Task 27: Auth Pages Design

**Date:** 2026-05-19
**Status:** Approved
**Scope:** Login, Register, Forgot Password, Reset Password, Accept Invite pages

---

## Decision

Use **Better Auth UI** (`AuthCard` component) with a custom **`AuthPageShell`** wrapper for branding chrome. Better Auth UI is shadcn-based (copy-paste, code owned), inherits the app's CSS variable theme automatically, and handles all form state, validation, OAuth, and error handling internally.

`@tanstack/react-form` is **not needed for Task 27** — Better Auth UI owns the auth forms. TanStack Form will be installed in Task 28+ for workspace/project forms.

---

## Layout

Centered card, full screen:

```
min-h-screen bg-background
  flex flex-col items-center justify-center gap-6 p-4
    ├── Planr logo + wordmark  (above card)
    ├── AuthCard               (Better Auth UI — owns the form)
    └── Legal footer           (Terms · Privacy, small muted text)
```

- Card width: `max-w-sm w-full`
- No sidebar, no split screen — clean minimal (Linear-style)
- Dark mode works automatically via existing `.dark` CSS variable strategy

---

## Component Structure

### `AuthPageShell` (shared)

**Path:** `apps/web/src/components/auth/auth-page-shell.tsx`

Renders the outer chrome shared across all auth pages:

- Planr logo (text-based "planr" wordmark, swap for SVG later)
- `children` slot (the `AuthCard` drops in here)
- Legal footer line

### `AuthCard` (Better Auth UI)

**Installed via:** `bun x shadcn@latest add https://better-auth-ui.com/r/auth.json`
**Path:** `apps/web/src/components/ui/auth-card.tsx` (or wherever shadcn places it)

Configured with:

- `authClient` — the existing `authClient` from `apps/web/src/lib/auth-client.ts`
- `view` prop — controls which form renders (`"sign-in"` | `"sign-up"` | `"forgot-password"` | `"reset-password"`)
- `redirectTo` — post-auth redirect target
- `localization` — override button text: `"Continue with Google"`, `"Continue with GitHub"` (per brand guidelines)
- OAuth providers: Google + GitHub (both shown)

### `AcceptInvitePage` (custom — no `AuthCard`)

Reads `?token` search param (already Zod-validated in route). Shows workspace name + "Accept invitation" button. Calls `authClient.organization.acceptInvitation({ invitationId: token })`. On success → redirect to `/$workspaceSlug`.

---

## Routes

| File                        | URL                | `AuthCard` view                    |
| --------------------------- | ------------------ | ---------------------------------- |
| `_auth/login.tsx`           | `/login`           | `"sign-in"`                        |
| `_auth/register.tsx`        | `/register`        | `"sign-up"`                        |
| `_auth/forgot-password.tsx` | `/forgot-password` | `"forgot-password"` — **new file** |
| `_auth/reset-password.tsx`  | `/reset-password`  | `"reset-password"` — **new file**  |
| `_auth/accept-invite.tsx`   | `/accept-invite`   | custom — no `AuthCard`             |

The `_auth` layout (`_auth.tsx`) is **unchanged** — already redirects authenticated users and centers content.

---

## Redirect Flow

- After sign-in / sign-up: redirect to `search.redirect ?? "/"`
  - `search.redirect` is the `?redirect=` param set by the `_app` `beforeLoad` guard when unauthenticated users hit a protected route
- After register: same as login — workspace onboarding handled in Task 28
- After accept invite: redirect to `/$workspaceSlug` derived from the invitation response

---

## Reset Password Token

Better Auth sends a reset link with `?token=` in the URL. The `reset-password.tsx` route reads `token` as a validated search param and passes it to `AuthCard view="reset-password"`. Better Auth UI submits the token internally via `authClient`.

---

## What's Not in Scope

- Workspace onboarding / workspace picker after first login → Task 28
- Email templates for verification / password reset → Task 19
- `@tanstack/react-form` install → deferred to Task 28
- OAuth provider setup (Google/GitHub credentials) → already configured in Task 6

---

## Implementation Steps

1. Install Better Auth UI: `bun x shadcn@latest add https://better-auth-ui.com/r/auth.json` in `apps/web`
2. Create `apps/web/src/components/auth/auth-page-shell.tsx`
3. Wire `login.tsx` — `AuthPageShell` + `AuthCard view="sign-in"`
4. Wire `register.tsx` — `AuthPageShell` + `AuthCard view="sign-up"`
5. Create `forgot-password.tsx` — `AuthPageShell` + `AuthCard view="forgot-password"`
6. Create `reset-password.tsx` — `AuthPageShell` + `AuthCard view="reset-password"` + read `?token` search param
7. Wire `accept-invite.tsx` — custom UI, `authClient.organization.acceptInvitation()`
8. Verify all pages inherit theme (light + dark), OAuth buttons render, redirects work
9. Commit: `feat: auth pages`
