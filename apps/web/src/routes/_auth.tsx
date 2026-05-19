// Pathless layout for unauthenticated pages (login, register, accept-invite).
// Redirects authenticated users away — no point showing login if already signed in.
// The `_` prefix means this adds no URL segment: _auth/login.tsx → /login.

import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth")({
  beforeLoad: ({ context }) => {
    if (context.auth.session) {
      throw redirect({ to: "/" });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <Outlet />
    </div>
  );
}
