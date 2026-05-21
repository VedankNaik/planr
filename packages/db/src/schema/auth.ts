import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users";

// ─── Better Auth Core Tables ──────────────────────────────────────────────────
//
// Better Auth (BA) manages these tables via its Drizzle adapter. We define them
// here so Drizzle Kit can generate migrations — BA itself does NOT run migrations,
// it just uses the Drizzle client to read/write into these tables.
//
// Why UUIDs for all IDs? We configure BA with `generateId: crypto.randomUUID`
// so all BA-generated IDs are UUID format. This keeps FK types consistent with
// our domain tables (which all use uuid primary keys).
//
// `sessions.token` is `text` not `uuid` — it's the opaque value stored in the
// httpOnly cookie. By convention it's kept as text even though it will contain
// a UUID string.

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  // Organizations plugin stores the active workspace/org here so every request
  // can know which workspace context the user is operating in.
  activeOrganizationId: text("active_organization_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// An account links a user to an auth provider (google, github, or "credential"
// for email/password). One user can have multiple accounts (account linking).
export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
  }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
    withTimezone: true,
  }),
  scope: text("scope"),
  password: text("password"), // hashed, only set for email/password accounts
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Short-lived tokens for email verification, password reset, magic links.
export const verifications = pgTable("verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: text("identifier").notNull(), // usually the user's email
  value: text("value").notNull(), // the token/code
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// ─── Better Auth Organizations Plugin Tables ──────────────────────────────────
//
// The Organizations plugin is what gives us multi-workspace support. When a user
// creates a workspace in Planr, we create a BA organization (here) AND a row in
// our own `workspaces` table (Task 8). The two tables share the same UUID so
// they can be joined. BA handles membership/role logic; our workspaces table
// holds business fields (plan, accentColor, etc.).
//
// Why separate tables? BA owns auth-layer concerns (who can access what).
// Our workspaces table owns product-layer concerns (branding, billing plan).

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").unique(),
  logo: text("logo"),
  metadata: text("metadata"), // BA stores arbitrary JSON here as a string
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// BA "member" = who belongs to which organization with what role.
// In our app, this maps to workspace membership. We call the Drizzle variable
// `organizationMembers` and pass it to BA's adapter with key "member".
export const organizationMembers = pgTable("members", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Pending email invitations to join a workspace/organization.
export const organizationInvitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  inviterId: uuid("inviter_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role"),
  status: text("status").notNull().default("pending"), // pending | accepted | rejected | canceled
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Session = typeof sessions.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Verification = typeof verifications.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type OrganizationMember = typeof organizationMembers.$inferSelect;
export type OrganizationInvitation =
  typeof organizationInvitations.$inferSelect;
