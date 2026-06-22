// ─── Billing Settings Page ────────────────────────────────────────────────────
//
// Static billing page showing current workspace plan, feature limits, and
// upgrade CTA. No actual payment integration — just informational display.

import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { CreditCard, Check, Sparkles } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/$workspaceSlug/settings/billing")({
  component: BillingSettingsPage,
});

// ─── Plan config ─────────────────────────────────────────────────────────────

interface PlanInfo {
  label: string;
  price: string;
  description: string;
  features: string[];
}

const PLANS: Record<string, PlanInfo> = {
  free: {
    label: "Free",
    price: "$0",
    description: "For individuals and small teams getting started",
    features: [
      "Up to 5 members",
      "Unlimited projects",
      "Basic issue tracking",
      "Community support",
    ],
  },
  pro: {
    label: "Pro",
    price: "$10",
    description: "For growing teams that need more power",
    features: [
      "Unlimited members",
      "Unlimited projects",
      "Advanced analytics",
      "Priority support",
      "Custom webhooks",
      "AI-powered features",
    ],
  },
  enterprise: {
    label: "Enterprise",
    price: "Custom",
    description: "For large organizations with advanced needs",
    features: [
      "Everything in Pro",
      "SSO / SAML",
      "Audit logs",
      "Dedicated support",
      "SLA guarantees",
      "Custom integrations",
    ],
  },
};

// ─── Loading skeleton ────────────────────────────────────────────────────────

function BillingSkeleton() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      <div>
        <Skeleton className="h-7 w-32" />
        <Skeleton className="mt-2 h-4 w-56" />
      </div>
      <Skeleton className="h-48 w-full rounded-lg" />
      <Skeleton className="h-px w-full" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-56 rounded-lg" />
        <Skeleton className="h-56 rounded-lg" />
        <Skeleton className="h-56 rounded-lg" />
      </div>
    </main>
  );
}

// ─── Plan card ───────────────────────────────────────────────────────────────

function PlanCard({
  plan,
  info,
  isCurrent,
}: {
  plan: string;
  info: PlanInfo;
  isCurrent: boolean;
}) {
  return (
    <Card
      className={cn(
        "relative flex flex-col",
        isCurrent && "border-primary ring-1 ring-primary/20",
      )}
    >
      {isCurrent && (
        <Badge className="absolute -top-2.5 right-3" variant="default">
          Current
        </Badge>
      )}
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{info.label}</CardTitle>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold">{info.price}</span>
          {plan !== "enterprise" && (
            <span className="text-sm text-muted-foreground">/member/mo</span>
          )}
        </div>
        <CardDescription className="text-xs">
          {info.description}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <ul className="flex flex-1 flex-col gap-1.5 text-sm">
          {info.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
        {!isCurrent && (
          <Button
            variant={plan === "pro" ? "default" : "outline"}
            size="sm"
            className="mt-auto w-full"
            disabled
          >
            {plan === "enterprise" ? "Contact sales" : "Upgrade"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

function BillingSettingsPage() {
  const { workspaceSlug } = Route.useParams();

  const { data, isLoading } = api.workspaces.getBySlug.useQuery(
    ["workspace", workspaceSlug],
    { params: { slug: workspaceSlug } },
  );

  const workspace = data?.status === 200 ? data.body : null;

  if (isLoading) {
    return <BillingSkeleton />;
  }

  if (!workspace) {
    return (
      <main className="flex flex-col items-center justify-center gap-4 p-6 py-24 text-center">
        <CreditCard className="size-12 text-muted-foreground/25" />
        <p className="font-medium text-foreground">Workspace not found</p>
        <p className="text-sm text-muted-foreground">
          Could not load billing information.
        </p>
      </main>
    );
  }

  const currentPlan = workspace.plan ?? "free";
  const planInfo = PLANS[currentPlan] ?? PLANS.free;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing & Plans</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your workspace subscription and billing
        </p>
      </div>

      {/* Current plan card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Sparkles className="size-5 text-primary" />
            <CardTitle className="text-base">Current Plan</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="text-sm capitalize">
              {planInfo.label}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {planInfo.price}
              {currentPlan !== "enterprise" && "/member/month"}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {planInfo.description}
          </p>
          <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <span className="text-muted-foreground">Workspace</span>
            <span>{workspace.name}</span>
            <span className="text-muted-foreground">Created</span>
            <span>{format(new Date(workspace.createdAt), "MMM d, yyyy")}</span>
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* All plans comparison */}
      <section>
        <h2 className="mb-4 text-base font-medium">Available Plans</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {Object.entries(PLANS).map(([plan, info]) => (
            <PlanCard
              key={plan}
              plan={plan}
              info={info}
              isCurrent={plan === currentPlan}
            />
          ))}
        </div>
      </section>

      {/* Billing note */}
      <p className="text-center text-xs text-muted-foreground">
        Plan upgrades and payment processing coming soon. Contact support for
        enterprise pricing.
      </p>
    </main>
  );
}
