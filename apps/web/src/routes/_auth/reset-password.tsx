import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { Auth } from "@/components/auth/auth";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/reset-password")({
  validateSearch: z.object({
    token: z.string().optional(),
    error: z.string().optional(),
  }),
  beforeLoad: ({ search }) => {
    if (!search.token) {
      throw redirect({ to: "/forgot-password" });
    }
  },
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  return (
    <AuthPageShell>
      <Auth view="resetPassword" />
    </AuthPageShell>
  );
}
