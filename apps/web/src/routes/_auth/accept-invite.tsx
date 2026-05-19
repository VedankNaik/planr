import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/_auth/accept-invite")({
  validateSearch: z.object({
    token: z.string(),
  }),
  component: AcceptInvitePage,
});

function AcceptInvitePage() {
  const { token } = Route.useSearch();
  void token;
  return (
    <div>
      <h1>Accept Workspace Invite</h1>
      {/* TODO Task 27: validate token, create account or link existing */}
    </div>
  );
}
