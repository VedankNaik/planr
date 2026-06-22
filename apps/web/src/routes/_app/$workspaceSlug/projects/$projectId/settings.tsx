// ─── Project Settings Page ────────────────────────────────────────────────────
//
// Sections: General (name, description, status), States management (CRUD with
// color + type), Members list (read-only), Danger Zone (delete project).
//
// Project data fetched via REST. States and members also via REST (project-scoped
// endpoints). Uses same patterns as workspace settings pages.

import { useState, useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Settings,
  Trash2,
  Plus,
  Circle,
  GripVertical,
} from "lucide-react";

import { api } from "@/lib/api-client";
import { useWorkspaceMembers } from "@/hooks/use-workspace-members";
import { ROUTES } from "@/lib/routes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { State, StateType, ProjectMember } from "@planr/schemas";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/settings",
)({
  component: ProjectSettingsPage,
});

// ─── Constants ───────────────────────────────────────────────────────────────

const STATE_TYPE_LABELS: Record<StateType, string> = {
  backlog: "Backlog",
  unstarted: "Unstarted",
  started: "Started",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATE_TYPE_ORDER: StateType[] = [
  "backlog",
  "unstarted",
  "started",
  "completed",
  "cancelled",
];

const PROJECT_STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "archived", label: "Archived" },
] as const;

const DEFAULT_STATE_COLORS = [
  "#6b7280",
  "#f59e0b",
  "#3b82f6",
  "#10b981",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
];

// ─── Loading skeleton ────────────────────────────────────────────────────────

function SettingsSkeleton() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <Skeleton className="h-8 w-24" />
      <Skeleton className="h-7 w-48" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-8 w-28" />
      </div>
      <Skeleton className="h-px w-full" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={`state-skel-${
              // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton
              i
            }`}
            className="h-10 w-full"
          />
        ))}
      </div>
    </main>
  );
}

// ─── Delete project dialog ───────────────────────────────────────────────────

function DeleteProjectDialog({
  open,
  onOpenChange,
  projectName,
  projectId,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  projectId: string;
  workspaceSlug: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmText, setConfirmText] = useState("");
  const deleteProject = api.projects.delete.useMutation();
  const isDeleting = deleteProject.isPending;
  const canConfirm = confirmText === projectName;

  async function handleDelete() {
    if (!canConfirm) return;
    try {
      const result = await deleteProject.mutateAsync({
        params: { workspaceSlug, projectId },
        body: undefined,
      });
      if (result.status === 204) {
        toast.success("Project deleted");
        void queryClient.invalidateQueries({ queryKey: ["projects"] });
        void navigate({ to: ROUTES.projects, params: { workspaceSlug } });
      } else {
        toast.error("Failed to delete project");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) setConfirmText("");
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete project</DialogTitle>
          <DialogDescription>
            This action is permanent. All issues, cycles, and modules in this
            project will be deleted.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm-delete-project">
            Type <span className="font-semibold">{projectName}</span> to confirm
          </Label>
          <Input
            id="confirm-delete-project"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={projectName}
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
            {isDeleting ? "Deleting..." : "Delete project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Create state dialog ─────────────────────────────────────────────────────

function CreateStateDialog({
  open,
  onOpenChange,
  workspaceSlug,
  projectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceSlug: string;
  projectId: string;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [color, setColor] = useState(DEFAULT_STATE_COLORS[0]);
  const [type, setType] = useState<StateType>("unstarted");
  const createState = api.projects.createState.useMutation();
  const isCreating = createState.isPending;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("State name is required");
      return;
    }

    try {
      const result = await createState.mutateAsync({
        params: { workspaceSlug, projectId },
        body: { name: trimmed, color, type },
      });
      if (result.status === 201) {
        toast.success("State created");
        void queryClient.invalidateQueries({
          queryKey: ["project-states", projectId],
        });
        setName("");
        setColor(DEFAULT_STATE_COLORS[0]);
        setType("unstarted");
        onOpenChange(false);
      }
    } catch {
      toast.error("Failed to create state");
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setName("");
      setColor(DEFAULT_STATE_COLORS[0]);
      setType("unstarted");
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create state</DialogTitle>
          <DialogDescription>
            Add a new workflow state to this project.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="state-name">Name</Label>
            <Input
              id="state-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. In Review"
              maxLength={50}
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="state-type">Type</Label>
            <Select
              value={type}
              onValueChange={(value) => {
                if (value) setType(value as StateType);
              }}
            >
              <SelectTrigger id="state-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATE_TYPE_ORDER.map((t) => (
                  <SelectItem key={t} value={t}>
                    {STATE_TYPE_LABELS[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Color</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-8 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
              />
              <div className="flex gap-1">
                {DEFAULT_STATE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={cn(
                      "size-6 rounded-full border-2 transition-all",
                      color === c
                        ? "border-foreground scale-110"
                        : "border-transparent",
                    )}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={!name.trim() || isCreating}>
              {isCreating && <Spinner data-icon="inline-start" />}
              {isCreating ? "Creating..." : "Create state"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── State row ───────────────────────────────────────────────────────────────

function StateRow({
  state,
  workspaceSlug,
  projectId,
}: {
  state: State;
  workspaceSlug: string;
  projectId: string;
}) {
  const queryClient = useQueryClient();
  const [isDeleting, setIsDeleting] = useState(false);
  const deleteState = api.projects.deleteState.useMutation();

  async function handleDelete() {
    setIsDeleting(true);
    try {
      const result = await deleteState.mutateAsync({
        params: { workspaceSlug, projectId, stateId: state.id },
        body: undefined,
      });
      if (result.status === 204) {
        toast.success(`State "${state.name}" deleted`);
        void queryClient.invalidateQueries({
          queryKey: ["project-states", projectId],
        });
      } else {
        toast.error("Failed to delete state");
      }
    } catch {
      toast.error("Cannot delete this state — it may be in use");
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-md border border-border px-3 py-2.5">
      <GripVertical className="size-3.5 shrink-0 text-muted-foreground/40" />
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ backgroundColor: state.color }}
      />
      <span className="min-w-0 flex-1 text-sm font-medium">{state.name}</span>
      <Badge variant="outline" className="shrink-0 text-xs capitalize">
        {STATE_TYPE_LABELS[state.type as StateType] ?? state.type}
      </Badge>
      {state.isDefault && (
        <Badge variant="secondary" className="shrink-0 text-xs">
          Default
        </Badge>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="size-7 shrink-0 p-0 text-muted-foreground hover:text-destructive"
        disabled={state.isDefault || isDeleting}
        onClick={handleDelete}
        title={state.isDefault ? "Cannot delete default state" : "Delete state"}
      >
        {isDeleting ? (
          <Spinner className="size-3.5" />
        ) : (
          <Trash2 className="size-3.5" />
        )}
      </Button>
    </div>
  );
}

// ─── Member row ──────────────────────────────────────────────────────────────

function MemberRow({
  userId,
  role,
  memberMap,
}: {
  userId: string;
  role: string;
  memberMap: ReturnType<typeof useWorkspaceMembers>;
}) {
  const member = memberMap.get(userId);
  const displayName = member?.name ?? userId.slice(0, 8);
  const displayEmail = member?.email ?? "";

  return (
    <div className="flex items-center gap-3 px-1 py-2">
      <Avatar size="sm">
        {member?.image && <AvatarImage src={member.image} />}
        <AvatarFallback>{displayName.charAt(0).toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{displayName}</p>
        {displayEmail && (
          <p className="truncate text-xs text-muted-foreground">
            {displayEmail}
          </p>
        )}
      </div>
      <Badge variant="outline" className="shrink-0 capitalize">
        {role}
      </Badge>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ProjectSettingsPage() {
  const { projectId, workspaceSlug } = Route.useParams();
  const queryClient = useQueryClient();
  const memberMap = useWorkspaceMembers();

  // ─── Fetch project ────────────────────────────────────────────────────
  const { data: projectRes, isLoading: projectLoading } =
    api.projects.get.useQuery(["project", projectId], {
      params: { workspaceSlug, projectId },
    });
  const project = projectRes?.status === 200 ? projectRes.body : null;

  // ─── Fetch states ─────────────────────────────────────────────────────
  const { data: statesRes, isLoading: statesLoading } =
    api.projects.listStates.useQuery(["project-states", projectId], {
      params: { workspaceSlug, projectId },
    });
  // ─── Fetch members ────────────────────────────────────────────────────
  const { data: membersRes, isLoading: membersLoading } =
    api.projects.listMembers.useQuery(["project-members", projectId], {
      params: { workspaceSlug, projectId },
    });
  const members: ProjectMember[] =
    membersRes?.status === 200 ? membersRes.body : [];

  // ─── Local form state ─────────────────────────────────────────────────
  const [name, setName] = useState<string | null>(null);
  const [description, setDescription] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [createStateOpen, setCreateStateOpen] = useState(false);

  const updateProject = api.projects.update.useMutation();

  const displayName = name ?? project?.name ?? "";
  const displayDescription = description ?? project?.description ?? "";
  const displayStatus = status ?? project?.status ?? "active";

  const hasChanges =
    (name !== null && name !== project?.name) ||
    (description !== null && description !== (project?.description ?? "")) ||
    (status !== null && status !== project?.status);

  const isSaving = updateProject.isPending;

  // ─── Sort states by type order, then position ─────────────────────────
  const sortedStates = useMemo(() => {
    const states: State[] = statesRes?.status === 200 ? statesRes.body : [];
    return [...states].sort((a, b) => {
      const aTypeIdx = STATE_TYPE_ORDER.indexOf(a.type as StateType);
      const bTypeIdx = STATE_TYPE_ORDER.indexOf(b.type as StateType);
      if (aTypeIdx !== bTypeIdx) return aTypeIdx - bTypeIdx;
      return a.position - b.position;
    });
  }, [statesRes]);

  // ─── Save handler ─────────────────────────────────────────────────────
  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!hasChanges) return;

    const body: Record<string, string | null | undefined> = {};
    if (name !== null) {
      const trimmed = name.trim();
      if (!trimmed) {
        toast.error("Project name cannot be empty");
        return;
      }
      body.name = trimmed;
    }
    if (description !== null) {
      body.description = description.trim() || null;
    }
    if (status !== null) {
      body.status = status;
    }

    try {
      const result = await updateProject.mutateAsync({
        params: { workspaceSlug, projectId },
        body,
      });
      if (result.status === 200) {
        toast.success("Project updated");
        setName(null);
        setDescription(null);
        setStatus(null);
        void queryClient.invalidateQueries({
          queryKey: ["project", projectId],
        });
        void queryClient.invalidateQueries({ queryKey: ["projects"] });
      } else {
        toast.error("Failed to update project");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  // ─── Loading ──────────────────────────────────────────────────────────
  if (projectLoading) {
    return <SettingsSkeleton />;
  }

  if (!project) {
    return (
      <main className="flex flex-col items-center justify-center gap-4 p-6 py-24 text-center">
        <Settings className="size-12 text-muted-foreground/25" />
        <p className="font-medium text-foreground">Project not found</p>
        <p className="text-sm text-muted-foreground">
          The project could not be loaded.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      {/* Back link */}
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 w-fit"
        render={
          <Link to={ROUTES.project} params={{ workspaceSlug, projectId }} />
        }
      >
        <ArrowLeft className="mr-1.5 size-3.5" />
        Back to project
      </Button>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Project Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage settings for{" "}
          <span className="font-medium text-foreground">{project.name}</span>
        </p>
      </div>

      {/* ── General section ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium">General</h2>
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="project-name">Name</Label>
            <Input
              id="project-name"
              value={displayName}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="Project name"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              value={displayDescription}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              placeholder="Brief project description"
              rows={3}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="project-status">Status</Label>
            <Select
              value={displayStatus}
              onValueChange={(value) => {
                if (value) setStatus(value);
              }}
            >
              <SelectTrigger id="project-status" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Button type="submit" size="sm" disabled={!hasChanges || isSaving}>
              {isSaving && <Spinner data-icon="inline-start" />}
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </section>

      <Separator />

      {/* ── Project info ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium">Project Info</h2>
        <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <span className="text-muted-foreground">Identifier</span>
          <span className="font-mono">{project.identifier}</span>
          <span className="text-muted-foreground">Status</span>
          <span>
            <Badge variant="secondary" className="capitalize">
              {project.status}
            </Badge>
          </span>
        </div>
      </section>

      <Separator />

      {/* ── States section ── */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-medium">Workflow States</h2>
            <p className="text-sm text-muted-foreground">
              Define the workflow states for issues in this project
            </p>
          </div>
          <Button size="sm" onClick={() => setCreateStateOpen(true)}>
            <Plus className="mr-1.5 size-3.5" />
            Add state
          </Button>
        </div>

        {statesLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton
                key={`state-loading-${
                  // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton
                  i
                }`}
                className="h-10 w-full"
              />
            ))}
          </div>
        ) : sortedStates.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-8 text-center">
            <Circle className="size-8 text-muted-foreground/25" />
            <p className="text-sm text-muted-foreground">
              No states defined yet
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {/* Group by type */}
            {STATE_TYPE_ORDER.map((type) => {
              const typeStates = sortedStates.filter((s) => s.type === type);
              if (typeStates.length === 0) return null;
              return (
                <div key={type} className="space-y-1">
                  <p className="px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {STATE_TYPE_LABELS[type]}
                  </p>
                  {typeStates.map((state) => (
                    <StateRow
                      key={state.id}
                      state={state}
                      workspaceSlug={workspaceSlug}
                      projectId={projectId}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Separator />

      {/* ── Members section ── */}
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-medium">Members</h2>
          <p className="text-sm text-muted-foreground">
            People who have access to this project
          </p>
        </div>

        {membersLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={`member-loading-${
                  // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton
                  i
                }`}
                className="flex items-center gap-3 py-2"
              >
                <Skeleton className="size-8 rounded-full" />
                <div className="flex-1 space-y-1">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-48" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No members added to this project.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {members.map((m) => (
              <MemberRow
                key={m.id}
                userId={m.userId}
                role={m.role}
                memberMap={memberMap}
              />
            ))}
          </div>
        )}
      </section>

      <Separator />

      {/* ── Danger zone ── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-medium text-destructive">Danger Zone</h2>
        <Card className="border-destructive/30 ring-destructive/20">
          <CardHeader>
            <CardTitle className="text-sm">Delete this project</CardTitle>
            <CardDescription>
              Permanently remove this project, all its issues, cycles, modules,
              and data. This action cannot be undone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 data-icon="inline-start" />
              Delete project
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Dialogs */}
      <DeleteProjectDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        projectName={project.name}
        projectId={projectId}
        workspaceSlug={workspaceSlug}
      />

      <CreateStateDialog
        open={createStateOpen}
        onOpenChange={setCreateStateOpen}
        workspaceSlug={workspaceSlug}
        projectId={projectId}
      />
    </main>
  );
}
