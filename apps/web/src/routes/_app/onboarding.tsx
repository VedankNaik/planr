// Task 28 — Workspace onboarding flow.
// Multi-step: create workspace → create first project → invite team (skippable).
// Shown to new users who have no workspaces yet.

import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { Workspace } from "@planr/schemas";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { WorkspaceStep } from "@/components/onboarding/workspace-step";
import { ProjectStep } from "@/components/onboarding/project-step";
import { InviteStep } from "@/components/onboarding/invite-step";
import { workspaceActions } from "@/stores/workspace.store";

export const Route = createFileRoute("/_app/onboarding")({
  component: OnboardingPage,
  errorComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-4">
      <p className="text-sm text-muted-foreground">
        Something went wrong loading onboarding.
      </p>
      <Button variant="outline" onClick={() => window.location.reload()}>
        Try again
      </Button>
    </div>
  ),
});

const STEPS = [
  {
    label: "Set up workspace",
    title: "Set up your workspace",
    subtitle: "A workspace is your team's home in Planr.",
  },
  {
    label: "Create project",
    title: "Create your first project",
    subtitle: "Projects organise your work. You can create more later.",
  },
  {
    label: "Invite team",
    title: "Invite your team",
    subtitle: "Great work is better together.",
  },
] as const;

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);

  function handleWorkspaceDone(ws: Workspace) {
    workspaceActions.setLastWorkspaceSlug(ws.slug);
    setWorkspace(ws);
    setStep(1);
  }

  function handleProjectDone() {
    setStep(2);
  }

  function handleInviteDone() {
    if (!workspace) return;
    void navigate({
      to: "/$workspaceSlug",
      params: { workspaceSlug: workspace.slug },
    });
  }

  const { label, title, subtitle } = STEPS[step];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-4 bg-background">
      <span className="text-2xl font-semibold tracking-tight">planr</span>

      <div className="w-full max-w-sm space-y-6">
        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{label}</span>
            <span>
              {step + 1} / {STEPS.length}
            </span>
          </div>
          <Progress
            value={((step + 1) / STEPS.length) * 100}
            className="h-1.5"
          />
        </div>

        {/* Heading */}
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
        </div>

        {/* Steps */}
        {step === 0 && <WorkspaceStep onDone={handleWorkspaceDone} />}
        {step === 1 && workspace && (
          <ProjectStep workspace={workspace} onDone={handleProjectDone} />
        )}
        {step === 2 && workspace && (
          <InviteStep workspace={workspace} onDone={handleInviteDone} />
        )}
      </div>
    </div>
  );
}
