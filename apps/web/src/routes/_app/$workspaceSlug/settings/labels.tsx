import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, X, Tag } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import type { Label } from "@planr/schemas";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/labels")({
  component: LabelsSettingsPage,
});

const COLORS = [
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#6b7280",
];

function CreateLabelForm({ workspaceSlug }: { workspaceSlug: string }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLORS[4]);
  const createLabel = api.projects.createLabel.useMutation();
  const isCreating = createLabel.isPending;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const result = await createLabel.mutateAsync({
        params: { workspaceSlug },
        body: { name: trimmed, color },
      });
      if (result.status === 201) {
        toast.success(`Label "${trimmed}" created`);
        setName("");
        setColor(COLORS[Math.floor(Math.random() * COLORS.length)]);
        void queryClient.invalidateQueries({
          queryKey: ["labels", workspaceSlug],
        });
      } else {
        toast.error("Failed to create label");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="label-color" className="text-sm font-medium">
          Color
        </label>
        <input
          id="label-color"
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1.5">
        <label htmlFor="label-name" className="text-sm font-medium">
          Name
        </label>
        <Input
          id="label-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Bug, Feature, Urgent"
          maxLength={50}
          required
        />
      </div>
      <Button type="submit" disabled={isCreating || !name.trim()}>
        {isCreating ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <Plus data-icon="inline-start" />
        )}
        {isCreating ? "Adding..." : "Add Label"}
      </Button>
    </form>
  );
}

function LabelRow({
  label,
  workspaceSlug,
}: {
  label: { id: string; name: string; color: string };
  workspaceSlug: string;
}) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const deleteLabel = api.projects.deleteLabel.useMutation();
  const isDeleting = deleteLabel.isPending;

  async function handleDelete() {
    try {
      const result = await deleteLabel.mutateAsync({
        params: { workspaceSlug, labelId: label.id },
        body: undefined,
      });
      if (result.status === 204) {
        toast.success(`Label "${label.name}" deleted`);
        void queryClient.invalidateQueries({
          queryKey: ["labels", workspaceSlug],
        });
      } else {
        toast.error("Failed to delete label");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/50">
      <span
        className="size-4 shrink-0 rounded-full"
        style={{ backgroundColor: label.color }}
        aria-hidden
      />
      <span className="flex-1 truncate text-sm font-medium">{label.name}</span>
      <span className="font-mono text-xs text-muted-foreground">
        {label.color}
      </span>
      {confirming ? (
        <div className="flex items-center gap-1.5">
          <Button
            variant="destructive"
            size="sm"
            disabled={isDeleting}
            onClick={handleDelete}
          >
            {isDeleting && <Spinner data-icon="inline-start" />}
            {isDeleting ? "Deleting..." : "Confirm"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={isDeleting}
            onClick={() => setConfirming(false)}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setConfirming(true)}
          aria-label={`Delete label ${label.name}`}
        >
          <X className="size-4" />
        </Button>
      )}
    </div>
  );
}

function LabelsSkeleton() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <Skeleton className="h-7 w-28" />
      <div className="flex items-end gap-3">
        <Skeleton className="h-9 w-12" />
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-28" />
      </div>
      <Skeleton className="h-px w-full" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2">
          <Skeleton className="size-4 rounded-full" />
          <Skeleton className="h-4 w-32 flex-1" />
          <Skeleton className="size-7 rounded-lg" />
        </div>
      ))}
    </main>
  );
}

function LabelsSettingsPage() {
  const { workspaceSlug } = Route.useParams();
  const { data, isLoading } = api.projects.listLabels.useQuery(
    ["labels", workspaceSlug],
    { params: { workspaceSlug } },
  );

  if (isLoading) return <LabelsSkeleton />;
  const labels: Label[] = data?.status === 200 ? data.body : [];

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Labels</h1>
          <Badge variant="secondary">{labels.length}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Create and manage labels for organizing issues across the workspace
        </p>
      </div>
      <CreateLabelForm workspaceSlug={workspaceSlug} />
      <Separator />
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-medium">All labels</h2>
        {labels.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <Tag className="size-10 text-muted-foreground/25" />
            <p className="text-sm text-muted-foreground">
              No labels yet. Create one above to get started.
            </p>
          </div>
        ) : (
          <div className="-mx-3 flex flex-col">
            {labels.map((label) => (
              <LabelRow
                key={label.id}
                label={label}
                workspaceSlug={workspaceSlug}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
