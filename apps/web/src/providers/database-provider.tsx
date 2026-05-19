import { useMemo, type ReactNode } from "react";
import { createWorkspaceCollections } from "../lib/db";
import { DatabaseContext } from "../lib/database-context";

interface DatabaseProviderProps {
  workspaceId: string | null | undefined;
  children: ReactNode;
}

export function DatabaseProvider({
  workspaceId,
  children,
}: DatabaseProviderProps) {
  const collections = useMemo(
    () => (workspaceId ? createWorkspaceCollections(workspaceId) : null),
    [workspaceId],
  );

  const value = useMemo(() => ({ collections }), [collections]);

  return <DatabaseContext value={value}>{children}</DatabaseContext>;
}
