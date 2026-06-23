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

import * as Sentry from "@sentry/react";
import {
  createRootRouteWithContext,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect } from "react";
import type { AuthSession } from "../lib/auth-client";
import { OfflineBanner } from "../components/offline-banner";

export interface RouterContext {
  auth: {
    // undefined = session fetch in-flight, null = unauthenticated, AuthSession = authenticated
    session: AuthSession | null | undefined;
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

function RootErrorComponent({ error }: { error: Error }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
      <p className="text-lg font-medium">Page failed to load.</p>
      <button
        className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
        onClick={() => window.location.reload()}
      >
        Reload page
      </button>
    </div>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
  errorComponent: RootErrorComponent,
});
