import { use } from "react";
import {
  DatabaseContext,
  type DatabaseContextValue,
} from "../lib/database-context";

export function useDb(): DatabaseContextValue {
  const ctx = use(DatabaseContext);
  if (!ctx) {
    throw new Error("useDb must be used within DatabaseProvider");
  }
  return ctx;
}
