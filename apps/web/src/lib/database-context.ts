import { createContext } from "react";
import type { WorkspaceCollections } from "./db";

export interface DatabaseContextValue {
  collections: WorkspaceCollections | null;
}

export const DatabaseContext = createContext<DatabaseContextValue | null>(null);
