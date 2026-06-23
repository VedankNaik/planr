// Pathless auth guard layout. All routes under _app/ require a valid session.
// `beforeLoad` runs before any component renders — no flash of protected content.
// Passing `search: { redirect: location.href }` lets the login page redirect back.

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app")({
  beforeLoad: ({ context, location }) => {
    // undefined = session still loading — don't redirect yet.
    // null = confirmed unauthenticated — redirect to login.
    if (context.auth.session === null) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
  },
  component: () => <Outlet />,
});
