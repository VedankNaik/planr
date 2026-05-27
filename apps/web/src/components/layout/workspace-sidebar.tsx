// ─── Workspace Sidebar ────────────────────────────────────────────────────────
//
// Persistent navigation sidebar for the workspace layout.
//
// Sections (top → bottom):
//   1. Workspace switcher — current workspace name + dropdown to switch
//   2. Main nav — Dashboard, My Issues, Notifications
//   3. Projects list — fetched via TanStack Query (REST)
//   4. Settings shortcut
//   5. User menu — avatar, account link, sign out
//
// Mobile pattern:
//   - Desktop (≥ 1024px): aside sidebar, expand/collapse toggle
//   - Tablet  (768-1023px): aside sidebar auto-collapsed (icon-only)
//   - Mobile  (< 768px): aside hidden, MobileSidebar (Sheet drawer) used instead
//
// Note: shadcn here uses @base-ui/react — use `render` prop, not `asChild`.

import { useMemo } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useDb } from "@/hooks/use-db";
import { useRouter, useRouterState, useNavigate } from "@tanstack/react-router";
import type { AnyRouteMatch } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CheckSquare2,
  Bell,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  LogOut,
  User,
  ChevronDown,
  Check,
  Loader2,
  Menu,
  Bookmark,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useUiStore, uiActions } from "@/stores/ui.store";
import { workspaceActions } from "@/stores/workspace.store";
import { authClient, useSession, signOut } from "@/lib/auth-client";
import { api } from "@/lib/api-client";
import { ROUTES } from "@/lib/routes";
import type { Workspace, Project, SavedView } from "@planr/schemas";

// ─── Props ────────────────────────────────────────────────────────────────────

interface SidebarProps {
  workspaceSlug: string;
}

// ─── Sidebar nav item ─────────────────────────────────────────────────────────

interface NavItemProps {
  to: string;
  params: Record<string, string>;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  collapsed: boolean;
  badge?: number;
  shortcut?: string;
  onClick?: () => void;
}

function SidebarNavItem({
  to,
  params,
  icon: Icon,
  label,
  collapsed,
  badge,
  shortcut,
  onClick,
}: NavItemProps) {
  const linkClass = cn(
    "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm",
    "text-sidebar-foreground/70 transition-colors duration-150",
    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    "data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground data-[status=active]:font-medium",
    collapsed && "justify-center px-2",
  );

  const iconClass = cn("shrink-0", collapsed ? "size-4.5" : "size-4");

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              to={to}
              params={params}
              className={linkClass}
              onClick={onClick}
            />
          }
        >
          <Icon className={iconClass} />
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          <span>{label}</span>
          {shortcut && (
            <kbd
              data-slot="kbd"
              className="ml-1.5 inline-flex h-4 items-center gap-0.5 rounded border border-background/20 bg-background/10 px-1 font-mono text-[10px] text-background/70"
            >
              {shortcut}
            </kbd>
          )}
          {badge != null && badge > 0 && (
            <span className="ml-1.5 rounded-full bg-primary px-1 py-0.5 text-[10px] text-primary-foreground">
              {badge}
            </span>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Link to={to} params={params} className={linkClass} onClick={onClick}>
      <Icon className={iconClass} />
      <span className="flex-1 truncate leading-none">{label}</span>
      {shortcut && (
        <kbd className="ml-auto font-mono text-[10px] text-sidebar-foreground/30">
          {shortcut}
        </kbd>
      )}
      {badge != null && badge > 0 && (
        <span
          className={cn(
            "flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground",
            shortcut ? "ml-1" : "ml-auto",
          )}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}

// ─── Project item ─────────────────────────────────────────────────────────────

interface ProjectItemProps {
  workspaceSlug: string;
  project: Project;
  collapsed: boolean;
  onClick?: () => void;
}

function ProjectItem({
  workspaceSlug,
  project,
  collapsed,
  onClick,
}: ProjectItemProps) {
  const colors = [
    "bg-blue-500",
    "bg-purple-500",
    "bg-green-500",
    "bg-orange-500",
    "bg-pink-500",
    "bg-cyan-500",
    "bg-yellow-500",
    "bg-red-500",
  ];
  const colorIdx =
    project.identifier.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) %
    colors.length;
  const dotColor = colors[colorIdx];

  const linkClass = cn(
    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm",
    "text-sidebar-foreground/70 transition-colors duration-150",
    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    "data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground data-[status=active]:font-medium",
    collapsed && "justify-center px-2",
  );

  const dot = (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded text-[10px] font-bold text-white",
        collapsed ? "size-4.5" : "size-4",
        dotColor,
      )}
    >
      {project.identifier.slice(0, 1)}
    </span>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              to={ROUTES.project}
              params={{ workspaceSlug, projectId: project.id }}
              className={linkClass}
              onClick={onClick}
            />
          }
        >
          {dot}
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={8}>
          <span>{project.name}</span>
          <span className="ml-1 text-muted-foreground">
            ({project.identifier})
          </span>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Link
      to={ROUTES.project}
      params={{ workspaceSlug, projectId: project.id }}
      className={linkClass}
      onClick={onClick}
    >
      {dot}
      <span className="flex-1 truncate leading-none">{project.name}</span>
    </Link>
  );
}

// ─── Saved views section (shown when a project is active) ────────────────────

interface SavedViewsSectionProps {
  workspaceSlug: string;
  projectId: string;
  collapsed: boolean;
  onNavigate?: () => void;
}

function SavedViewsSection({
  workspaceSlug,
  projectId,
  collapsed,
  onNavigate,
}: SavedViewsSectionProps) {
  const navigate = useNavigate();

  const { data: viewsRes } = api.savedViews.list.useQuery(
    ["saved-views", workspaceSlug, projectId],
    { params: { workspaceSlug, projectId } },
  );
  const views: SavedView[] = viewsRes?.status === 200 ? viewsRes.body : [];

  if (views.length === 0) return null;

  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-0.5 mt-0.5">
        {views.slice(0, 3).map((view) => (
          <Tooltip key={view.id}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  className="flex size-7 items-center justify-center rounded-md text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                  onClick={() => {
                    void navigate({
                      to: ROUTES.project,
                      params: { workspaceSlug, projectId },
                      search: view.filters as Record<string, unknown>,
                    });
                    onNavigate?.();
                  }}
                />
              }
            >
              <Bookmark className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={8}>
              {view.name}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    );
  }

  return (
    <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
      {views.map((view) => (
        <button
          key={view.id}
          type="button"
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground text-left"
          onClick={() => {
            void navigate({
              to: ROUTES.project,
              params: { workspaceSlug, projectId },
              search: view.filters as Record<string, unknown>,
            });
            onNavigate?.();
          }}
        >
          <Bookmark className="size-3 shrink-0" />
          <span className="truncate">{view.name}</span>
        </button>
      ))}
    </div>
  );
}

// ─── Sidebar body (shared between desktop aside and mobile Sheet) ─────────────
//
// `collapsed` is always false inside the Sheet (full nav shown on mobile).
// `onNavigate` closes the Sheet when a link is tapped on mobile.

interface SidebarBodyProps {
  workspaceSlug: string;
  collapsed: boolean;
  onNavigate?: () => void;
}

function SidebarBody({
  workspaceSlug,
  collapsed,
  onNavigate,
}: SidebarBodyProps) {
  const { data: projectsRes, isLoading: projectsLoading } =
    api.projects.list.useQuery(["projects", workspaceSlug], {
      params: { workspaceSlug },
    });
  const projects: Project[] =
    projectsRes?.status === 200 ? projectsRes.body : [];

  // Unread notification count from TanStack DB (reactive, real-time via Electric)
  const { collections } = useDb();
  const { data: notificationsRaw } = useLiveQuery(
    () => collections?.notifications ?? null,
    [collections?.notifications],
  );
  const notificationUnreadCount = useMemo(
    () => (notificationsRaw ?? []).filter((n) => !n.read_at).length,
    [notificationsRaw],
  );

  // Detect active project from current route to show saved views beneath it
  const routerState = useRouterState();
  const activeProjectId = useMemo(() => {
    const match = routerState.matches.find(
      (m: AnyRouteMatch) =>
        "projectId" in m.params &&
        typeof (m.params as { projectId?: string }).projectId === "string",
    );
    return match
      ? (match.params as { projectId: string }).projectId
      : undefined;
  }, [routerState.matches]);

  return (
    <ScrollArea className="flex-1">
      <div
        className={cn(
          "flex flex-col gap-0.5 py-2",
          collapsed ? "px-1.5" : "px-2",
        )}
      >
        {/* Expand button (collapsed desktop mode) */}
        {collapsed && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="mb-1 size-7 w-full text-sidebar-foreground/50 hover:text-sidebar-foreground"
                  onClick={uiActions.toggleSidebar}
                  aria-label="Expand sidebar"
                />
              }
            >
              <PanelLeftOpen className="size-4" />
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        )}

        {/* Main navigation */}
        <SidebarNavItem
          to={ROUTES.workspace}
          params={{ workspaceSlug }}
          icon={LayoutDashboard}
          label="Dashboard"
          collapsed={collapsed}
          shortcut="G D"
          onClick={onNavigate}
        />
        <SidebarNavItem
          to={ROUTES.myIssues}
          params={{ workspaceSlug }}
          icon={CheckSquare2}
          label="My Issues"
          collapsed={collapsed}
          shortcut="G I"
          onClick={onNavigate}
        />
        <SidebarNavItem
          to={ROUTES.notifications}
          params={{ workspaceSlug }}
          icon={Bell}
          label="Notifications"
          collapsed={collapsed}
          badge={notificationUnreadCount}
          onClick={onNavigate}
        />

        {/* Projects section */}
        <div className="mt-3">
          {!collapsed ? (
            <div className="mb-0.5 flex items-center justify-between px-2 py-0.5">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Link
                      to={ROUTES.projects}
                      params={{ workspaceSlug }}
                      className="text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/40 transition-colors hover:text-sidebar-foreground/60"
                      onClick={onNavigate}
                    />
                  }
                >
                  <span>Projects</span>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <span>Projects</span>
                  <kbd
                    data-slot="kbd"
                    className="ml-1.5 inline-flex h-4 items-center gap-0.5 rounded border border-background/20 bg-background/10 px-1 font-mono text-[10px] text-background/70"
                  >
                    G P
                  </kbd>
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Link
                      to={ROUTES.projects}
                      params={{ workspaceSlug }}
                      className="rounded p-0.5 text-sidebar-foreground/40 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      aria-label="View all projects"
                      onClick={onNavigate}
                    />
                  }
                >
                  <Plus className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent side="right">View all projects</TooltipContent>
              </Tooltip>
            </div>
          ) : (
            <Separator className="mx-auto mb-1 w-7 bg-sidebar-border" />
          )}

          {projectsLoading ? (
            <div
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5",
                collapsed && "justify-center",
              )}
            >
              <Loader2 className="size-4 animate-spin text-sidebar-foreground/40" />
              {!collapsed && (
                <span className="text-sm text-sidebar-foreground/40">
                  Loading…
                </span>
              )}
            </div>
          ) : projects.length === 0 ? (
            !collapsed && (
              <p className="px-2 py-1.5 text-xs text-sidebar-foreground/40">
                No projects yet
              </p>
            )
          ) : (
            projects.map((project: Project) => (
              <div key={project.id}>
                <ProjectItem
                  workspaceSlug={workspaceSlug}
                  project={project}
                  collapsed={collapsed}
                  onClick={onNavigate}
                />
                {activeProjectId === project.id && (
                  <SavedViewsSection
                    workspaceSlug={workspaceSlug}
                    projectId={project.id}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                )}
              </div>
            ))
          )}
        </div>

        {/* Settings section */}
        <div className="mt-3">
          {!collapsed && (
            <div className="mb-0.5 px-2 py-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
                Workspace
              </span>
            </div>
          )}
          {collapsed && (
            <Separator className="mx-auto mb-1 w-7 bg-sidebar-border" />
          )}
          <SidebarNavItem
            to={ROUTES.settings}
            params={{ workspaceSlug }}
            icon={Settings}
            label="Settings"
            collapsed={collapsed}
            onClick={onNavigate}
          />
        </div>
      </div>
    </ScrollArea>
  );
}

// ─── Workspace header (switcher + optional collapse button) ───────────────────

interface SidebarHeaderProps {
  workspaceSlug: string;
  collapsed: boolean;
  showCollapseToggle?: boolean;
}

function SidebarHeader({
  workspaceSlug,
  collapsed,
  showCollapseToggle = true,
}: SidebarHeaderProps) {
  const { data: workspacesRes } = api.workspaces.list.useQuery(["workspaces"]);
  const workspaces: Workspace[] =
    workspacesRes?.status === 200 ? workspacesRes.body : [];
  const currentWorkspace = workspaces.find(
    (w: Workspace) => w.slug === workspaceSlug,
  );
  const router = useRouter();

  const wsInitials = (currentWorkspace?.name ?? workspaceSlug)
    .slice(0, 2)
    .toUpperCase();

  async function handleSwitchWorkspace(ws: Workspace) {
    if (ws.slug === workspaceSlug) return;
    await authClient.organization.setActive({ organizationId: ws.id });
    workspaceActions.setLastWorkspaceSlug(ws.slug);
    await router.navigate({
      to: ROUTES.workspace,
      params: { workspaceSlug: ws.slug },
    });
  }

  return (
    <div
      className={cn(
        "flex h-12 shrink-0 items-center border-b border-sidebar-border px-2",
        collapsed ? "justify-center" : "justify-between gap-1",
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              className={cn(
                "group flex min-w-0 items-center gap-2 rounded-md p-1.5 text-left text-sm font-medium",
                "text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
                "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring",
                collapsed ? "justify-center" : "flex-1",
              )}
              aria-label="Switch workspace"
            />
          }
        >
          <span
            className={cn(
              "flex shrink-0 items-center justify-center rounded-md bg-primary text-[11px] font-bold text-primary-foreground",
              collapsed ? "size-6" : "size-5",
            )}
          >
            {wsInitials}
          </span>
          {!collapsed && (
            <>
              <span className="flex-1 truncate leading-none">
                {currentWorkspace?.name ?? workspaceSlug}
              </span>
              <ChevronDown className="size-3.5 shrink-0 text-sidebar-foreground/50" />
            </>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side="bottom"
          sideOffset={4}
          className="w-56"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Workspaces
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          {workspaces.map((ws: Workspace) => (
            <DropdownMenuItem
              key={ws.id}
              onSelect={() => void handleSwitchWorkspace(ws)}
              className="gap-2"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-primary text-[10px] font-bold text-primary-foreground">
                {ws.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="flex-1 truncate">{ws.name}</span>
              {ws.slug === workspaceSlug && (
                <Check className="size-3.5 text-muted-foreground" />
              )}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => void router.navigate({ to: ROUTES.onboarding })}
            className="gap-2"
          >
            <Plus className="size-4" />
            <span>Create workspace</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {showCollapseToggle && !collapsed && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 text-sidebar-foreground/50 hover:text-sidebar-foreground"
                onClick={uiActions.toggleSidebar}
                aria-label="Collapse sidebar"
              />
            }
          >
            <PanelLeftClose className="size-4" />
          </TooltipTrigger>
          <TooltipContent side="right">Collapse sidebar</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

// ─── User menu footer ─────────────────────────────────────────────────────────

interface UserMenuProps {
  workspaceSlug: string;
  collapsed: boolean;
}

function UserMenu({ workspaceSlug, collapsed }: UserMenuProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const user = session?.user;

  const userInitials = user?.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "?";

  async function handleSignOut() {
    await signOut();
    await router.navigate({ to: "/login" });
  }

  return (
    <div
      className={cn(
        "shrink-0 border-t border-sidebar-border",
        collapsed ? "p-1.5" : "p-2",
      )}
    >
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              className={cn(
                "group flex w-full min-w-0 items-center gap-2.5 rounded-md p-1.5 text-left text-sm",
                "text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
                "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sidebar-ring",
                collapsed && "justify-center",
              )}
              aria-label="User menu"
            />
          }
        >
          <Avatar className="size-6 shrink-0">
            <AvatarImage src={user?.image ?? undefined} alt={user?.name} />
            <AvatarFallback className="text-[10px]">
              {userInitials}
            </AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium leading-tight">
                {user?.name ?? "Account"}
              </span>
              <span className="truncate text-[11px] text-sidebar-foreground/50 leading-tight">
                {user?.email}
              </span>
            </div>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align={collapsed ? "center" : "start"}
          side="top"
          sideOffset={4}
          className="w-52"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">{user?.name}</span>
                <span className="text-xs text-muted-foreground">
                  {user?.email}
                </span>
              </div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() =>
              void router.navigate({
                to: ROUTES.settings,
                params: { workspaceSlug },
              })
            }
            className="gap-2"
          >
            <User className="size-4" />
            <span>Account settings</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => void handleSignOut()}
            className="gap-2"
            variant="destructive"
          >
            <LogOut className="size-4" />
            <span>Sign out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// ─── Desktop sidebar (hidden on mobile via parent layout) ─────────────────────

export function WorkspaceSidebar({ workspaceSlug }: SidebarProps) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar transition-all duration-200 ease-in-out",
        collapsed ? "w-13" : "w-60",
      )}
    >
      <SidebarHeader workspaceSlug={workspaceSlug} collapsed={collapsed} />
      <SidebarBody workspaceSlug={workspaceSlug} collapsed={collapsed} />
      <UserMenu workspaceSlug={workspaceSlug} collapsed={collapsed} />
    </aside>
  );
}

// ─── Mobile sidebar (Sheet drawer, used by MobileTopBar) ─────────────────────

interface MobileSidebarProps extends SidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileSidebar({
  workspaceSlug,
  open,
  onOpenChange,
}: MobileSidebarProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="w-72 gap-0 p-0 bg-sidebar"
      >
        <SidebarHeader
          workspaceSlug={workspaceSlug}
          collapsed={false}
          showCollapseToggle={false}
        />
        <SidebarBody
          workspaceSlug={workspaceSlug}
          collapsed={false}
          onNavigate={() => onOpenChange(false)}
        />
        <UserMenu workspaceSlug={workspaceSlug} collapsed={false} />
      </SheetContent>
    </Sheet>
  );
}

// ─── Mobile top bar ───────────────────────────────────────────────────────────
//
// Shown only on mobile (< md). Contains hamburger trigger + workspace name.
// Rendered by WorkspaceLayout, not the sidebar itself.

interface MobileTopBarProps extends SidebarProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileTopBar({
  workspaceSlug,
  onOpenChange,
}: MobileTopBarProps) {
  const { data: workspacesRes } = api.workspaces.list.useQuery(["workspaces"]);
  const workspaces: Workspace[] =
    workspacesRes?.status === 200 ? workspacesRes.body : [];
  const currentWorkspace = workspaces.find(
    (w: Workspace) => w.slug === workspaceSlug,
  );

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-border bg-background px-4 md:hidden">
      <Button
        variant="ghost"
        size="icon"
        className="size-8 text-muted-foreground"
        onClick={() => onOpenChange(true)}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </Button>
      <span className="text-sm font-semibold">
        {currentWorkspace?.name ?? workspaceSlug}
      </span>
    </header>
  );
}
