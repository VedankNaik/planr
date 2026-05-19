import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/login")({
  component: LoginPage,
});

function LoginPage() {
  return (
    <div>
      <h1>Sign in to Planr</h1>
      {/* TODO Task 27: login form + OAuth buttons */}
    </div>
  );
}
