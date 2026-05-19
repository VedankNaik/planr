import { createFileRoute } from "@tanstack/react-router";
import { Auth } from "@/components/auth/auth";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/forgot-password")({
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  return (
    <AuthPageShell>
      <Auth view="forgotPassword" />
    </AuthPageShell>
  );
}
