// ─── IssueMetadata ─────────────────────────────────────────────────────────────
// Sidebar panel displaying editable issue metadata: state, priority, assignee,
// labels, due date, cycle, module. Each field is a click-to-edit selector.

import { format } from "date-fns";
import { CalendarIcon, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuGroup,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

import type {
  IssueRow,
  StateRow,
  LabelRow,
  WorkspaceMemberRow,
  CycleRow,
  ProjectModuleRow,
} from "@/lib/db";
import type { WorkspaceMemberMap } from "@/hooks/use-workspace-members";
import {
  PRIORITY_CONFIG,
  PRIORITY_ORDER,
} from "@/components/issue-list/issue-list-columns";

// ─── Shared trigger class ──────────────────────────────────────────────────────

const triggerCls = (extra?: string) =>
  cn(
    buttonVariants({ variant: "ghost", size: "sm" }),
    "h-7 gap-1.5 px-2 text-xs font-normal justify-start w-full",
    extra,
  );

// ─── Props ─────────────────────────────────────────────────────────────────────

interface IssueMetadataProps {
  issue: IssueRow;
  states: StateRow[];
  members: WorkspaceMemberRow[];
  memberMap: WorkspaceMemberMap;
  labels: LabelRow[];
  issueLabels: string[]; // label_ids for this issue
  cycles: CycleRow[];
  modules: ProjectModuleRow[];
  cycleId?: string | null;
  moduleId?: string | null;
  onUpdate: (patch: Record<string, unknown>) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function MetaRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-1.5">
      <span className="w-24 shrink-0 text-xs text-muted-foreground pt-1">
        {label}
      </span>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function IssueMetadata({
  issue,
  states,
  members,
  memberMap,
  labels,
  issueLabels,
  cycles,
  modules,
  cycleId,
  moduleId,
  onUpdate,
}: IssueMetadataProps) {
  const currentState = states.find((s) => s.id === issue.state_id);
  const currentAssignee = members.find((m) => m.user_id === issue.assignee_id);
  const getMemberLabel = (userId: string) => {
    const info = memberMap.get(userId);
    return info?.name ?? info?.email ?? userId.slice(0, 8) + "…";
  };
  const currentPriority =
    PRIORITY_CONFIG[issue.priority] ?? PRIORITY_CONFIG.none;
  const assignedLabels = labels.filter((l) => issueLabels.includes(l.id));
  const currentCycle = cycles.find((c) => c.id === cycleId);
  const currentModule = modules.find((m) => m.id === moduleId);

  const dueDate = issue.due_date ? new Date(issue.due_date) : null;

  return (
    <div className="divide-y divide-border/50">
      {/* State */}
      <MetaRow label="Status">
        <DropdownMenu>
          <DropdownMenuTrigger className={triggerCls()}>
            {currentState ? (
              <>
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: currentState.color }}
                />
                {currentState.name}
              </>
            ) : (
              <span className="text-muted-foreground">No status</span>
            )}
            <ChevronDown className="ml-auto size-3 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Status</DropdownMenuLabel>
            </DropdownMenuGroup>
            {states.map((state) => (
              <DropdownMenuItem
                key={state.id}
                onClick={() => onUpdate({ stateId: state.id })}
                className="gap-2"
              >
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: state.color }}
                />
                {state.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </MetaRow>

      {/* Priority */}
      <MetaRow label="Priority">
        <DropdownMenu>
          <DropdownMenuTrigger className={triggerCls()}>
            <span
              className={cn(
                "size-2.5 rounded-full shrink-0",
                currentPriority.dotClass,
              )}
            />
            {currentPriority.label}
            <ChevronDown className="ml-auto size-3 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Priority</DropdownMenuLabel>
            </DropdownMenuGroup>
            {PRIORITY_ORDER.map((value) => (
              <DropdownMenuItem
                key={value}
                onClick={() => onUpdate({ priority: value })}
                className="gap-2"
              >
                <span
                  className={cn(
                    "size-2.5 rounded-full shrink-0",
                    PRIORITY_CONFIG[value].dotClass,
                  )}
                />
                {PRIORITY_CONFIG[value].label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </MetaRow>

      {/* Assignee */}
      <MetaRow label="Assignee">
        <DropdownMenu>
          <DropdownMenuTrigger className={triggerCls("gap-2")}>
            {currentAssignee ? (
              <>
                <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[10px] font-medium uppercase shrink-0">
                  {getMemberLabel(currentAssignee.user_id).charAt(0)}
                </span>
                <span className="truncate">
                  {getMemberLabel(currentAssignee.user_id)}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">Unassigned</span>
            )}
            <ChevronDown className="ml-auto size-3 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Assignee</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuItem onClick={() => onUpdate({ assigneeId: null })}>
              <span className="text-muted-foreground">Unassigned</span>
            </DropdownMenuItem>
            {members.map((m) => (
              <DropdownMenuItem
                key={m.user_id}
                onClick={() => onUpdate({ assigneeId: m.user_id })}
                className="gap-2"
              >
                <span className="flex size-5 items-center justify-center rounded-full bg-muted text-[10px] font-medium uppercase shrink-0">
                  {getMemberLabel(m.user_id).charAt(0)}
                </span>
                <span className="truncate">{getMemberLabel(m.user_id)}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </MetaRow>

      {/* Labels */}
      <MetaRow label="Labels">
        <DropdownMenu>
          <DropdownMenuTrigger
            className={triggerCls("h-auto min-h-7 flex-wrap")}
          >
            {assignedLabels.length > 0 ? (
              assignedLabels.map((label) => (
                <Badge
                  key={label.id}
                  variant="outline"
                  className="gap-1 text-[10px] py-0 px-1.5 h-4"
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: label.color }}
                  />
                  {label.name}
                </Badge>
              ))
            ) : (
              <span className="text-muted-foreground">No labels</span>
            )}
            <ChevronDown className="ml-auto size-3 text-muted-foreground shrink-0" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Labels</DropdownMenuLabel>
            </DropdownMenuGroup>
            {labels.map((label) => {
              const selected = issueLabels.includes(label.id);
              return (
                <DropdownMenuItem
                  key={label.id}
                  onClick={() => {
                    const next = selected
                      ? issueLabels.filter((id) => id !== label.id)
                      : [...issueLabels, label.id];
                    onUpdate({ labelIds: next });
                  }}
                  className="gap-2"
                >
                  <span
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: label.color }}
                  />
                  <span className="flex-1 truncate">{label.name}</span>
                  {selected && <span className="text-primary text-xs">✓</span>}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </MetaRow>

      {/* Due Date */}
      <MetaRow label="Due date">
        <Popover>
          <PopoverTrigger className={triggerCls()}>
            <CalendarIcon className="size-3.5 text-muted-foreground shrink-0" />
            {dueDate ? (
              <span className={cn(dueDate < new Date() && "text-destructive")}>
                {format(dueDate, "MMM d, yyyy")}
              </span>
            ) : (
              <span className="text-muted-foreground">No due date</span>
            )}
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dueDate ?? undefined}
              onSelect={(date) =>
                onUpdate({ dueDate: date ? date.toISOString() : null })
              }
            />
          </PopoverContent>
        </Popover>
      </MetaRow>

      {/* Cycle */}
      {cycles.length > 0 && (
        <MetaRow label="Cycle">
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerCls()}>
              {currentCycle ? (
                <span className="truncate">{currentCycle.name}</span>
              ) : (
                <span className="text-muted-foreground">No cycle</span>
              )}
              <ChevronDown className="ml-auto size-3 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Cycle</DropdownMenuLabel>
              </DropdownMenuGroup>
              {cycles.map((cycle) => (
                <DropdownMenuItem
                  key={cycle.id}
                  onClick={() => onUpdate({ cycleId: cycle.id })}
                >
                  {cycle.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </MetaRow>
      )}

      {/* Module */}
      {modules.length > 0 && (
        <MetaRow label="Module">
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerCls()}>
              {currentModule ? (
                <span className="truncate">{currentModule.name}</span>
              ) : (
                <span className="text-muted-foreground">No module</span>
              )}
              <ChevronDown className="ml-auto size-3 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Module</DropdownMenuLabel>
              </DropdownMenuGroup>
              {modules.map((mod) => (
                <DropdownMenuItem
                  key={mod.id}
                  onClick={() => onUpdate({ moduleId: mod.id })}
                >
                  {mod.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </MetaRow>
      )}
    </div>
  );
}
