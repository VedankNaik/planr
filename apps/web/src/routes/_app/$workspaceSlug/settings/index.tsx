// Workspace general settings — name, accent color, info, danger zone.

import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { Settings, Trash2 } from "lucide-react";

import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/")({
  component: WorkspaceGeneralSettingsPage,
});

// ─── Loading skeleton ────────────────────────────────────────────────────────

function SettingsSkeleton() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-48" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-28" />
      </div>
      <Skeleton className="h-px w-full" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-20" />
      </div>
      <Skeleton className="h-px w-full" />
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-56" />
        <Skeleton className="h-4 w-40" />
      </div>
    </main>
  );
}

// ─── Delete confirmation dialog ──────────────────────────────────────────────

function DeleteWorkspaceDialog({
  open,
  onOpenChange,
  workspaceName,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceName: string;
  workspaceSlug: string;
}) {
  const navigate = useNavigate();
  const [confirmText, setConfirmText] = useState("");
  const deleteWorkspace = api.workspaces.delete.useMutation();
  const isDeleting = deleteWorkspace.isPending;

  const canConfirm = confirmText === workspaceName;

  async function handleDelete() {
    if (!canConfirm) return;
    try {
      const result = await deleteWorkspace.mutateAsync({
        params: { slug: workspaceSlug },
        body: undefined,
      });
      if (result.status === 204) {
        toast.success("Workspace deleted");
        void navigate({ to: "/" });
      } else {
        toast.error("Failed to delete workspace");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setConfirmText("");
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete workspace</DialogTitle>
          <DialogDescription>
            This action is permanent and cannot be undone. All projects, issues,
            and data will be lost.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm-delete">
            Type <span className="font-semibold">{workspaceName}</span> to
            confirm
          </Label>
          <Input
            id="confirm-delete"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={workspaceName}
            autoComplete="off"
          />
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={!canConfirm || isDeleting}
            onClick={handleDelete}
          >
            {isDeleting && <Spinner data-icon="inline-start" />}
            {isDeleting ? "Deleting..." : "Delete workspace"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function WorkspaceGeneralSettingsPage() {
  const { workspaceSlug } = Route.useParams();
  const queryClient = useQueryClient();

  const { data, isLoading } = api.workspaces.getBySlug.useQuery(
    ["workspace", workspaceSlug],
    { params: { slug: workspaceSlug } },
  );

  const updateWorkspace = api.workspaces.update.useMutation();

  // Local form state
  const [name, setName] = useState<string | null>(null);
  const [accentColor, setAccentColor] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const workspace = data?.status === 200 ? data.body : null;

  // Derive display values: local edits take precedence over server data
  const displayName = name ?? workspace?.name ?? "";
  const displayAccentColor = accentColor ?? workspace?.accentColor ?? "#6366f1";

  const nameChanged = name !== null && name !== workspace?.name;
  const isSavingName = updateWorkspace.isPending;

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!nameChanged || !name) return;

    const trimmed = name.trim();
    if (trimmed.length === 0) {
      toast.error("Workspace name cannot be empty");
      return;
    }

    try {
      const result = await updateWorkspace.mutateAsync({
        params: { slug: workspaceSlug },
        body: { name: trimmed },
      });
      if (result.status === 200) {
        toast.success("Workspace name updated");
        setName(null);
        void queryClient.invalidateQueries({
          queryKey: ["workspace", workspaceSlug],
        });
      } else {
        toast.error("Failed to update workspace name");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  async function handleAccentColorChange(newColor: string) {
    setAccentColor(newColor);

    try {
      const result = await updateWorkspace.mutateAsync({
        params: { slug: workspaceSlug },
        body: { accentColor: newColor },
      });
      if (result.status === 200) {
        void queryClient.invalidateQueries({
          queryKey: ["workspace", workspaceSlug],
        });
      }
    } catch {
      // Silently fail — the color picker gives immediate visual feedback
    }
  }

  if (isLoading) {
    return <SettingsSkeleton />;
  }

  if (!workspace) {
    return (
      <main className="flex flex-col items-center justify-center gap-4 p-6 py-24 text-center">
        <Settings className="h-12 w-12 text-muted-foreground/25" />
        <p className="font-medium text-foreground">Workspace not found</p>
        <p className="text-sm text-muted-foreground">
          The workspace could not be loaded.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">General Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your workspace configuration
        </p>
      </div>

      {/* ── General section ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium">General</h2>
        <form onSubmit={handleSaveName} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="workspace-name">Workspace name</Label>
            <Input
              id="workspace-name"
              value={displayName}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="My Workspace"
            />
          </div>
          <div>
            <Button
              type="submit"
              size="sm"
              disabled={!nameChanged || isSavingName}
            >
              {isSavingName && <Spinner data-icon="inline-start" />}
              {isSavingName ? "Saving..." : "Save"}
            </Button>
          </div>
        </form>
      </section>

      <Separator />

      {/* ── Appearance section ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium">Appearance</h2>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="accent-color">Accent color</Label>
          <div className="flex items-center gap-3">
            <input
              id="accent-color"
              type="color"
              value={displayAccentColor}
              onChange={(e) => handleAccentColorChange(e.target.value)}
              className="h-8 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
            />
            <span className="font-mono text-sm text-muted-foreground">
              {displayAccentColor}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Used for branding elements throughout the workspace
          </p>
        </div>
      </section>

      <Separator />

      {/* ── Logo section ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium">Logo</h2>
        <div className="flex items-center gap-4">
          {workspace.logoUrl ? (
            <img
              src={workspace.logoUrl}
              alt={`${workspace.name} logo`}
              className="h-12 w-12 rounded-lg object-cover ring-1 ring-foreground/10"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-lg font-semibold text-primary ring-1 ring-foreground/10">
              {workspace.name.charAt(0).toUpperCase()}
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            Workspace logo can be updated from the file settings.
          </p>
        </div>
      </section>

      <Separator />

      {/* ── Info section ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium">Workspace Info</h2>
        <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <span className="text-muted-foreground">Slug</span>
          <span className="font-mono">{workspace.slug}</span>

          <span className="text-muted-foreground">Plan</span>
          <span>
            <Badge variant="secondary" className="capitalize">
              {workspace.plan}
            </Badge>
          </span>

          <span className="text-muted-foreground">Created</span>
          <span>{format(new Date(workspace.createdAt), "MMM d, yyyy")}</span>
        </div>
      </section>

      <Separator />

      {/* ── Danger zone ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium text-destructive">Danger Zone</h2>
        <Card className="border-destructive/30 ring-destructive/20">
          <CardHeader>
            <CardTitle className="text-sm">Delete this workspace</CardTitle>
            <CardDescription>
              Permanently remove this workspace, all its projects, issues, and
              data. This action cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 data-icon="inline-start" />
              Delete workspace
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Delete confirmation dialog */}
      <DeleteWorkspaceDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        workspaceName={workspace.name}
        workspaceSlug={workspaceSlug}
      />
    </main>
  );
}
