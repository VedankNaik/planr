// ─── Learning: Pathless Layout Route — Auth Guard ────────────────────────────
//
// The `_` prefix makes this a "pathless layout": it groups child routes under
// shared logic WITHOUT adding a URL segment. So:
//   File:  routes/_authenticated/dashboard.tsx
//   URL:   /dashboard  (NOT /_authenticated/dashboard)
//
// `beforeLoad` is the correct place for auth guards — not components — because:
//   1. It runs before any component renders: no flash of protected content.
//   2. Throwing `redirect()` short-circuits the route entirely (component never mounts).
//   3. It's synchronous-first: no component lifecycle, no Suspense overhead.
//
// `context.auth.session` is the typed value injected by InnerApp in main.tsx.
// When the user logs out and useSession() clears, InnerApp re-renders with
// session = null, the router re-evaluates beforeLoad, and redirects to "/".

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: ({ context }) => {
    if (!context.auth.session) {
      throw redirect({ to: "/" });
    }
  },
  component: () => <Outlet />,
});
