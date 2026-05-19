// ─── Router singleton ─────────────────────────────────────────────────────────
//
// Created at module level (outside React) so it's never recreated on re-render.
// Exported here so other modules (e.g. QueryProvider's 401 handler) can call
// router.navigate() without creating a circular dependency through App.tsx.
//
// `declare module` registers the router type globally — enables full TypeScript
// inference in useNavigate, useParams, Link etc. without specifying `from`.

import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const router = createRouter({
  routeTree,
  context: { auth: { session: null } },
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
