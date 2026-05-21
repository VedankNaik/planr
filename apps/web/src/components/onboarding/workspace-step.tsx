import { useState, useRef } from "react";
import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { BuildingIcon } from "lucide-react";
import { toast } from "sonner";
import { type Workspace, CreateWorkspaceSchema } from "@planr/schemas";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldDescription,
  FieldError,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

const schema = CreateWorkspaceSchema.pick({ name: true, slug: true });

interface Props {
  onDone: (workspace: Workspace) => void;
}

export function WorkspaceStep({ onDone }: Props) {
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoFileRef = useRef<File | null>(null);
  const slugEditedRef = useRef(false);
  const queryClient = useQueryClient();

  const createWs = api.workspaces.create.useMutation();
  const updateWs = api.workspaces.update.useMutation();
  const getPresignedUrl = api.files.getPresignedUrl.useMutation();

  const form = useForm({
    defaultValues: { name: "", slug: "" },
    validators: { onChange: schema },
    onSubmit: async ({ value }) => {
      try {
        const wsResult = await createWs.mutateAsync({
          body: { name: value.name.trim(), slug: value.slug },
        });

        if (wsResult.status !== 201) {
          toast.error(
            wsResult.status === 409
              ? "That URL slug is already taken — try another"
              : "Failed to create workspace",
          );
          return;
        }

        let workspace = wsResult.body;

        if (logoFileRef.current) {
          try {
            const presigned = await getPresignedUrl.mutateAsync({
              params: { workspaceSlug: workspace.slug },
              body: {
                fileName: logoFileRef.current.name,
                fileSize: logoFileRef.current.size,
                mimeType: logoFileRef.current.type,
              },
            });
            if (presigned.status === 200) {
              const { uploadUrl } = presigned.body;
              await fetch(uploadUrl, {
                method: "PUT",
                body: logoFileRef.current,
                headers: { "Content-Type": logoFileRef.current.type },
              });
              const logoUrl = uploadUrl.split("?")[0];
              const updated = await updateWs.mutateAsync({
                params: { slug: workspace.slug },
                body: { logoUrl },
              });
              if (updated.status === 200) workspace = updated.body;
            }
          } catch {
            toast.warning(
              "Logo upload failed — add it from workspace settings.",
            );
          }
        }

        await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
        toast.success("Workspace created!");
        onDone(workspace);
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    },
  });

  const isLoading = form.state.isSubmitting || createWs.isPending;

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    logoFileRef.current = file;
    const reader = new FileReader();
    reader.onload = () => setLogoPreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-4"
    >
      {/* Logo picker — label triggers hidden file input */}
      <div className="flex flex-col items-center gap-2">
        <label
          htmlFor="ws-logo"
          className="cursor-pointer focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 rounded-2xl"
          aria-label="Upload workspace logo (optional)"
        >
          <Avatar className="size-16 rounded-2xl ring-1 ring-border hover:ring-primary transition-all [&::after]:rounded-2xl">
            <AvatarImage src={logoPreview ?? undefined} alt="Workspace logo" />
            <AvatarFallback className="rounded-2xl">
              <BuildingIcon className="size-6 text-muted-foreground" />
            </AvatarFallback>
          </Avatar>
        </label>
        <input
          id="ws-logo"
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          onChange={handleLogoChange}
          className="sr-only"
        />
        <span className="text-xs text-muted-foreground">
          Logo <span className="opacity-60">(optional)</span>
        </span>
      </div>

      <FieldGroup>
        {/* Name */}
        <form.Field name="name">
          {(field) => {
            const invalid =
              field.state.meta.isTouched && field.state.meta.errors.length > 0;
            return (
              <Field data-invalid={invalid ? true : undefined}>
                <FieldLabel htmlFor="ws-name">Workspace name</FieldLabel>
                <Input
                  id="ws-name"
                  placeholder="Acme Inc."
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  aria-invalid={invalid ? true : undefined}
                  onChange={(e) => {
                    field.handleChange(e.target.value);
                    if (!slugEditedRef.current) {
                      form.setFieldValue("slug", toSlug(e.target.value));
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

        {/* Slug */}
        <form.Field name="slug">
          {(field) => {
            const invalid =
              field.state.meta.isTouched && field.state.meta.errors.length > 0;
            return (
              <Field data-invalid={invalid ? true : undefined}>
                <FieldLabel htmlFor="ws-slug">URL slug</FieldLabel>
                <InputGroup>
                  <InputGroupAddon align="inline-start">
                    <InputGroupText>planr.app/</InputGroupText>
                  </InputGroupAddon>
                  <InputGroupInput
                    id="ws-slug"
                    placeholder="acme-inc"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    aria-invalid={invalid ? true : undefined}
                    onChange={(e) => {
                      field.handleChange(
                        e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                      );
                      slugEditedRef.current = true;
                    }}
                    maxLength={48}
                  />
                </InputGroup>
                {invalid ? (
                  <FieldError>
                    {field.state.meta.errors[0]?.toString()}
                  </FieldError>
                ) : (
                  <FieldDescription>
                    3–48 characters · lowercase, numbers, hyphens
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
            {isLoading ? "Creating…" : "Create workspace"}
          </Button>
        )}
      />
    </form>
  );
}
