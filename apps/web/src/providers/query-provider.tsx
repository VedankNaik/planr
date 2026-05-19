// ─── QueryProvider ────────────────────────────────────────────────────────────
//
// Wraps the app with TanStack Query's QueryClientProvider.
//
// Global error handling:
//   401 → redirect to /login (session expired or never set)
//   500 → log to console (Sentry wired in Task 41)
//
// staleTime: 30s — most REST-only data (webhooks, audit logs, billing) doesn't
// change frequently. Electric-synced data bypasses Query entirely.
//
// retry: on 401/403 retrying is pointless (auth failure, not transient).
// Retry up to 3x for all other errors.

import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { router } from "../router";

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof Response || (error as { status?: number }).status) {
    const status = (error as { status: number }).status;
    if (status === 401 || status === 403) return false;
  }
  return failureCount < 3;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      gcTime: 1000 * 60 * 5,
      retry: shouldRetry,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: false,
    },
  },
});

// Global 401 handler — redirect to login when session expires mid-session.
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.action.error as { status?: number } | null;
    if (error?.status === 401) {
      router.navigate({
        to: "/login",
        search: { redirect: window.location.href },
        replace: true,
      });
    }
  }
});

export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
