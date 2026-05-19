import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Auth } from "@/components/auth/auth";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/login")({
  validateSearch: z.object({
    redirect: z.string().optional(),
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();

  return (
    <AuthPageShell>
      <Auth view="signIn" callbackURL={redirect ?? "/"} />
    </AuthPageShell>
  );
}
