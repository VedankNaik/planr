// ─── CreateIssueModal ─────────────────────────────────────────────────────────
//
// Modal dialog for creating a new issue. Triggered by the `C` keyboard shortcut
// when the user is in a project context (projectId present in URL).
//
// Shows a minimal form: title (required) + optional priority. The first project
// state is used as the default stateId (matches existing patterns in the app).

import { use, useMemo, useState } from "react";
import { useParams } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { toast } from "sonner";

import { useUiStore, uiActions } from "@/stores/ui.store";
import { useWorkspace } from "@/contexts/workspace-context";
import { useSession } from "@/lib/auth-client";
import { DatabaseContext } from "@/lib/database-context";
import { createProjectCollections, type StateRow } from "@/lib/db";
import { api } from "@/lib/api-client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ─── Component ────────────────────────────────────────────────────────────────

export function CreateIssueModal() {
  const activeModal = useUiStore((s) => s.activeModal);
  const open = activeModal === "create-issue";

  const { projectId, workspaceSlug } = useParams({ strict: false }) as {
    projectId?: string;
    workspaceSlug?: string;
  };

  if (!open || !projectId || !workspaceSlug) return null;

  return (
    <CreateIssueModalInner
      open={open}
      projectId={projectId}
      workspaceSlug={workspaceSlug}
    />
  );
}

// ─── Inner (rendered only when projectId is available) ───────────────────────

interface CreateIssueModalInnerProps {
  open: boolean;
  projectId: string;
  workspaceSlug: string;
}

function CreateIssueModalInner({
  open,
  projectId,
  workspaceSlug,
}: CreateIssueModalInnerProps) {
  const dbCtx = use(DatabaseContext);
  const { state: workspaceState } = useWorkspace();
  const { data: session } = useSession();
  const workspaceId = workspaceState.activeOrganizationId;
  const userId = session?.user.id;

  const [title, setTitle] = useState("");

  const projectCollections = useMemo(() => {
    if (!workspaceId || !userId) return null;
    return createProjectCollections(projectId, workspaceId, userId);
  }, [projectId, workspaceId, userId]);

  const { data: statesRaw } = useLiveQuery(
    () => projectCollections?.states ?? null,
    [projectCollections?.states],
  );

  const defaultStateId = useMemo<string | undefined>(() => {
    const states = [...((statesRaw ?? []) as StateRow[])].sort(
      (a, b) => a.position - b.position,
    );
    return states[0]?.id;
  }, [statesRaw]);

  const { mutate: createIssue, isPending } = api.issues.create.useMutation();

  function handleClose() {
    uiActions.closeModal();
    setTitle("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !defaultStateId) return;

    createIssue(
      {
        params: { workspaceSlug, projectId },
        body: { title: trimmed, stateId: defaultStateId },
      },
      {
        onSuccess: () => {
          toast.success("Issue created.");
          handleClose();
        },
        onError: () => toast.error("Failed to create issue."),
      },
    );
  }

  // Suppress TS unused warning — dbCtx used implicitly via projectCollections
  void dbCtx;

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle>Create Issue</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
          <Input
            autoFocus
            placeholder="Issue title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isPending}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!title.trim() || !defaultStateId || isPending}
            >
              {isPending ? "Creating…" : "Create Issue"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
