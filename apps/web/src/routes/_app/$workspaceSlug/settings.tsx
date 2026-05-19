// Layout route for /$workspaceSlug/settings — wraps all settings sub-pages.

import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { ROUTES } from "../../../lib/routes";

export const Route = createFileRoute("/_app/$workspaceSlug/settings")({
  component: SettingsLayout,
});

function SettingsLayout() {
  const { workspaceSlug } = Route.useParams();

  return (
    <div style={{ display: "flex", height: "100%" }}>
      <nav
        style={{ width: 200, padding: 16, borderRight: "1px solid #e5e7eb" }}
      >
        <p style={{ fontWeight: 600, marginBottom: 8 }}>Settings</p>
        <Link to={ROUTES.settings} params={{ workspaceSlug }}>
          General
        </Link>
        <br />
        <Link to={ROUTES.settingsMembers} params={{ workspaceSlug }}>
          Members
        </Link>
        <br />
        <Link to={ROUTES.settingsLabels} params={{ workspaceSlug }}>
          Labels
        </Link>
        <br />
        <Link to={ROUTES.settingsWebhooks} params={{ workspaceSlug }}>
          Webhooks
        </Link>
        <br />
        <Link to={ROUTES.settingsBilling} params={{ workspaceSlug }}>
          Billing
        </Link>
      </nav>
      <div style={{ flex: 1 }}>
        <Outlet />
      </div>
    </div>
  );
}
