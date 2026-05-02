// ─── App: Bridges BA Session → TanStack Router Context ───────────────────────
//
// Router is created at module level (outside React) so it's never recreated.
// `declare module` registers the router type globally — enables full TypeScript
// inference in useNavigate, useParams, Link etc. without specifying `from`.
//
// `App` reads the current BA session via useSession() and passes it into
// RouterProvider's `context` prop on every render. Routes that call
// `context.auth.session` in beforeLoad always see the latest value.

import { RouterProvider, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { useSession } from "./lib/auth-client";
import type { AuthSession } from "./lib/auth-client";
import { WorkspaceProvider } from "./contexts/workspace-context";

const router = createRouter({
  routeTree,
  context: { auth: { session: null } },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

export default function App() {
  const { data: session } = useSession();

  return (
    <WorkspaceProvider>
      <RouterProvider
        router={router}
        context={{ auth: { session: (session as AuthSession | null) ?? null } }}
      />
    </WorkspaceProvider>
  );
}
