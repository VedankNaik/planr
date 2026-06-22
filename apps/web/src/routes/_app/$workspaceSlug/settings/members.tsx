// Workspace Members settings — list, invite, role change, remove.

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { MoreHorizontal, UserPlus, Shield, Trash2 } from "lucide-react";

import { api } from "@/lib/api-client";
import {
  useWorkspaceMembers,
  type WorkspaceMemberInfo,
} from "@/hooks/use-workspace-members";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import type { WorkspaceMember } from "@planr/schemas";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/members")({
  component: MembersSettingsPage,
});

// ─── Types ──────────────────────────────────────────────────────────────────

type WorkspaceRole = "owner" | "admin" | "member";

interface MemberWithInfo {
  id: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  name: string;
  email: string;
  image?: string | null;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function getRoleBadgeVariant(
  role: WorkspaceRole,
): "default" | "secondary" | "outline" {
  switch (role) {
    case "owner":
      return "default";
    case "admin":
      return "secondary";
    case "member":
      return "outline";
  }
}

function getInitials(name: string, email: string): string {
  if (name) {
    return name.charAt(0).toUpperCase();
  }
  return email.charAt(0).toUpperCase();
}

// ─── Remove member confirmation dialog ──────────────────────────────────────

function RemoveMemberDialog({
  open,
  onOpenChange,
  member,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: MemberWithInfo | null;
  workspaceSlug: string;
}) {
  const queryClient = useQueryClient();
  const removeMember = api.workspaces.removeMember.useMutation();
  const isRemoving = removeMember.isPending;

  async function handleRemove() {
    if (!member) return;
    try {
      const result = await removeMember.mutateAsync({
        params: { slug: workspaceSlug, memberId: member.id },
        body: undefined,
      });
      if (result.status === 204) {
        toast.success(`${member.name || member.email} has been removed`);
        void queryClient.invalidateQueries({
          queryKey: ["workspace-members"],
        });
        onOpenChange(false);
      } else {
        toast.error("Failed to remove member");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Remove member</DialogTitle>
          <DialogDescription>
            Are you sure you want to remove{" "}
            <span className="font-semibold">
              {member?.name || member?.email}
            </span>{" "}
            from this workspace? They will lose access to all projects and
            issues.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={isRemoving}
            onClick={handleRemove}
          >
            {isRemoving && <Spinner data-icon="inline-start" />}
            {isRemoving ? "Removing..." : "Remove member"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Change role dialog ─────────────────────────────────────────────────────

function ChangeRoleDialog({
  open,
  onOpenChange,
  member,
  workspaceSlug,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: MemberWithInfo | null;
  workspaceSlug: string;
}) {
  const queryClient = useQueryClient();
  const updateRole = api.workspaces.updateMemberRole.useMutation();
  const isUpdating = updateRole.isPending;
  const [selectedRole, setSelectedRole] = useState<WorkspaceRole | null>(null);

  // Derive the display role: local selection takes precedence
  const memberRole = member?.role ?? "member";
  const displayRole = selectedRole ?? memberRole;

  const roleChanged = selectedRole !== null && selectedRole !== memberRole;

  async function handleSave() {
    if (!member || !roleChanged || !selectedRole) return;
    try {
      const result = await updateRole.mutateAsync({
        params: { slug: workspaceSlug, memberId: member.id },
        body: { role: selectedRole },
      });
      if (result.status === 200) {
        toast.success(`${member.name || member.email} is now ${selectedRole}`);
        void queryClient.invalidateQueries({
          queryKey: ["workspace-members"],
        });
        setSelectedRole(null);
        onOpenChange(false);
      } else {
        toast.error("Failed to update role");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setSelectedRole(null);
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Change role</DialogTitle>
          <DialogDescription>
            Update the role for{" "}
            <span className="font-semibold">
              {member?.name || member?.email}
            </span>
            .
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label>Role</Label>
          <Select
            value={displayRole}
            onValueChange={(value) => {
              if (value) setSelectedRole(value as WorkspaceRole);
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="owner">Owner</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="member">Member</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button disabled={!roleChanged || isUpdating} onClick={handleSave}>
            {isUpdating && <Spinner data-icon="inline-start" />}
            {isUpdating ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Invite section ─────────────────────────────────────────────────────────

function InviteSection({ workspaceSlug }: { workspaceSlug: string }) {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("member");

  const inviteMember = api.workspaces.inviteMember.useMutation();
  const isInviting = inviteMember.isPending;

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    try {
      const result = await inviteMember.mutateAsync({
        params: { slug: workspaceSlug },
        body: { email: trimmedEmail, role },
      });
      if (result.status === 201) {
        toast.success(`Invitation sent to ${trimmedEmail}`);
        setEmail("");
        setRole("member");
        void queryClient.invalidateQueries({
          queryKey: ["workspace-members"],
        });
      } else if (result.status === 409) {
        toast.error(result.body.message);
      } else {
        toast.error("Failed to send invitation");
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Invite a member</CardTitle>
        <CardDescription>
          Send an invitation to add someone to this workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleInvite}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex flex-1 flex-col gap-1.5">
            <Label htmlFor="invite-email">Email address</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Role</Label>
            <Select
              value={role}
              onValueChange={(value) => {
                if (value) setRole(value as WorkspaceRole);
              }}
            >
              <SelectTrigger className="w-30">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="owner">Owner</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="member">Member</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={isInviting || !email.trim()}>
            {isInviting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <UserPlus data-icon="inline-start" />
            )}
            {isInviting ? "Sending..." : "Send Invite"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

// ─── Member row ─────────────────────────────────────────────────────────────

function MemberRow({
  member,
  isCurrentUser,
  onChangeRole,
  onRemove,
}: {
  member: MemberWithInfo;
  isCurrentUser: boolean;
  onChangeRole: (member: MemberWithInfo) => void;
  onRemove: (member: MemberWithInfo) => void;
}) {
  const isOwner = member.role === "owner";
  const actionsDisabled = isCurrentUser || isOwner;

  return (
    <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-muted/50">
      {/* Avatar */}
      <Avatar size="default">
        {member.image && <AvatarImage src={member.image} alt={member.name} />}
        <AvatarFallback>
          {getInitials(member.name, member.email)}
        </AvatarFallback>
      </Avatar>

      {/* Name + email */}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">
          {member.name || member.email}
          {isCurrentUser && (
            <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>
          )}
        </span>
        {member.name && (
          <span className="truncate text-xs text-muted-foreground">
            {member.email}
          </span>
        )}
      </div>

      {/* Role badge */}
      <Badge variant={getRoleBadgeVariant(member.role)} className="capitalize">
        {member.role}
      </Badge>

      {/* Joined date */}
      <span className="hidden text-xs text-muted-foreground sm:block">
        {format(new Date(member.joinedAt), "MMM d, yyyy")}
      </span>

      {/* Actions */}
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={actionsDisabled}
          render={
            <Button variant="ghost" size="icon-sm" disabled={actionsDisabled} />
          }
        >
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Member actions</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="bottom">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => onChangeRole(member)}>
              <Shield className="size-4" />
              Change role
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onRemove(member)}
            >
              <Trash2 className="size-4" />
              Remove member
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// ─── Loading skeleton ───────────────────────────────────────────────────────

function MembersSkeleton() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-5 w-8" />
      </div>
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-px w-full" />
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-3 py-2.5">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-1">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="size-7 rounded-lg" />
          </div>
        ))}
      </div>
    </main>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

function MembersSettingsPage() {
  const { workspaceSlug } = Route.useParams();
  const { data: session } = useSession();
  const memberInfoMap = useWorkspaceMembers();

  const { data, isLoading } = api.workspaces.listMembers.useQuery(
    ["workspace-members", workspaceSlug],
    { params: { slug: workspaceSlug } },
  );

  // Dialog state
  const [removeMember, setRemoveMember] = useState<MemberWithInfo | null>(null);
  const [changeRoleMember, setChangeRoleMember] =
    useState<MemberWithInfo | null>(null);

  if (isLoading) {
    return <MembersSkeleton />;
  }

  const members: MemberWithInfo[] =
    data?.status === 200
      ? data.body.map((m: WorkspaceMember) => {
          const info: WorkspaceMemberInfo | undefined = memberInfoMap.get(
            m.userId,
          );
          return {
            id: m.id,
            userId: m.userId,
            role: m.role,
            joinedAt: m.joinedAt,
            name: info?.name ?? "",
            email: info?.email ?? "",
            image: info?.image ?? null,
          };
        })
      : [];

  // Sort: owners first, then admins, then members
  const roleOrder: Record<WorkspaceRole, number> = {
    owner: 0,
    admin: 1,
    member: 2,
  };
  const sortedMembers = [...members].sort(
    (a, b) => roleOrder[a.role] - roleOrder[b.role],
  );

  const currentUserId = session?.user.id ?? null;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Members</h1>
          <Badge variant="secondary">{members.length}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage who has access to this workspace
        </p>
      </div>

      {/* Invite section */}
      <InviteSection workspaceSlug={workspaceSlug} />

      <Separator />

      {/* Members list */}
      <section className="flex flex-col gap-2">
        <h2 className="text-base font-medium">Workspace members</h2>
        {sortedMembers.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No members found.
          </p>
        ) : (
          <div className="-mx-3 flex flex-col">
            {sortedMembers.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isCurrentUser={member.userId === currentUserId}
                onChangeRole={setChangeRoleMember}
                onRemove={setRemoveMember}
              />
            ))}
          </div>
        )}
      </section>

      {/* Remove member dialog */}
      <RemoveMemberDialog
        open={removeMember !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveMember(null);
        }}
        member={removeMember}
        workspaceSlug={workspaceSlug}
      />

      {/* Change role dialog */}
      <ChangeRoleDialog
        open={changeRoleMember !== null}
        onOpenChange={(open) => {
          if (!open) setChangeRoleMember(null);
        }}
        member={changeRoleMember}
        workspaceSlug={workspaceSlug}
      />
    </main>
  );
}
