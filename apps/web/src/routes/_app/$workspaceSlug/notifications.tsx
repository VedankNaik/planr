// ─── Notifications Inbox ──────────────────────────────────────────────────────
//
// Full-page notification inbox with:
//   - All / Unread filter toggle (shadcn Tabs)
//   - Mark all read button (shadcn Button)
//   - Per-item click → mark read + navigate to issue
//   - Skeleton loading state
//   - Reactive unread dot via TanStack DB (no page reload needed)

import { useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useLiveQuery } from "@tanstack/react-db";
import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  UserPlus,
  AtSign,
  MessageSquare,
  RefreshCw,
  Mail,
  CheckCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { useDb } from "@/hooks/use-db";
import { ROUTES } from "@/lib/routes";
import type { Notification } from "@planr/schemas";

export const Route = createFileRoute("/_app/$workspaceSlug/notifications")({
  component: NotificationsPage,
});

// ─── Type icon mapping ────────────────────────────────────────────────────────

function NotificationIcon({ type }: { type: Notification["type"] }) {
  const cls = "size-4 shrink-0";
  switch (type) {
    case "issue_assigned":
      return <UserPlus className={cn(cls, "text-blue-500")} />;
    case "issue_mentioned":
      return <AtSign className={cn(cls, "text-purple-500")} />;
    case "comment_added":
      return <MessageSquare className={cn(cls, "text-green-500")} />;
    case "issue_status_changed":
      return <RefreshCw className={cn(cls, "text-orange-500")} />;
    case "workspace_invite":
      return <Mail className={cn(cls, "text-cyan-500")} />;
    default:
      return <Bell className={cn(cls, "text-muted-foreground")} />;
  }
}

// ─── Relative time helper ─────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

// ─── Loading skeleton ─────────────────────────────────────────────────────────

function NotificationSkeleton() {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <Skeleton className="mt-1 size-2 rounded-full" />
      <Skeleton className="mt-0.5 size-8 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}

// ─── Notification row ─────────────────────────────────────────────────────────

interface NotificationRowProps {
  notification: Notification;
  issueProjectId: string | undefined;
  workspaceSlug: string;
  onMarkRead: (id: string) => void;
  isRead: boolean;
}

function NotificationRow({
  notification,
  issueProjectId,
  workspaceSlug,
  onMarkRead,
  isRead,
}: NotificationRowProps) {
  const navigate = useNavigate();

  function handleClick() {
    if (!isRead) {
      onMarkRead(notification.id);
    }
    if (notification.issueId && issueProjectId) {
      void navigate({
        to: ROUTES.issueDetail,
        params: {
          workspaceSlug,
          projectId: issueProjectId,
          issueId: notification.issueId,
        },
      });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "group flex w-full items-start gap-3 rounded-lg px-4 py-3 text-left transition-colors",
        "hover:bg-accent/50",
        !isRead && "bg-primary/5",
      )}
    >
      {/* Unread dot */}
      <div className="mt-1 flex shrink-0 items-center justify-center">
        <span
          className={cn(
            "size-2 rounded-full transition-opacity",
            isRead ? "opacity-0" : "bg-primary",
          )}
          aria-hidden="true"
        />
      </div>

      {/* Type icon */}
      <div className="mt-0.5 flex shrink-0 items-center justify-center rounded-full bg-muted p-1.5">
        <NotificationIcon type={notification.type} />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-sm leading-snug",
            isRead ? "text-muted-foreground" : "font-medium text-foreground",
          )}
        >
          {notification.message}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {relativeTime(notification.createdAt)}
        </p>
      </div>
    </button>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function NotificationsPage() {
  const { workspaceSlug } = Route.useParams();
  const queryClient = useQueryClient();

  // Fetch notifications via REST (includes constructed message field)
  const { data: res, isLoading } = api.notifications.list.useQuery(
    ["notifications"],
    { query: { page: 1, pageSize: 50 } },
  );

  const allItems = useMemo<Notification[]>(
    () => (res?.status === 200 ? res.body.items : []),
    [res],
  );
  const unreadCount: number = res?.status === 200 ? res.body.unreadCount : 0;

  // TanStack DB collection for reactive read state (avoids re-fetching REST
  // just to update the unread dot after marking a notification read)
  const { collections } = useDb();
  const { data: liveNotifications } = useLiveQuery(
    () => collections?.notifications ?? null,
    [collections?.notifications],
  );
  const liveReadMap = useMemo(() => {
    const map = new Map<string, boolean>();
    (liveNotifications ?? []).forEach((n) => {
      map.set(n.id, !!n.read_at);
    });
    return map;
  }, [liveNotifications]);

  // Project-id lookup from live issues collection
  const { data: liveIssues } = useLiveQuery(
    () => collections?.issues ?? null,
    [collections?.issues],
  );
  const issueProjectMap = useMemo(() => {
    const map = new Map<string, string>();
    (liveIssues ?? []).forEach((issue) => {
      map.set(issue.id, issue.project_id);
    });
    return map;
  }, [liveIssues]);

  // Mark read mutation
  const markReadMutation = api.notifications.markRead.useMutation({
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  function handleMarkOne(id: string) {
    markReadMutation.mutate(
      { body: { notificationIds: [id] } },
      { onSuccess: () => toast.success("Marked as read.") },
    );
  }

  function handleMarkAll() {
    markReadMutation.mutate({ body: {} });
  }

  // Derive per-item read state: prefer live TanStack DB value (faster feedback),
  // fall back to REST response value
  function isRead(notification: Notification): boolean {
    const live = liveReadMap.get(notification.id);
    if (live !== undefined) return live;
    return notification.readAt !== null;
  }

  const unreadItems = useMemo(
    () => allItems.filter((n) => !n.readAt),
    [allItems],
  );

  return (
    <main className="flex h-full flex-col">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-muted-foreground">
              {unreadCount} unread
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkAll}
            disabled={markReadMutation.isPending}
            className="gap-1.5 text-muted-foreground"
          >
            <CheckCheck className="size-4" />
            Mark all read
          </Button>
        )}
      </div>

      {/* Filter tabs + content */}
      <Tabs defaultValue="all" className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-border px-6 py-2">
          <TabsList variant="line">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="unread" className="gap-1.5">
              Unread
              {unreadCount > 0 && (
                <Badge className="h-4 min-w-4 px-1 text-[10px]">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* All tab */}
        <TabsContent value="all" className="min-h-0 flex-1">
          <NotificationList
            items={allItems}
            isLoading={isLoading}
            emptyMessage="No notifications yet"
            issueProjectMap={issueProjectMap}
            workspaceSlug={workspaceSlug}
            onMarkRead={handleMarkOne}
            isReadFn={isRead}
          />
        </TabsContent>

        {/* Unread tab */}
        <TabsContent value="unread" className="min-h-0 flex-1">
          <NotificationList
            items={unreadItems}
            isLoading={isLoading}
            emptyMessage="No unread notifications"
            issueProjectMap={issueProjectMap}
            workspaceSlug={workspaceSlug}
            onMarkRead={handleMarkOne}
            isReadFn={isRead}
          />
        </TabsContent>
      </Tabs>
    </main>
  );
}

// ─── Notification list (shared between tabs) ──────────────────────────────────

interface NotificationListProps {
  items: Notification[];
  isLoading: boolean;
  emptyMessage: string;
  issueProjectMap: Map<string, string>;
  workspaceSlug: string;
  onMarkRead: (id: string) => void;
  isReadFn: (n: Notification) => boolean;
}

function NotificationList({
  items,
  isLoading,
  emptyMessage,
  issueProjectMap,
  workspaceSlug,
  onMarkRead,
  isReadFn,
}: NotificationListProps) {
  if (isLoading) {
    return (
      <div className="px-2 py-2">
        {Array.from({ length: 5 }).map((_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
          <NotificationSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-2">
        <Bell className="size-8 text-muted-foreground/30" />
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="px-2 py-2">
        {items.map((notification, index) => (
          <div key={notification.id}>
            <NotificationRow
              notification={notification}
              issueProjectId={
                notification.issueId
                  ? issueProjectMap.get(notification.issueId)
                  : undefined
              }
              workspaceSlug={workspaceSlug}
              onMarkRead={onMarkRead}
              isRead={isReadFn(notification)}
            />
            {index < items.length - 1 && (
              <Separator className="mx-4 w-auto opacity-50" />
            )}
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}
