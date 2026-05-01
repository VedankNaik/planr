import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Better Auth requires: id, name, email, emailVerified, image, createdAt, updatedAt
// We rename avatarUrl → image to match Better Auth's expected field name.
// Better Auth's Drizzle adapter reads column key names (TypeScript property names),
// so the key must be exactly `image` for BA to map it correctly.
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
