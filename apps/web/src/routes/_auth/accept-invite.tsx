import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { AuthPageShell } from "@/components/auth/auth-page-shell";

export const Route = createFileRoute("/_auth/accept-invite")({
  validateSearch: z.object({
    token: z.string(),
  }),
  component: AcceptInvitePage,
});

function AcceptInvitePage() {
  const { token } = Route.useSearch();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    setIsLoading(true);
    setError(null);

    const result = await authClient.organization.acceptInvitation({
      invitationId: token,
    });

    if (result.error) {
      setError(result.error.message ?? "Failed to accept invitation.");
      setIsLoading(false);
      return;
    }

    const slug = result.data?.organization?.slug;
    await router.navigate({ to: slug ? `/${slug}` : "/" });
  }

  return (
    <AuthPageShell>
      <Card className="w-full">
        <CardHeader>
          <CardTitle>You've been invited</CardTitle>
          <CardDescription>
            Accept the invitation to join the workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button
            onClick={handleAccept}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? "Accepting…" : "Accept invitation"}
          </Button>
        </CardContent>
      </Card>
    </AuthPageShell>
  );
}
