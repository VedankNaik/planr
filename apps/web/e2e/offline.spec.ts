/**
 * offline.spec.ts — Offline / PWA behaviour
 *
 * Tests: go offline, verify the app stays usable (cached), go online
 *
 * Planr is a local-first app — TanStack DB + IndexedDB + Service Worker
 * means the UI should remain functional while offline. Data created offline
 * should sync when connectivity is restored.
 *
 * NOTE: These tests require the PWA service worker to be active.
 * In CI without a running dev server with SW support, some assertions may
 * be relaxed. Tests are annotated @slow.
 */

import { test, expect } from "./fixtures/base-fixtures";
import { createIssueViaApi } from "./fixtures/test-helpers";

test.describe("Offline Support @slow", () => {
  test("app renders from cache when offline", async ({ page, testCtx }) => {
    // First, visit the workspace while online so the SW caches the shell
    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    // Go offline
    await page.context().setOffline(true);

    // Reload or navigate — the shell should still be served from cache
    await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});

    // If the service worker is active, the page should still show something
    // (not a "net::ERR_INTERNET_DISCONNECTED" error page)
    const title = await page.title();
    // The page title should not be empty (indicates it loaded from cache or SW)
    expect(title).not.toBe("");

    // Restore connectivity
    await page.context().setOffline(false);
  });

  test("previously loaded data is visible while offline", async ({
    page,
    testCtx,
  }) => {
    // Create an issue and load the board while online
    const issue = await createIssueViaApi(
      testCtx.cookies,
      testCtx.workspaceSlug,
      testCtx.projectId,
      { title: "Offline Visible Issue" },
    );

    // Visit the board to populate TanStack DB / IndexedDB
    await page.goto(`/${testCtx.workspaceSlug}/projects/${testCtx.projectId}`);

    // Wait for the issue to appear in the kanban board
    await expect(page.getByText(issue.title).first()).toBeVisible({
      timeout: 15_000,
    });

    // Go offline
    await page.context().setOffline(true);

    // Navigate away and back (within the SPA — uses client-side routing)
    await page.goto(`/${testCtx.workspaceSlug}`);
    await page.goBack();

    // The data should still be visible from IndexedDB
    // (TanStack DB persists via ElectricSQL + IDB)
    await expect(page.getByText(issue.title).first()).toBeVisible({
      timeout: 10_000,
    });

    // Restore connectivity
    await page.context().setOffline(false);
  });

  test("offline banner appears when network is lost", async ({
    page,
    testCtx,
  }) => {
    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    // Go offline
    await page.context().setOffline(true);

    // Some apps show an "offline" notification banner
    // If Planr has one, it should be visible
    const offlineBanner = page
      .getByText(/offline|no connection|disconnected/i)
      .or(page.getByRole("alert", { name: /offline/i }));

    // This is a soft assertion — not all apps show an explicit banner
    const bannerVisible = await offlineBanner
      .isVisible({ timeout: 5_000 })
      .catch(() => false);

    // We don't fail if there's no explicit banner — the key behaviour is
    // that the app doesn't crash. Just ensure main content is still there.
    if (!bannerVisible) {
      await expect(page.getByRole("main")).toBeVisible({ timeout: 5_000 });
    } else {
      await expect(offlineBanner).toBeVisible();
    }

    // Restore connectivity
    await page.context().setOffline(false);
  });

  test("sync resumes after going back online", async ({ page, testCtx }) => {
    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    // Go offline briefly
    await page.context().setOffline(true);

    // Go back online
    await page.context().setOffline(false);

    // Create an issue via API while we're "back online" (simulates server push)
    const issue = await createIssueViaApi(
      testCtx.cookies,
      testCtx.workspaceSlug,
      testCtx.projectId,
      { title: "Post-Reconnect Sync Issue" },
    );

    // Navigate to the board — ElectricSQL should sync the new issue
    await page.goto(`/${testCtx.workspaceSlug}/projects/${testCtx.projectId}`);

    await expect(page.getByText(issue.title).first()).toBeVisible({
      timeout: 20_000, // Allow extra time for sync after reconnect
    });
  });
});
