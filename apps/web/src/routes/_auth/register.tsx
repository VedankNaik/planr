import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Auth } from "@/components/auth/auth";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/register")({
  validateSearch: z.object({
    redirect: z.string().optional(),
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { redirect } = Route.useSearch();

  return (
    <AuthPageShell>
      <Auth view="signUp" callbackURL={redirect ?? "/"} />
    </AuthPageShell>
  );
}
