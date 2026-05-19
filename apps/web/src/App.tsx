// ─── App: Bridges BA Session → TanStack Router Context ───────────────────────
//
// Router is created at module level (outside React) so it's never recreated.
// `declare module` registers the router type globally — enables full TypeScript
// inference in useNavigate, useParams, Link etc. without specifying `from`.
//
// `App` reads the current BA session via useSession() and passes it into
// RouterProvider's `context` prop on every render. Routes that call
// `context.auth.session` in beforeLoad always see the latest value.

import type { ReactNode } from "react";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/router-devtools";
import { routeTree } from "./routeTree.gen";
import { useSession } from "./lib/auth-client";
import type { AuthSession } from "./lib/auth-client";
import { WorkspaceProvider, useWorkspace } from "./contexts/workspace-context";
import { DatabaseProvider } from "./providers/database-provider";

const router = createRouter({
  routeTree,
  context: { auth: { session: null } },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// Bridge: reads workspaceId from WorkspaceContext and feeds it to DatabaseProvider.
// Must be a child of WorkspaceProvider so the context is available.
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
    <WorkspaceProvider>
      <DatabaseBridge>
        <RouterProvider
          router={router}
          context={{
            auth: { session: (session as AuthSession | null) ?? null },
          }}
        />
        {import.meta.env.DEV && <TanStackRouterDevtools router={router} />}
      </DatabaseBridge>
    </WorkspaceProvider>
  );
}
