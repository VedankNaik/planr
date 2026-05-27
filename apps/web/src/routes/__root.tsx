// ─── Learning: Root Route with Context ─────────────────────────────────────────
//
// `createRootRouteWithContext<T>()` is a double-call factory:
//   1st call: sets the TypeScript type for the router context (generic arg T)
//   2nd call (the returned function): sets route config (component, beforeLoad…)
//
// RouterContext is "dependency injection for routes". You pass it via:
//   <RouterProvider router={router} context={{ auth: { session: ... } }} />
//
// The context is synchronously available in `beforeLoad` — before any component
// renders. This is unlike React Context, which is only available inside the tree.
//
// `<Outlet />` renders whichever child route matched the current URL. The root
// route wraps all other routes but adds no UI of its own — child routes define
// their own layouts.

import {
  createRootRouteWithContext,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import type { AuthSession } from "../lib/auth-client";
import { OfflineBanner } from "../components/offline-banner";

export interface RouterContext {
  auth: {
    // null = unauthenticated, AuthSession = authenticated
    session: AuthSession | null;
  };
}

function RootComponent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <>
      <div key={pathname} className="animate-fade-in contents">
        <Outlet />
      </div>
      <OfflineBanner />
    </>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
});
