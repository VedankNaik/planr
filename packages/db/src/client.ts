import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// DATABASE_URL must be set in environment
// Format: postgresql://user:password@host:5432/dbname
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const client = postgres(connectionString);

export const db = drizzle(client, { schema });
export type DbClient = typeof db;
export type TransactionClient = Parameters<
  Parameters<DbClient["transaction"]>[0]
>[0];
