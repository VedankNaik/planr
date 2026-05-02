// ─── Learning: Better Auth Client ──────────────────────────────────────────────
//
// `createAuthClient` from `better-auth/react` wraps the base client with React
// hooks. The base client (`better-auth/client`) is framework-agnostic; the React
// wrapper adds hook integrations like `useSession()`.
//
// For full type safety with a shared server type you'd use:
//   createAuthClient<typeof auth>()
// But since web and api are separate packages (and importing from api would create
// a cross-app dependency), we define AuthSession manually below. It mirrors the
// BA session shape including the Organizations plugin fields.
//
// `organizationClient()` extends the client with org methods:
//   - authClient.organization.setActive({ organizationId })
//   - authClient.organization.create({ name, slug })
//   - authClient.organization.list()
//
// `baseURL` points directly to the NestJS API server (not via the Vite proxy).
// Why? The proxy strips `/api` from paths, so `/api/auth/session` becomes
// `/auth/session` — but NestJS handles `/api/auth/*`. Direct calls work because
// CORS is configured on the API with `credentials: true` and trustedOrigins.

import { organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: import.meta.env.VITE_API_URL,
  basePath: "/api/auth",
  plugins: [organizationClient()],
});

export const { signIn, signUp, signOut, useSession, getSession } = authClient;

// ─── AuthSession Type ─────────────────────────────────────────────────────────
//
// Manually typed to mirror BA's session shape. Used in the router context and
// WorkspaceContext so the auth state is typed across the whole app.
// Fields match packages/db/src/schema/auth.ts + packages/db/src/schema/users.ts.

export interface AuthSession {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image?: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  session: {
    id: string;
    token: string;
    userId: string;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
    // Organizations plugin: which workspace is currently active
    activeOrganizationId?: string | null;
  };
}
