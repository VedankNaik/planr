// ─── BulkActionBar ─────────────────────────────────────────────────────────────
//
// Floating action bar that appears at the bottom-center of the screen when one
// or more issues are selected. Provides bulk: priority change, state change,
// assignee change, add-to-cycle, add-to-module, and delete (with confirmation).

import { useState } from "react";
import { toast } from "sonner";
import {
  ChevronDownIcon,
  Trash2Icon,
  XIcon,
  LayersIcon,
  FlagIcon,
  CircleDotIcon,
  CalendarRangeIcon,
  BoxIcon,
  UserIcon,
} from "lucide-react";

import type { State, Cycle, Module, WorkspaceMember } from "@planr/schemas";
import { api } from "@/lib/api-client";
import {
  selectionActions,
  useSelectionCount,
  useSelectedIssueIds,
} from "@/stores/selection.store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

// ─── Priority options ──────────────────────────────────────────────────────────

const PRIORITY_OPTIONS = [
  { value: "urgent" as const, label: "Urgent", dotClass: "bg-red-500" },
  { value: "high" as const, label: "High", dotClass: "bg-orange-500" },
  { value: "medium" as const, label: "Medium", dotClass: "bg-yellow-500" },
  { value: "low" as const, label: "Low", dotClass: "bg-blue-400" },
  {
    value: "none" as const,
    label: "No priority",
    dotClass: "bg-muted-foreground/40",
  },
] as const;

// ─── Props ─────────────────────────────────────────────────────────────────────

interface BulkActionBarProps {
  workspaceSlug: string;
  projectId: string;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export function BulkActionBar({
  workspaceSlug,
  projectId,
}: BulkActionBarProps) {
  const count = useSelectionCount();
  const selectedIds = useSelectedIssueIds();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // ── API mutations ─────────────────────────────────────────────────────────
  const { mutate: bulkUpdate, isPending: isBulkUpdating } =
    api.issues.bulkUpdate.useMutation();

  const { mutate: deleteIssue } = api.issues.delete.useMutation();

  const { mutate: addToCycle, isPending: isAddingToCycle } =
    api.cycles.addIssues.useMutation();

  const { mutate: addToModule, isPending: isAddingToModule } =
    api.modules.addIssues.useMutation();

  // ── Data queries ──────────────────────────────────────────────────────────
  const { data: statesData } = api.projects.listStates.useQuery(
    ["projects", workspaceSlug, projectId, "states"],
    { params: { workspaceSlug, projectId } },
    { enabled: count > 0 },
  );

  const { data: cyclesData } = api.cycles.list.useQuery(
    ["cycles", workspaceSlug, projectId],
    { params: { workspaceSlug, projectId } },
    { enabled: count > 0 },
  );

  const { data: modulesData } = api.modules.list.useQuery(
    ["modules", workspaceSlug, projectId],
    { params: { workspaceSlug, projectId } },
    { enabled: count > 0 },
  );

  const { data: membersData } = api.workspaces.listMembers.useQuery(
    ["workspaces", workspaceSlug, "members"],
    { params: { slug: workspaceSlug } },
    { enabled: count > 0 },
  );

  const states: State[] = statesData?.status === 200 ? statesData.body : [];
  const cycles: Cycle[] = cyclesData?.status === 200 ? cyclesData.body : [];
  const modules: Module[] = modulesData?.status === 200 ? modulesData.body : [];
  const members: WorkspaceMember[] =
    membersData?.status === 200 ? membersData.body : [];

  // ── Handlers ──────────────────────────────────────────────────────────────

  function handleBulkPriority(
    priority: (typeof PRIORITY_OPTIONS)[number]["value"],
  ) {
    bulkUpdate(
      {
        params: { workspaceSlug, projectId },
        body: { issueIds: selectedIds, update: { priority } },
      },
      {
        onSuccess: () => {
          selectionActions.clearSelection();
          toast.success(
            `Priority updated for ${count} issue${count !== 1 ? "s" : ""}.`,
          );
        },
        onError: () => toast.error("Failed to update priority."),
      },
    );
  }

  function handleBulkState(stateId: string, stateName: string) {
    bulkUpdate(
      {
        params: { workspaceSlug, projectId },
        body: { issueIds: selectedIds, update: { stateId } },
      },
      {
        onSuccess: () => {
          selectionActions.clearSelection();
          toast.success(
            `State set to "${stateName}" for ${count} issue${count !== 1 ? "s" : ""}.`,
          );
        },
        onError: () => toast.error("Failed to update state."),
      },
    );
  }

  function handleAddToCycle(cycleId: string, cycleName: string) {
    addToCycle(
      {
        params: { workspaceSlug, projectId, cycleId },
        body: { issueIds: selectedIds },
      },
      {
        onSuccess: () => {
          selectionActions.clearSelection();
          toast.success(
            `Added ${count} issue${count !== 1 ? "s" : ""} to "${cycleName}".`,
          );
        },
        onError: () => toast.error("Failed to add issues to cycle."),
      },
    );
  }

  function handleAddToModule(moduleId: string, moduleName: string) {
    addToModule(
      {
        params: { workspaceSlug, projectId, moduleId },
        body: { issueIds: selectedIds },
      },
      {
        onSuccess: () => {
          selectionActions.clearSelection();
          toast.success(
            `Added ${count} issue${count !== 1 ? "s" : ""} to "${moduleName}".`,
          );
        },
        onError: () => toast.error("Failed to add issues to module."),
      },
    );
  }

  function handleBulkAssignee(assigneeId: string | null) {
    bulkUpdate(
      {
        params: { workspaceSlug, projectId },
        body: { issueIds: selectedIds, update: { assigneeId } },
      },
      {
        onSuccess: () => {
          selectionActions.clearSelection();
          toast.success(
            assigneeId
              ? `Assignee updated for ${count} issue${count !== 1 ? "s" : ""}.`
              : `Unassigned ${count} issue${count !== 1 ? "s" : ""}.`,
          );
        },
        onError: () => toast.error("Failed to update assignee."),
      },
    );
  }

  async function handleBulkDelete() {
    setIsDeleting(true);
    const results = await Promise.allSettled(
      selectedIds.map(
        (issueId) =>
          new Promise<void>((resolve, reject) => {
            deleteIssue(
              {
                params: { workspaceSlug, projectId, issueId },
                body: undefined,
              },
              { onSuccess: () => resolve(), onError: reject },
            );
          }),
      ),
    );
    setIsDeleting(false);
    setDeleteDialogOpen(false);

    const succeeded = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    selectionActions.clearSelection();

    if (failed === 0) {
      toast.success(`Deleted ${succeeded} issue${succeeded !== 1 ? "s" : ""}.`);
    } else if (succeeded === 0) {
      toast.error("Failed to delete issues.");
    } else {
      toast.warning(`Deleted ${succeeded}, failed ${failed}.`);
    }
  }

  // ── Render: hidden when no selection ─────────────────────────────────────
  if (count === 0) return null;

  const isPending =
    isBulkUpdating || isAddingToCycle || isAddingToModule || isDeleting;

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center",
      )}
      aria-live="polite"
      aria-label="Bulk actions"
    >
      <div
        className={cn(
          "pointer-events-auto flex items-center gap-1 rounded-xl border border-border",
          "bg-popover px-3 py-2 shadow-xl ring-1 ring-foreground/5",
          "text-sm text-popover-foreground",
        )}
      >
        {/* Selection count */}
        <span className="mr-1 select-none font-medium tabular-nums text-foreground">
          {count} selected
        </span>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* ── Change State ─────────────────────────────────────────────── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5"
                disabled={isPending}
              />
            }
          >
            <CircleDotIcon className="size-3.5" />
            State
            <ChevronDownIcon className="size-3 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" sideOffset={8} align="center">
            <DropdownMenuLabel>Change State</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {states.length === 0 ? (
              <DropdownMenuItem disabled>No states found</DropdownMenuItem>
            ) : (
              states.map((state) => (
                <DropdownMenuItem
                  key={state.id}
                  onClick={() => handleBulkState(state.id, state.name)}
                >
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: state.color }}
                    aria-hidden="true"
                  />
                  {state.name}
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* ── Change Priority ───────────────────────────────────────────── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5"
                disabled={isPending}
              />
            }
          >
            <FlagIcon className="size-3.5" />
            Priority
            <ChevronDownIcon className="size-3 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" sideOffset={8} align="center">
            <DropdownMenuLabel>Change Priority</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {PRIORITY_OPTIONS.map((opt) => (
              <DropdownMenuItem
                key={opt.value}
                onClick={() => handleBulkPriority(opt.value)}
              >
                <span
                  className={cn("size-2 shrink-0 rounded-full", opt.dotClass)}
                  aria-hidden="true"
                />
                {opt.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* ── Change Assignee ──────────────────────────────────────────── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5"
                disabled={isPending}
              />
            }
          >
            <UserIcon className="size-3.5" />
            Assignee
            <ChevronDownIcon className="size-3 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" sideOffset={8} align="center">
            <DropdownMenuLabel>Change Assignee</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => handleBulkAssignee(null)}>
              <span className="text-muted-foreground">Unassign</span>
            </DropdownMenuItem>
            {members.length > 0 && <DropdownMenuSeparator />}
            {members.map((member) => (
              <DropdownMenuItem
                key={member.userId}
                onClick={() => handleBulkAssignee(member.userId)}
              >
                <div className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium">
                  {member.userId.slice(0, 1).toUpperCase()}
                </div>
                <span className="truncate font-mono text-xs">
                  {member.userId.slice(0, 8)}
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* ── Add to Cycle ──────────────────────────────────────────────── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5"
                disabled={isPending}
              />
            }
          >
            <CalendarRangeIcon className="size-3.5" />
            Cycle
            <ChevronDownIcon className="size-3 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" sideOffset={8} align="center">
            <DropdownMenuLabel>Add to Cycle</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {cycles.length === 0 ? (
              <DropdownMenuItem disabled>No cycles found</DropdownMenuItem>
            ) : (
              cycles.map((cycle) => (
                <DropdownMenuItem
                  key={cycle.id}
                  onClick={() => handleAddToCycle(cycle.id, cycle.name)}
                >
                  <LayersIcon className="size-3.5 opacity-60" />
                  {cycle.name}
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* ── Add to Module ─────────────────────────────────────────────── */}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5"
                disabled={isPending}
              />
            }
          >
            <BoxIcon className="size-3.5" />
            Module
            <ChevronDownIcon className="size-3 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" sideOffset={8} align="center">
            <DropdownMenuLabel>Add to Module</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {modules.length === 0 ? (
              <DropdownMenuItem disabled>No modules found</DropdownMenuItem>
            ) : (
              modules.map((mod) => (
                <DropdownMenuItem
                  key={mod.id}
                  onClick={() => handleAddToModule(mod.id, mod.name)}
                >
                  <BoxIcon className="size-3.5 opacity-60" />
                  {mod.name}
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* ── Delete ────────────────────────────────────────────────────── */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={isPending}
              />
            }
          >
            <Trash2Icon className="size-3.5" />
            Delete
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Delete {count} issue{count !== 1 ? "s" : ""}?
              </DialogTitle>
              <DialogDescription>
                This will permanently delete {count} selected issue
                {count !== 1 ? "s" : ""}. This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="destructive"
                onClick={handleBulkDelete}
                disabled={isDeleting}
              >
                {isDeleting
                  ? "Deleting…"
                  : `Delete ${count} issue${count !== 1 ? "s" : ""}`}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* ── Clear selection ───────────────────────────────────────────── */}
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => selectionActions.clearSelection()}
          aria-label="Clear selection"
        >
          <XIcon className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
