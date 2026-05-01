import { config } from "dotenv";
import { resolve } from "node:path";
import type { Config } from "drizzle-kit";

// Load .env from repo root (two levels up from packages/db)
config({ path: resolve(__dirname, "../../.env") });

export default {
  schema: "./src/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;
