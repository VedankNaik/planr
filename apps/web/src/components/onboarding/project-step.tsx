import { useRef } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { toast } from "sonner";
import { type Workspace, CreateProjectSchema } from "@planr/schemas";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@/components/ui/field";

function toIdentifier(name: string): string {
  const words = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  if (!words.length) return "";
  const initials = words.map((w) => w[0].toUpperCase()).join("");
  return (initials.length >= 2 ? initials : words[0].toUpperCase()).slice(0, 5);
}

const schema = CreateProjectSchema.pick({ name: true, identifier: true });

interface Props {
  workspace: Workspace;
  onDone: () => void;
}

export function ProjectStep({ workspace, onDone }: Props) {
  const identifierEditedRef = useRef(false);
  const createProject = api.projects.create.useMutation();

  const form = useForm({
    defaultValues: { name: "", identifier: "" },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      try {
        const result = await createProject.mutateAsync({
          params: { workspaceSlug: workspace.slug },
          body: { name: value.name.trim(), identifier: value.identifier },
        });
        if (result.status !== 201) {
          toast.error(
            result.status === 409
              ? "A project with that identifier already exists"
              : "Failed to create project",
          );
          return;
        }
        toast.success("Project created!");
        onDone();
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    },
  });

  const isLoading = form.state.isSubmitting || createProject.isPending;
  const currentIdentifier = useStore(form.store, (s) => s.values.identifier);
  const idDisplay = currentIdentifier || "WEB";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-muted-foreground">
        Create your first project in{" "}
        <span className="font-medium text-foreground">{workspace.name}</span>.
      </p>

      <FieldGroup>
        {/* Name */}
        <form.Field name="name">
          {(field) => {
            const invalid =
              field.state.meta.isTouched && field.state.meta.errors.length > 0;
            return (
              <Field data-invalid={invalid ? true : undefined}>
                <FieldLabel htmlFor="proj-name">Project name</FieldLabel>
                <Input
                  id="proj-name"
                  placeholder="Website Redesign"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  aria-invalid={invalid ? true : undefined}
                  onChange={(e) => {
                    field.handleChange(e.target.value);
                    if (!identifierEditedRef.current) {
                      form.setFieldValue(
                        "identifier",
                        toIdentifier(e.target.value),
                      );
                    }
                  }}
                  autoFocus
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

        {/* Identifier */}
        <form.Field name="identifier">
          {(field) => {
            const invalid =
              field.state.meta.isTouched && field.state.meta.errors.length > 0;
            return (
              <Field data-invalid={invalid ? true : undefined}>
                <FieldLabel htmlFor="proj-id">Identifier</FieldLabel>
                <Input
                  id="proj-id"
                  placeholder="WEB"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  aria-invalid={invalid ? true : undefined}
                  className="font-mono"
                  onChange={(e) => {
                    field.handleChange(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    );
                    identifierEditedRef.current = true;
                  }}
                  maxLength={10}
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
      </FieldGroup>

      <form.Subscribe
        selector={(s) => s.canSubmit}
        children={(canSubmit) => (
          <Button
            type="submit"
            className="w-full"
            disabled={!canSubmit || isLoading}
          >
            {isLoading && <Spinner data-icon="inline-start" />}
            {isLoading ? "Creating…" : "Create project"}
          </Button>
        )}
      />
    </form>
  );
}
