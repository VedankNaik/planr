// Projects list page — card grid with create-project dialog.
// Data: TanStack DB workspace collections (Electric-synced).

import { useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useLiveQuery } from "@tanstack/react-db";
import { useForm, useStore } from "@tanstack/react-form";
import { Plus, FolderKanban } from "lucide-react";
import { toast } from "sonner";
import { CreateProjectSchema } from "@planr/schemas";
import { api } from "@/lib/api-client";
import { toIdentifier } from "@/lib/format";
import { useDb } from "@/hooks/use-db";
import { ROUTES } from "@/lib/routes";
import type { ProjectRow, IssueRow } from "@/lib/db";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@/components/ui/field";

export const Route = createFileRoute("/_app/$workspaceSlug/projects/")({
  component: ProjectsListPage,
});

const createSchema = CreateProjectSchema.pick({
  name: true,
  identifier: true,
  description: true,
});

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function ProjectCardSkeleton() {
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-start gap-3">
          <Skeleton className="h-8 w-12 rounded-md" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Project Card ─────────────────────────────────────────────────────────────

function ProjectCard({
  project,
  openIssueCount,
  workspaceSlug,
}: {
  project: ProjectRow;
  openIssueCount: number;
  workspaceSlug: string;
}) {
  return (
    <Link
      to={ROUTES.project}
      params={{ workspaceSlug, projectId: project.id }}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="h-full transition-shadow group-hover:shadow-md">
        <CardContent className="pt-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-8 min-w-12 shrink-0 items-center justify-center rounded-md bg-primary/10 px-2 font-mono text-xs font-semibold text-primary">
              {project.identifier}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate font-medium text-foreground">
                  {project.name}
                </p>
                {project.status !== "active" && (
                  <Badge variant="secondary" className="shrink-0 capitalize">
                    {project.status}
                  </Badge>
                )}
              </div>
              {project.description && (
                <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                  {project.description}
                </p>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                {openIssueCount === 0
                  ? "No open issues"
                  : `${openIssueCount} open issue${openIssueCount === 1 ? "" : "s"}`}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// ─── Create Project Dialog ─────────────────────────────────────────────────────

function CreateProjectDialog({
  open,
  onOpenChange,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceSlug: string;
}) {
  const identifierEditedRef = useRef(false);
  const createProject = api.projects.create.useMutation();

  const form = useForm({
    defaultValues: { name: "", identifier: "", description: "" },
    validators: { onChange: createSchema },
    onSubmit: async ({ value }) => {
      try {
        const result = await createProject.mutateAsync({
          params: { workspaceSlug },
          body: {
            name: value.name.trim(),
            identifier: value.identifier,
            description: value.description?.trim() || undefined,
          },
        });
        if (result.status !== 201) {
          toast.error(
            result.status === 409
              ? "A project with that identifier already exists"
              : "Failed to create project",
          );
          return;
        }
        toast.success("Project created");
        identifierEditedRef.current = false;
        form.reset();
        onOpenChange(false);
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    },
  });

  const isLoading = form.state.isSubmitting || createProject.isPending;
  const currentIdentifier = useStore(form.store, (s) => s.values.identifier);
  const idDisplay = currentIdentifier || "WEB";

  function handleOpenChange(next: boolean) {
    if (!next) {
      identifierEditedRef.current = false;
      form.reset();
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void form.handleSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <form.Field name="name">
              {(field) => {
                const invalid =
                  field.state.meta.isTouched &&
                  field.state.meta.errors.length > 0;
                return (
                  <Field data-invalid={invalid ? true : undefined}>
                    <FieldLabel htmlFor="proj-name">
                      Name <span aria-hidden>*</span>
                    </FieldLabel>
                    <Input
                      id="proj-name"
                      placeholder="Website Redesign"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      aria-invalid={invalid ? true : undefined}
                      autoFocus
                      onChange={(e) => {
                        field.handleChange(e.target.value);
                        if (!identifierEditedRef.current) {
                          form.setFieldValue(
                            "identifier",
                            toIdentifier(e.target.value),
                          );
                        }
                      }}
                    />
                    {invalid && (
                      <FieldError>
                        {field.state.meta.errors[0]?.toString()}
                      </FieldError>
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="identifier">
              {(field) => {
                const invalid =
                  field.state.meta.isTouched &&
                  field.state.meta.errors.length > 0;
                return (
                  <Field data-invalid={invalid ? true : undefined}>
                    <FieldLabel htmlFor="proj-identifier">
                      Identifier <span aria-hidden>*</span>
                    </FieldLabel>
                    <Input
                      id="proj-identifier"
                      placeholder="WEB"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      aria-invalid={invalid ? true : undefined}
                      className="font-mono uppercase"
                      maxLength={10}
                      onChange={(e) => {
                        field.handleChange(
                          e.target.value
                            .toUpperCase()
                            .replace(/[^A-Z0-9]/g, ""),
                        );
                        identifierEditedRef.current = true;
                      }}
                    />
                    {invalid ? (
                      <FieldError>
                        {field.state.meta.errors[0]?.toString()}
                      </FieldError>
                    ) : (
                      <FieldDescription>
                        Issues labelled{" "}
                        <span className="font-mono">{idDisplay}-1</span>,{" "}
                        <span className="font-mono">{idDisplay}-2</span>, …
                      </FieldDescription>
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="description">
              {(field) => {
                const invalid =
                  field.state.meta.isTouched &&
                  field.state.meta.errors.length > 0;
                return (
                  <Field data-invalid={invalid ? true : undefined}>
                    <FieldLabel htmlFor="proj-description">
                      Description
                    </FieldLabel>
                    <Textarea
                      id="proj-description"
                      placeholder="What is this project about?"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      aria-invalid={invalid ? true : undefined}
                      rows={3}
                      onChange={(e) => field.handleChange(e.target.value)}
                    />
                    {invalid && (
                      <FieldError>
                        {field.state.meta.errors[0]?.toString()}
                      </FieldError>
                    )}
                  </Field>
                );
              }}
            </form.Field>
          </FieldGroup>

          <DialogFooter showCloseButton>
            <form.Subscribe
              selector={(s) => s.canSubmit}
              children={(canSubmit) => (
                <Button type="submit" disabled={!canSubmit || isLoading}>
                  {isLoading && <Spinner data-icon="inline-start" />}
                  {isLoading ? "Creating…" : "Create project"}
                </Button>
              )}
            />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function ProjectsListPage() {
  const { workspaceSlug } = Route.useParams();
  const { collections } = useDb();
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: rawProjects, isLoading: projectsLoading } = useLiveQuery(
    () => collections?.projects ?? null,
    [collections?.projects],
  );
  const { data: rawIssues } = useLiveQuery(
    () => collections?.issues ?? null,
    [collections?.issues],
  );

  const isLoading = projectsLoading;

  const openCountByProject = useMemo<Map<string, number>>(() => {
    const map = new Map<string, number>();
    const issues = (rawIssues ?? []) as IssueRow[];
    for (const issue of issues) {
      if (!issue.completed_at) {
        map.set(issue.project_id, (map.get(issue.project_id) ?? 0) + 1);
      }
    }
    return map;
  }, [rawIssues]);

  const sortedProjects = useMemo<ProjectRow[]>(() => {
    const projects = (rawProjects ?? []) as ProjectRow[];
    return [...projects].sort((a, b) => {
      if (a.status === "active" && b.status !== "active") return -1;
      if (a.status !== "active" && b.status === "active") return 1;
      return a.name.localeCompare(b.name);
    });
  }, [rawProjects]);

  return (
    <main className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
        <Button onClick={() => setDialogOpen(true)} size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          New Project
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static skeleton list
            <ProjectCardSkeleton key={i} />
          ))}
        </div>
      ) : sortedProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
          <FolderKanban className="h-12 w-12 text-muted-foreground/25" />
          <div className="space-y-1">
            <p className="font-medium text-foreground">No projects yet</p>
            <p className="text-sm text-muted-foreground">
              Create your first project to get started.
            </p>
          </div>
          <Button onClick={() => setDialogOpen(true)} variant="outline">
            <Plus className="mr-1.5 h-4 w-4" />
            New Project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sortedProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              openIssueCount={openCountByProject.get(project.id) ?? 0}
              workspaceSlug={workspaceSlug}
            />
          ))}
        </div>
      )}

      <CreateProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        workspaceSlug={workspaceSlug}
      />
    </main>
  );
}
