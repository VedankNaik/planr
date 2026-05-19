import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/register")({
  component: RegisterPage,
});

function RegisterPage() {
  return (
    <div>
      <h1>Create your account</h1>
      {/* TODO Task 27: registration form + OAuth buttons */}
    </div>
  );
}
