// ─── ts-rest Query Client ─────────────────────────────────────────────────────
//
// `initQueryClient` wraps the full appContract with TanStack Query hooks.
// Every contracted endpoint becomes a typed hook:
//   api.issues.list.useQuery({ params: { workspaceId } })
//   api.issues.create.useMutation()
//
// `credentials: "include"` sends the httpOnly session cookie cross-origin so
// the NestJS AuthGuard can validate the session on every request.
//
// Do NOT use raw fetch() or plain useQuery() for contracted endpoints.
// Convention: REST-only data (audit logs, billing, AI) → this client.
//             Electric-synced data (issues, projects, etc.) → TanStack DB.

// Hook usage:      api.workspaces.list.useQuery(queryKey, args)
// Loader usage:    api.workspaces.list.fetchQuery(queryClient, queryKey, args)
//                  (pass queryClient explicitly — no React context needed)

import { initQueryClient } from "@ts-rest/react-query";
import { appContract } from "@planr/contracts";

export const api = initQueryClient(appContract, {
  baseUrl: import.meta.env.VITE_API_URL,
  baseHeaders: {},
  credentials: "include",
  jsonQuery: false,
});
