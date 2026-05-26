// Layout route for /$workspaceSlug/settings — wraps all settings sub-pages.

import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { ROUTES } from "../../../lib/routes";

export const Route = createFileRoute("/_app/$workspaceSlug/settings")({
  component: SettingsLayout,
});

function SettingsLayout() {
  const { workspaceSlug } = Route.useParams();

  return (
    <div className="flex h-full">
      <nav className="w-48 shrink-0 border-r border-border p-4 flex flex-col gap-1">
        <p className="font-semibold text-sm mb-2">Settings</p>
        <Link
          to={ROUTES.settings}
          params={{ workspaceSlug }}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          General
        </Link>
        <Link
          to={ROUTES.settingsMembers}
          params={{ workspaceSlug }}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          Members
        </Link>
        <Link
          to={ROUTES.settingsLabels}
          params={{ workspaceSlug }}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          Labels
        </Link>
        <Link
          to={ROUTES.settingsWebhooks}
          params={{ workspaceSlug }}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          Webhooks
        </Link>
        <Link
          to={ROUTES.settingsBilling}
          params={{ workspaceSlug }}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          Billing
        </Link>
      </nav>
      <div className="flex-1 overflow-auto">
        <Outlet />
      </div>
    </div>
  );
}
