# Auth Pages (Task 27) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build auth pages (login, register, forgot password, reset password, accept invite) using Better Auth UI's `AuthCard` component wrapped in a custom `AuthPageShell` for Planr branding.

**Architecture:** Better Auth UI is installed via shadcn CLI (copy-paste, code owned). An `AuthUIProvider` is added to `App.tsx` to give auth forms access to TanStack Router's `Link` and `navigate`. Each auth route renders `AuthPageShell` (logo + footer chrome) with an `AuthCard` inside. The accept-invite route is fully custom using `authClient.organization.acceptInvitation()`.

**Tech Stack:** `@daveyplate/better-auth-ui` (shadcn variant) · TanStack Router · Better Auth client (`apps/web/src/lib/auth-client.ts`) · shadcn/ui (Card, Button) · Tailwind CSS

---

## File Map

| Action | Path                                                    | Responsibility                                        |
| ------ | ------------------------------------------------------- | ----------------------------------------------------- |
| Create | `apps/web/src/components/auth/auth-page-shell.tsx`      | Planr logo + footer legal chrome                      |
| Create | `apps/web/src/components/auth/auth-page-shell.test.tsx` | Smoke tests for shell                                 |
| Modify | `apps/web/src/App.tsx`                                  | Add `AuthUIProvider`                                  |
| Modify | `apps/web/src/routes/_auth.tsx`                         | Simplify to passthrough (shell owns full-page layout) |
| Modify | `apps/web/src/routes/_auth/login.tsx`                   | Replace stub with `AuthCard view="sign-in"`           |
| Modify | `apps/web/src/routes/_auth/register.tsx`                | Replace stub with `AuthCard view="sign-up"`           |
| Create | `apps/web/src/routes/_auth/forgot-password.tsx`         | `AuthCard view="forgot-password"`                     |
| Create | `apps/web/src/routes/_auth/reset-password.tsx`          | `AuthCard view="reset-password"`                      |
| Modify | `apps/web/src/routes/_auth/accept-invite.tsx`           | Custom invite acceptance UI                           |

---

### Task 1: Install Better Auth UI and discover installed exports

**Files:**

- Installs into: `apps/web/src/components/ui/` (shadcn CLI target)
- Modifies: `apps/web/package.json`

- [ ] **Step 1: Run the shadcn install from the monorepo root**

```bash
cd apps/web && bun x shadcn@latest add https://better-auth-ui.com/r/auth.json
```

Accept all prompts. This copies component source files into `apps/web/src/components/ui/`.

- [ ] **Step 2: Find the installed files**

```bash
ls apps/web/src/components/ui/ | grep -i auth
```

Note the filenames. Typical output is something like `auth-card.tsx` or `sign-in.tsx`.

- [ ] **Step 3: Read the top of each installed auth file to find export names**

```bash
head -30 apps/web/src/components/ui/<installed-auth-file>.tsx
```

You are looking for two things:

1. The name of the card/form component (e.g. `export function AuthCard`, `export function SignIn`)
2. The name of the provider component (e.g. `export function AuthUIProvider`, `export function AuthProvider`)

Write these down — you will use them in every subsequent task.

- [ ] **Step 4: Run typecheck to verify clean install**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 new errors. If the install added broken imports, fix them before proceeding.

---

### Task 2: Simplify `_auth` layout

**Files:**

- Modify: `apps/web/src/routes/_auth.tsx`

The current layout wraps all auth routes in a full-screen centered div. `AuthPageShell` (Task 3) will own the full-page layout instead, so the layout becomes a passthrough to avoid double-stacking flex centering.

- [ ] **Step 1: Replace the layout body**

```tsx
// Pathless layout for unauthenticated pages (login, register, accept-invite).
// Redirects authenticated users away — no point showing login if already signed in.
// The `_` prefix means this adds no URL segment: _auth/login.tsx → /login.
// Full-page layout is handled by AuthPageShell in each child route.

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth")({
  beforeLoad: ({ context }) => {
    if (context.auth.session) {
      throw redirect({ to: "/" });
    }
  },
  component: () => <Outlet />,
});
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors.

---

### Task 3: Wire `AuthUIProvider` into `App.tsx`

**Files:**

- Modify: `apps/web/src/App.tsx`

`AuthUIProvider` must wrap the router so the auth form's internal links (e.g. "Don't have an account?") use TanStack Router's `Link` and `navigate`. The module-level `router` singleton from `router.ts` is used for `navigate` so no hook is needed outside the tree.

- [ ] **Step 1: Update `App.tsx`**

Use the provider export name you found in Task 1 Step 3. The import path and export name must match exactly.

```tsx
// ─── App: Bridges BA Session → TanStack Router Context ───────────────────────
import type { ReactNode } from "react";
import { Link, RouterProvider } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/router-devtools";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
// Replace "AuthUIProvider" and the import path with what Task 1 Step 3 found:
import { AuthUIProvider } from "@/components/ui/auth-card";
import { router } from "./router";
import { authClient, useSession } from "./lib/auth-client";
import type { AuthSession } from "./lib/auth-client";
import { WorkspaceProvider, useWorkspace } from "./contexts/workspace-context";
import { DatabaseProvider } from "./providers/database-provider";
import { QueryProvider } from "./providers/query-provider";
import { ThemeProvider } from "./providers/theme-provider";

function DatabaseBridge({ children }: { children: ReactNode }) {
  const { state } = useWorkspace();
  return (
    <DatabaseProvider workspaceId={state.activeOrganizationId}>
      {children}
    </DatabaseProvider>
  );
}

export default function App() {
  const { data: session } = useSession();

  return (
    <ThemeProvider>
      <TooltipProvider>
        <QueryProvider>
          <WorkspaceProvider>
            <DatabaseBridge>
              <AuthUIProvider
                authClient={authClient}
                navigate={(path: string) => router.navigate({ to: path })}
                Link={Link}
              >
                <RouterProvider
                  router={router}
                  context={{
                    auth: { session: (session as AuthSession | null) ?? null },
                  }}
                />
                {import.meta.env.DEV && (
                  <TanStackRouterDevtools router={router} />
                )}
              </AuthUIProvider>
            </DatabaseBridge>
          </WorkspaceProvider>
        </QueryProvider>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors. If `AuthUIProvider` props don't match, read the installed component's TypeScript interface and adjust the props accordingly.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/App.tsx apps/web/src/routes/_auth.tsx apps/web/package.json apps/web/src/components/ui/
git commit -m "feat: install better auth ui and wire AuthUIProvider"
```

---

### Task 4: `AuthPageShell` component

**Files:**

- Create: `apps/web/src/components/auth/auth-page-shell.tsx`
- Create: `apps/web/src/components/auth/auth-page-shell.test.tsx`

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/auth/auth-page-shell.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { AuthPageShell } from "./auth-page-shell";

describe("AuthPageShell", () => {
  it("renders planr wordmark", () => {
    render(
      <AuthPageShell>
        <div>content</div>
      </AuthPageShell>,
    );
    expect(screen.getByText("planr")).toBeTruthy();
  });

  it("renders children", () => {
    render(
      <AuthPageShell>
        <div data-testid="child">child content</div>
      </AuthPageShell>,
    );
    expect(screen.getByTestId("child")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd apps/web && pnpm test --reporter=verbose 2>&1 | grep -A 5 "auth-page-shell"
```

Expected: FAIL — `Cannot find module './auth-page-shell'`

- [ ] **Step 3: Implement `AuthPageShell`**

`apps/web/src/components/auth/auth-page-shell.tsx`:

```tsx
interface AuthPageShellProps {
  children: React.ReactNode;
}

export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-4 bg-background">
      <div className="flex items-center gap-2">
        <span className="text-2xl font-semibold tracking-tight">planr</span>
      </div>
      <div className="w-full max-w-sm">{children}</div>
      <p className="text-center text-xs text-muted-foreground">
        By continuing, you agree to our{" "}
        <a
          href="/terms"
          className="underline underline-offset-4 hover:text-foreground transition-colors"
        >
          Terms
        </a>
        {" · "}
        <a
          href="/privacy"
          className="underline underline-offset-4 hover:text-foreground transition-colors"
        >
          Privacy
        </a>
      </p>
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd apps/web && pnpm test --reporter=verbose 2>&1 | grep -A 5 "auth-page-shell"
```

Expected: PASS — 2 tests passing.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/auth/
git commit -m "feat: auth page shell component"
```

---

### Task 5: Login page

**Files:**

- Modify: `apps/web/src/routes/_auth/login.tsx`

Use the `AuthCard` export name found in Task 1 Step 3. The `view="sign-in"` prop renders email/password fields + Google + GitHub OAuth buttons. `callbackURL` is the post-login redirect — reads from `?redirect=` search param (set by the `_app` beforeLoad guard when redirecting unauthenticated users).

- [ ] **Step 1: Replace the login stub**

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
// Replace "AuthCard" and the import path with what Task 1 Step 3 found:
import { AuthCard } from "@/components/ui/auth-card";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/login")({
  validateSearch: z.object({
    redirect: z.string().optional(),
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();

  return (
    <AuthPageShell>
      <AuthCard view="sign-in" callbackURL={redirect ?? "/"} />
    </AuthPageShell>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors.

---

### Task 6: Register page

**Files:**

- Modify: `apps/web/src/routes/_auth/register.tsx`

- [ ] **Step 1: Replace the register stub**

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
// Replace "AuthCard" and the import path with what Task 1 Step 3 found:
import { AuthCard } from "@/components/ui/auth-card";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/register")({
  validateSearch: z.object({
    redirect: z.string().optional(),
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { redirect } = Route.useSearch();

  return (
    <AuthPageShell>
      <AuthCard view="sign-up" callbackURL={redirect ?? "/"} />
    </AuthPageShell>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors.

---

### Task 7: Forgot password page

**Files:**

- Create: `apps/web/src/routes/_auth/forgot-password.tsx`

- [ ] **Step 1: Create the route file**

```tsx
import { createFileRoute } from "@tanstack/react-router";
// Replace "AuthCard" and the import path with what Task 1 Step 3 found:
import { AuthCard } from "@/components/ui/auth-card";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/forgot-password")({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  return (
    <AuthPageShell>
      <AuthCard view="forgot-password" />
    </AuthPageShell>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors.

---

### Task 8: Reset password page

**Files:**

- Create: `apps/web/src/routes/_auth/reset-password.tsx`

Better Auth sends a reset link with `?token=` in the URL. Better Auth UI reads `window.location.search` internally — no need to pass the token as a prop. Validate `token` in `validateSearch` so TanStack Router types it correctly and redirects to `/forgot-password` if it is missing.

- [ ] **Step 1: Create the route file**

```tsx
import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
// Replace "AuthCard" and the import path with what Task 1 Step 3 found:
import { AuthCard } from "@/components/ui/auth-card";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/reset-password")({
  validateSearch: z.object({
    token: z.string().optional(),
    error: z.string().optional(),
  }),
  beforeLoad: ({ search }) => {
    if (!search.token) {
      throw redirect({ to: "/forgot-password" });
    }
  },
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  return (
    <AuthPageShell>
      <AuthCard view="reset-password" />
    </AuthPageShell>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors.

- [ ] **Step 3: Commit login + register + forgot + reset pages**

```bash
git add apps/web/src/routes/_auth/
git commit -m "feat: wire auth pages with Better Auth UI"
```

---

### Task 9: Accept invite page

**Files:**

- Modify: `apps/web/src/routes/_auth/accept-invite.tsx`

This page is fully custom — no `AuthCard`. It reads the invite `token` from the URL (already Zod-validated), calls `authClient.organization.acceptInvitation()`, and redirects to the workspace on success.

- [ ] **Step 1: Replace the accept-invite stub**

```tsx
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/accept-invite")({
  validateSearch: z.object({
    token: z.string(),
  }),
  component: AcceptInvitePage,
});

function AcceptInvitePage() {
  const { token } = Route.useSearch();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    setIsLoading(true);
    setError(null);

    const result = await authClient.organization.acceptInvitation({
      invitationId: token,
    });

    if (result.error) {
      setError(result.error.message ?? "Failed to accept invitation.");
      setIsLoading(false);
      return;
    }

    const slug = result.data?.organization?.slug;
    await router.navigate({ to: slug ? `/${slug}` : "/" });
  }

  return (
    <AuthPageShell>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>You've been invited</CardTitle>
          <CardDescription>
            Accept the invitation to join the workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button
            onClick={handleAccept}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? "Accepting…" : "Accept invitation"}
          </Button>
        </CardContent>
      </Card>
    </AuthPageShell>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: 0 errors. If `authClient.organization.acceptInvitation` types don't match, read `apps/web/src/lib/auth-client.ts` and check the `organizationClient()` plugin's exported method signatures.

- [ ] **Step 3: Run all tests**

```bash
cd apps/web && pnpm test
```

Expected: All passing (auth-page-shell smoke tests + existing App.test.tsx).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/routes/_auth/accept-invite.tsx
git commit -m "feat: accept invite page"
```

---

## Verification Checklist

Before calling this task done, manually verify with the dev server running (`pnpm dev`):

- [ ] `/login` — email/password form renders, Google + GitHub buttons visible, dark mode works
- [ ] `/register` — same as login with sign-up fields
- [ ] `/forgot-password` — email input renders
- [ ] `/reset-password` without `?token` — redirects to `/forgot-password`
- [ ] `/accept-invite` without `?token` search param — TanStack Router throws (Zod validation fails — expected)
- [ ] Authenticated user visits `/login` — redirects away (the `_auth` beforeLoad guard)
- [ ] Theme matches rest of app (no jarring color differences)
