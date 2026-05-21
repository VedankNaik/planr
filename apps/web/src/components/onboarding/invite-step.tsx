import { useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { XIcon } from "lucide-react";
import { toast } from "sonner";
import { type Workspace, InviteEmailInputSchema } from "@planr/schemas";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Badge } from "@/components/ui/badge";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
} from "@/components/ui/field";

interface Props {
  workspace: Workspace;
  onDone: () => void;
}

export function InviteStep({ workspace, onDone }: Props) {
  const [pendingEmails, setPendingEmails] = useState<string[]>([]);
  const inviteMember = api.workspaces.inviteMember.useMutation();

  // Reactive email value for computing hasAnyEmail
  const form = useForm({
    defaultValues: { email: "" },
    validators: { onBlur: InviteEmailInputSchema },
    onSubmit: ({ value, formApi }) => {
      const trimmed = value.email.trim();
      if (!trimmed || pendingEmails.includes(trimmed)) return;
      setPendingEmails((prev) => [...prev, trimmed]);
      formApi.reset();
    },
  });

  const emailValue = useStore(form.store, (s) => s.values.email);
  const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const hasAnyEmail =
    pendingEmails.length > 0 || isValidEmail(emailValue.trim());

  async function handleSend() {
    const allEmails = pendingEmails.slice();
    const current = emailValue.trim();
    if (current && isValidEmail(current)) allEmails.push(current);

    if (!allEmails.length) {
      onDone();
      return;
    }

    let sent = 0;
    for (const em of allEmails) {
      try {
        const result = await inviteMember.mutateAsync({
          params: { slug: workspace.slug },
          body: { email: em, role: "member" },
        });
        if (result.status === 201) sent++;
      } catch {
        // continue on individual failure
      }
    }

    if (sent > 0)
      toast.success(
        sent === 1 ? "Invitation sent" : `${sent} invitations sent`,
      );
    onDone();
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Invite teammates to{" "}
        <span className="font-medium text-foreground">{workspace.name}</span>.
        You can also do this later from workspace settings.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void form.handleSubmit();
        }}
      >
        <FieldGroup>
          <form.Field name="email">
            {(field) => {
              const invalid =
                field.state.meta.isTouched &&
                field.state.meta.errors.length > 0;
              return (
                <Field data-invalid={invalid ? true : undefined}>
                  <FieldLabel htmlFor="invite-email">Email address</FieldLabel>
                  <div className="flex gap-2">
                    <Input
                      id="invite-email"
                      type="email"
                      placeholder="colleague@company.com"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      aria-invalid={invalid ? true : undefined}
                      onChange={(e) => field.handleChange(e.target.value)}
                      className="flex-1"
                    />
                    <Button type="submit" variant="outline">
                      Add
                    </Button>
                  </div>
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
      </form>

      {/* Pending email badges */}
      {pendingEmails.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {pendingEmails.map((em) => (
            <Badge
              key={em}
              variant="secondary"
              className="flex items-center gap-1 pr-1"
            >
              <span className="truncate max-w-45">{em}</span>
              <button
                type="button"
                onClick={() =>
                  setPendingEmails((prev) => prev.filter((x) => x !== em))
                }
                aria-label={`Remove ${em}`}
                className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <XIcon data-icon className="size-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onDone}>
          Skip for now
        </Button>
        <Button
          className="flex-1"
          onClick={handleSend}
          disabled={inviteMember.isPending}
        >
          {inviteMember.isPending && <Spinner data-icon="inline-start" />}
          {inviteMember.isPending
            ? "Sending…"
            : hasAnyEmail
              ? "Send invites"
              : "Finish"}
        </Button>
      </div>
    </div>
  );
}
