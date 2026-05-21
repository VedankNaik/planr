import {
  accounts,
  db,
  organizationInvitations,
  organizationMembers,
  organizations,
  sessions,
  users,
  verifications,
} from "@planr/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins/organization";

// ─── Learning: What is this file? ────────────────────────────────────────────
//
// `betterAuth()` creates the core auth object. It is NOT a NestJS service —
// it's a plain object with:
//   - `auth.handler`: a Web API Request handler (processes all /api/auth/* routes)
//   - `auth.api`: typed methods you call server-side (e.g. getSession, signOut)
//
// We wrap it in a factory function so AuthService (NestJS) can inject config
// values at construction time without coupling this file to NestJS.
//
// ─── Learning: Sessions vs JWTs ──────────────────────────────────────────────
//
// BA defaults to database-backed sessions (not JWTs). This means:
//   - On login:  BA creates a `sessions` row, sets an httpOnly cookie with the token
//   - On request: guard reads the cookie, calls `auth.api.getSession()` which
//     queries the `sessions` table → returns user + session data
//   - On logout: BA deletes the `sessions` row → token is instantly invalid
//
// httpOnly cookies = JS code in the browser CANNOT read the token.
// XSS attacks can't steal sessions. This is why we don't use localStorage JWTs.

export interface AuthConfig {
  secret: string;
  url: string;
  frontendUrl: string;
  googleClientId?: string;
  googleClientSecret?: string;
  githubClientId?: string;
  githubClientSecret?: string;
  isDevelopment: boolean;
  // Email callbacks — injected by AuthService via EmailService
  sendVerificationEmail?: (email: string, url: string) => Promise<void>;
  sendPasswordResetEmail?: (email: string, url: string) => Promise<void>;
  // Logger — injected by AuthService so auth config can log without console
  warn?: (data: Record<string, unknown>, message: string) => void;
}

export function createAuth(config: AuthConfig) {
  return betterAuth({
    // baseURL: the URL of this NestJS server. BA uses it to construct redirect
    // URLs for OAuth flows (e.g. "http://localhost:3000/api/auth/callback/google").
    baseURL: config.url,
    basePath: "/api/auth",
    secret: config.secret,

    // ─── Database Adapter ─────────────────────────────────────────────────────
    // We pass our own Drizzle table definitions so BA reads/writes into OUR
    // tables (the ones in packages/db/schema). BA never creates its own tables —
    // Drizzle Kit migrations manage the schema.
    //
    // Key names in `schema` MUST match BA's expected table names:
    //   user, session, account, verification (core)
    //   organization, member, invitation (organizations plugin)
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
        organization: organizations,
        member: organizationMembers,
        invitation: organizationInvitations,
      },
    }),

    advanced: {
      // Our schema uses UUID columns everywhere. BA checks advanced.database.generateId
      // for the "uuid" string and calls crypto.randomUUID() internally.
      database: {
        generateId: "uuid",
      },

      defaultCookieAttributes: {
        sameSite: "lax",
        // In production, cookies must be Secure (HTTPS only).
        // In dev, we skip this so localhost (HTTP) works.
        secure: !config.isDevelopment,
        httpOnly: true,
      },
    },

    // ─── Email + Password ─────────────────────────────────────────────────────
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      sendResetPassword: async ({ user, url }) => {
        if (config.sendPasswordResetEmail) {
          await config.sendPasswordResetEmail(user.email, url);
        } else {
          config.warn?.(
            { email: user.email, url },
            "Password reset URL (no email provider configured)",
          );
        }
      },
    },

    // ─── Email Verification ───────────────────────────────────────────────────
    // Callbacks wired from AuthService via EmailService.
    // If no callback provided (tests / no API key), we log the URL.
    emailVerification: {
      sendVerificationEmail: async ({ user, url }) => {
        if (config.sendVerificationEmail) {
          await config.sendVerificationEmail(user.email, url);
        } else {
          config.warn?.(
            { email: user.email, url },
            "Verification URL (no email provider configured)",
          );
        }
      },
    },

    // ─── OAuth Providers ──────────────────────────────────────────────────────
    // Google and GitHub OAuth are optional — only enabled when env vars are set.
    // BA handles the full OAuth redirect flow: redirect → callback → session.
    socialProviders: {
      ...(config.googleClientId && config.googleClientSecret
        ? {
            google: {
              clientId: config.googleClientId,
              clientSecret: config.googleClientSecret,
            },
          }
        : {}),
      ...(config.githubClientId && config.githubClientSecret
        ? {
            github: {
              clientId: config.githubClientId,
              clientSecret: config.githubClientSecret,
            },
          }
        : {}),
    },

    // ─── Trusted Origins ──────────────────────────────────────────────────────
    // BA validates the `Origin` header on cookie-setting requests. The frontend
    // URL must be trusted or BA will reject cross-origin auth requests.
    trustedOrigins: [config.frontendUrl],

    // ─── Plugins ──────────────────────────────────────────────────────────────
    plugins: [
      // The Organizations plugin adds:
      //   - API: createOrganization, addMember, removeMember, updateRole, etc.
      //   - Session: activeOrganizationId (which workspace user is currently in)
      //   - Tables: organizations, members, invitations (our BA auth-layer tables)
      //
      // In Planr, a BA "organization" = a workspace. When a user creates a
      // workspace (Task 8), we call BA's organization API to create the org AND
      // insert our own workspaces row with the same UUID (plan, accentColor, etc.).
      organization(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
