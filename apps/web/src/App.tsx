// ─── App: Bridges BA Session → TanStack Router Context ───────────────────────
//
// Router is created in router.ts (module-level singleton) so it's never
// recreated on re-render. Imported here and passed to RouterProvider.
//
// `App` reads the current BA session via useSession() and passes it into
// RouterProvider's `context` prop on every render. Routes that call
// `context.auth.session` in beforeLoad always see the latest value.

import type { ReactNode } from "react";
import { Link, RouterProvider } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/router-devtools";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/components/auth/auth-provider";
import { router } from "./router";
import { authClient, useSession } from "./lib/auth-client";
import type { AuthSession } from "./lib/auth-client";
import { WorkspaceProvider, useWorkspace } from "./contexts/workspace-context";
import { DatabaseProvider } from "./providers/database-provider";
import { QueryProvider } from "./providers/query-provider";
import { ThemeProvider } from "./providers/theme-provider";

// Bridge: reads workspaceId from WorkspaceContext and feeds it to DatabaseProvider.
// Must be a child of WorkspaceProvider so the context is available.
function DatabaseBridge({ children }: { children: ReactNode }) {
  const { state } = useWorkspace();
  return (
    <DatabaseProvider workspaceId={state.activeOrganizationId}>
      {children}
    </DatabaseProvider>
  );
}

export default function App() {
  const { data: session } = useSession();

  return (
    <ThemeProvider>
      <TooltipProvider>
        <QueryProvider>
          <WorkspaceProvider>
            <DatabaseBridge>
              <AuthProvider
                authClient={authClient}
                navigate={(options) => router.navigate(options)}
                Link={Link}
                basePaths={{ auth: "" }}
                viewPaths={{
                  auth: {
                    signIn: "login",
                    signUp: "register",
                    forgotPassword: "forgot-password",
                    resetPassword: "reset-password",
                    signOut: "sign-out",
                  },
                }}
              >
                <RouterProvider
                  router={router}
                  context={{
                    auth: { session: (session as AuthSession | null) ?? null },
                  }}
                />
                {import.meta.env.DEV && (
                  <TanStackRouterDevtools router={router} />
                )}
              </AuthProvider>
            </DatabaseBridge>
          </WorkspaceProvider>
        </QueryProvider>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}
