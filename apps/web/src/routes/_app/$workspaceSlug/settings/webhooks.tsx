// Workspace Webhooks settings — list endpoints, create, toggle, delete, delivery history.

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Plus,
  Trash2,
  Webhook,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
} from "lucide-react";

import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import type { WebhookEndpoint, WebhookDelivery } from "@planr/schemas";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/webhooks")({
  component: WebhooksSettingsPage,
});

// ─── Constants ─────────────────────────────────────────────────────────────

const WEBHOOK_EVENTS = [
  "issue.created",
  "issue.updated",
  "issue.deleted",
  "comment.created",
  "comment.updated",
  "member.invited",
  "member.removed",
  "project.created",
  "project.updated",
  "cycle.created",
  "cycle.updated",
] as const;

// ─── Helpers ───────────────────────────────────────────────────────────────

function generateSecret(): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => chars[b % chars.length])
    .join("");
}

function getStatusBadgeVariant(
  status: "pending" | "success" | "failed",
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "success":
      return "default";
    case "pending":
      return "secondary";
    case "failed":
      return "destructive";
  }
}

function truncateUrl(url: string, maxLength = 50): string {
  if (url.length <= maxLength) return url;
  return url.slice(0, maxLength) + "...";
}

// ─── Create Webhook Dialog ─────────────────────────────────────────────────

function CreateWebhookDialog({
  open,
  onOpenChange,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceSlug: string;
}) {
  const queryClient = useQueryClient();
  const createWebhook = api.webhooks.create.useMutation();
  const isCreating = createWebhook.isPending;

  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [secret, setSecret] = useState(() => generateSecret());

  function handleToggleEvent(event: string, checked: boolean) {
    setSelectedEvents((prev) =>
      checked ? [...prev, event] : prev.filter((e) => e !== event),
    );
  }

  function handleCopySecret() {
    void navigator.clipboard.writeText(secret);
    toast.success("Secret copied to clipboard");
  }

  function handleRegenerateSecret() {
    setSecret(generateSecret());
  }

  function resetForm() {
    setUrl("");
    setSelectedEvents([]);
    setSecret(generateSecret());
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      resetForm();
    }
    onOpenChange(next);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || selectedEvents.length === 0) return;

    try {
      const result = await createWebhook.mutateAsync({
        params: { workspaceSlug },
        body: { url: url.trim(), events: selectedEvents, secret },
      });
      if (result.status === 201) {
        toast.success("Webhook endpoint created");
        void queryClient.invalidateQueries({
          queryKey: ["webhooks", workspaceSlug],
        });
        resetForm();
        onOpenChange(false);
      } else {
        toast.error("Failed to create webhook");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  // Group events by resource for a cleaner layout
  const eventsByGroup = WEBHOOK_EVENTS.reduce<Record<string, string[]>>(
    (acc, event) => {
      const group = event.split(".")[0];
      if (!acc[group]) acc[group] = [];
      acc[group].push(event);
      return acc;
    },
    {},
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Webhook</DialogTitle>
          <DialogDescription>
            Configure a webhook endpoint to receive event notifications.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          {/* URL */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="webhook-url">Endpoint URL</Label>
            <Input
              id="webhook-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/webhooks"
              required
            />
          </div>

          {/* Events */}
          <div className="flex flex-col gap-2">
            <Label>Events</Label>
            <ScrollArea className="max-h-48">
              <div className="flex flex-col gap-3 pr-2">
                {Object.entries(eventsByGroup).map(([group, events]) => (
                  <div key={group} className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium capitalize text-muted-foreground">
                      {group}
                    </span>
                    {events.map((event) => (
                      <label
                        key={event}
                        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-muted/50"
                      >
                        <Checkbox
                          checked={selectedEvents.includes(event)}
                          onCheckedChange={(checked) =>
                            handleToggleEvent(event, checked)
                          }
                        />
                        <span className="text-sm">{event}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </ScrollArea>
            {selectedEvents.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Select at least one event.
              </p>
            )}
          </div>

          {/* Secret */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="webhook-secret">Signing Secret</Label>
            <div className="flex gap-2">
              <Input
                id="webhook-secret"
                type="text"
                value={secret}
                readOnly
                className="flex-1 font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleCopySecret}
              >
                <Copy className="size-4" />
                <span className="sr-only">Copy secret</span>
              </Button>
            </div>
            <button
              type="button"
              className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline"
              onClick={handleRegenerateSecret}
            >
              Regenerate
            </button>
            <p className="text-xs text-muted-foreground">
              Save this secret now. It will not be shown again.
            </p>
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={
                isCreating || !url.trim() || selectedEvents.length === 0
              }
            >
              {isCreating && <Spinner data-icon="inline-start" />}
              {isCreating ? "Creating..." : "Create Webhook"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Delete Webhook Dialog ─────────────────────────────────────────────────

function DeleteWebhookDialog({
  open,
  onOpenChange,
  webhookId,
  webhookUrl,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  webhookId: string | null;
  webhookUrl: string | null;
  workspaceSlug: string;
}) {
  const queryClient = useQueryClient();
  const deleteWebhook = api.webhooks.delete.useMutation();
  const isDeleting = deleteWebhook.isPending;

  async function handleDelete() {
    if (!webhookId) return;
    try {
      const result = await deleteWebhook.mutateAsync({
        params: { workspaceSlug, webhookId },
        body: undefined,
      });
      if (result.status === 204) {
        toast.success("Webhook endpoint deleted");
        void queryClient.invalidateQueries({
          queryKey: ["webhooks", workspaceSlug],
        });
        onOpenChange(false);
      } else {
        toast.error("Failed to delete webhook");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete webhook</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete the webhook endpoint{" "}
            <span className="font-semibold break-all">
              {webhookUrl ?? "this endpoint"}
            </span>
            ? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={isDeleting}
            onClick={handleDelete}
          >
            {isDeleting && <Spinner data-icon="inline-start" />}
            {isDeleting ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Delivery History ──────────────────────────────────────────────────────

function DeliveryHistory({
  workspaceSlug,
  webhookId,
}: {
  workspaceSlug: string;
  webhookId: string;
}) {
  const { data, isLoading } = api.webhooks.listDeliveries.useQuery(
    ["webhook-deliveries", webhookId],
    {
      params: { workspaceSlug, webhookId },
      query: { page: 1, pageSize: 10 },
    },
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 py-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-12" />
          </div>
        ))}
      </div>
    );
  }

  const deliveries: WebhookDelivery[] = data?.status === 200 ? data.body : [];

  if (deliveries.length === 0) {
    return (
      <p className="py-4 text-center text-xs text-muted-foreground">
        No deliveries yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col divide-y">
      {deliveries.map((delivery) => (
        <div
          key={delivery.id}
          className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs"
        >
          <Badge variant={getStatusBadgeVariant(delivery.status)}>
            {delivery.status}
          </Badge>
          <span className="font-medium">{delivery.event}</span>
          {delivery.responseStatus !== null && (
            <span className="text-muted-foreground">
              HTTP {delivery.responseStatus}
            </span>
          )}
          <span className="ml-auto text-muted-foreground">
            {format(new Date(delivery.createdAt), "MMM d, HH:mm:ss")}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Webhook Endpoint Card ─────────────────────────────────────────────────

function WebhookEndpointCard({
  webhook,
  workspaceSlug,
  onDelete,
}: {
  webhook: {
    id: string;
    workspaceId: string;
    url: string;
    events: string[];
    isActive: boolean;
    createdAt: string;
  };
  workspaceSlug: string;
  onDelete: (id: string, url: string) => void;
}) {
  const queryClient = useQueryClient();
  const updateWebhook = api.webhooks.update.useMutation();
  const [showDeliveries, setShowDeliveries] = useState(false);

  async function handleToggleActive(checked: boolean) {
    try {
      const result = await updateWebhook.mutateAsync({
        params: { workspaceSlug, webhookId: webhook.id },
        body: { isActive: checked },
      });
      if (result.status === 200) {
        toast.success(
          checked ? "Webhook endpoint activated" : "Webhook endpoint paused",
        );
        void queryClient.invalidateQueries({
          queryKey: ["webhooks", workspaceSlug],
        });
      } else {
        toast.error("Failed to update webhook");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        {/* Top row: URL + controls */}
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate font-mono text-sm" title={webhook.url}>
                {truncateUrl(webhook.url)}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              Created {format(new Date(webhook.createdAt), "MMM d, yyyy")}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Switch
              size="sm"
              checked={webhook.isActive}
              onCheckedChange={handleToggleActive}
              disabled={updateWebhook.isPending}
            />
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => onDelete(webhook.id, webhook.url)}
            >
              <Trash2 className="size-4 text-destructive" />
              <span className="sr-only">Delete webhook</span>
            </Button>
          </div>
        </div>

        {/* Event badges */}
        <div className="flex flex-wrap gap-1">
          {webhook.events.map((event) => (
            <Badge key={event} variant="outline" className="text-xs">
              {event}
            </Badge>
          ))}
        </div>

        {/* Active status + deliveries toggle */}
        <div className="flex items-center gap-2">
          <Badge variant={webhook.isActive ? "default" : "secondary"}>
            {webhook.isActive ? "Active" : "Inactive"}
          </Badge>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setShowDeliveries((prev) => !prev)}
          >
            {showDeliveries ? (
              <ChevronUp className="size-3" data-icon="inline-start" />
            ) : (
              <ChevronDown className="size-3" data-icon="inline-start" />
            )}
            Deliveries
          </Button>
        </div>

        {/* Delivery history (collapsible) */}
        {showDeliveries && (
          <>
            <Separator />
            <DeliveryHistory
              workspaceSlug={workspaceSlug}
              webhookId={webhook.id}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Loading Skeleton ──────────────────────────────────────────────────────

function WebhooksSkeleton() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
      <div className="flex flex-col gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-4 w-64" />
                <div className="ml-auto flex gap-2">
                  <Skeleton className="h-4 w-8 rounded-full" />
                  <Skeleton className="size-7 rounded-lg" />
                </div>
              </div>
              <div className="flex gap-1">
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}

// ─── Empty State ───────────────────────────────────────────────────────────

function EmptyState({ onCreateClick }: { onCreateClick: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed py-16">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Webhook className="size-6 text-muted-foreground" />
      </div>
      <div className="flex flex-col items-center gap-1">
        <h3 className="text-sm font-medium">No webhook endpoints</h3>
        <p className="max-w-sm text-center text-sm text-muted-foreground">
          Create a webhook endpoint to receive real-time notifications when
          events happen in your workspace.
        </p>
      </div>
      <Button onClick={onCreateClick}>
        <Plus data-icon="inline-start" />
        New Webhook
      </Button>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────

function WebhooksSettingsPage() {
  const { workspaceSlug } = Route.useParams();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    url: string;
  } | null>(null);

  const { data, isLoading } = api.webhooks.list.useQuery(
    ["webhooks", workspaceSlug],
    { params: { workspaceSlug } },
  );

  if (isLoading) {
    return <WebhooksSkeleton />;
  }

  const webhooks: WebhookEndpoint[] = data?.status === 200 ? data.body : [];

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">Webhooks</h1>
            {webhooks.length > 0 && (
              <Badge variant="secondary">{webhooks.length}</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage webhook endpoints for this workspace
          </p>
        </div>
        {webhooks.length > 0 && (
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus data-icon="inline-start" />
            New Webhook
          </Button>
        )}
      </div>

      {/* Content */}
      {webhooks.length === 0 ? (
        <EmptyState onCreateClick={() => setShowCreateDialog(true)} />
      ) : (
        <div className="flex flex-col gap-4">
          {webhooks.map((webhook) => (
            <WebhookEndpointCard
              key={webhook.id}
              webhook={webhook}
              workspaceSlug={workspaceSlug}
              onDelete={(id, url) => setDeleteTarget({ id, url })}
            />
          ))}
        </div>
      )}

      {/* Create dialog */}
      <CreateWebhookDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        workspaceSlug={workspaceSlug}
      />

      {/* Delete dialog */}
      <DeleteWebhookDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        webhookId={deleteTarget?.id ?? null}
        webhookUrl={deleteTarget?.url ?? null}
        workspaceSlug={workspaceSlug}
      />
    </main>
  );
}
