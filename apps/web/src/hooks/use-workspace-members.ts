// ─── useWorkspaceMembers ───────────────────────────────────────────────────────
//
// Fetches workspace members (with name/email) from Better Auth's organization
// endpoint and returns a stable Map from userId → { name, email, image }.
//
// Why BA instead of TanStack DB?
//   The Electric-synced `workspace_members` collection only stores `user_id` and
//   `role` — not the user's name or email. Those live in the Better Auth `users`
//   table which is not synced via Electric. The BA organization endpoint joins
//   members with users server-side and returns the full profile.
//
// The result is cached by TanStack Query (staleTime: 5 min) so repeated calls
// across components share the same request.

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { useWorkspace } from "@/contexts/workspace-context";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface WorkspaceMemberInfo {
  name: string;
  email: string;
  image?: string | null;
}

// userId → { name, email, image }
export type WorkspaceMemberMap = Map<string, WorkspaceMemberInfo>;

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useWorkspaceMembers(): WorkspaceMemberMap {
  const { state } = useWorkspace();
  const organizationId = state.activeOrganizationId ?? null;

  const { data } = useQuery({
    queryKey: ["workspace-members", organizationId],
    queryFn: async () => {
      const result = await authClient.organization.listMembers({
        query: { organizationId: organizationId! },
      });
      // BA client returns { data, error } — unwrap safely
      return result.data?.members ?? [];
    },
    enabled: !!organizationId,
    staleTime: 5 * 60 * 1000, // 5 minutes — names rarely change
  });

  // Build Map once per fetch — memoised so the reference is stable between renders
  const memberMap = useMemo<WorkspaceMemberMap>(
    () =>
      new Map(
        (data ?? []).map((m) => [
          m.userId,
          {
            name: m.user.name,
            email: m.user.email,
            image: m.user.image ?? null,
          },
        ]),
      ),
    [data],
  );

  return memberMap;
}
