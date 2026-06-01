/**
 * search.spec.ts — Command palette / search flows
 *
 * Tests: open command palette (Cmd+K / Ctrl+K), search for an issue,
 * navigate to result
 */

import { test, expect } from "./fixtures/base-fixtures";
import { createIssueViaApi } from "./fixtures/test-helpers";

test.describe("Search / Command Palette", () => {
  test("command palette opens with keyboard shortcut", async ({
    page,
    testCtx,
  }) => {
    await page.goto(`/${testCtx.workspaceSlug}`);

    // Wait for the app to be loaded
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    // Open command palette with Ctrl+K (or Meta+K on Mac)
    await page.keyboard.press("Control+k");

    // The command dialog should appear
    const commandDialog = page.getByRole("dialog");
    await expect(commandDialog).toBeVisible({ timeout: 5_000 });
  });

  test("command palette closes with Escape", async ({ page, testCtx }) => {
    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    await page.keyboard.press("Control+k");
    const commandDialog = page.getByRole("dialog");
    await expect(commandDialog).toBeVisible({ timeout: 5_000 });

    await page.keyboard.press("Escape");
    await expect(commandDialog).not.toBeVisible({ timeout: 3_000 });
  });

  test("command palette can search issues by title", async ({
    page,
    testCtx,
  }) => {
    const uniqueTitle = `Searchable Issue ${Date.now()}`;
    await createIssueViaApi(
      testCtx.cookies,
      testCtx.workspaceSlug,
      testCtx.projectId,
      { title: uniqueTitle },
    );

    // Navigate to the workspace so data is loaded
    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    // Open command palette
    await page.keyboard.press("Control+k");
    const commandDialog = page.getByRole("dialog");
    await expect(commandDialog).toBeVisible({ timeout: 5_000 });

    // Type in the search query
    const searchInput = commandDialog
      .getByRole("combobox")
      .or(commandDialog.getByRole("textbox"));
    await searchInput.fill(uniqueTitle.slice(0, 10));

    // Wait for results — the issue title should appear in the dropdown
    // (TanStack DB is reactive, so results should update quickly)
    await expect(commandDialog.getByText(uniqueTitle).first()).toBeVisible({
      timeout: 8_000,
    });
  });

  test("command palette shows navigation items when open", async ({
    page,
    testCtx,
  }) => {
    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    await page.keyboard.press("Control+k");
    const commandDialog = page.getByRole("dialog");
    await expect(commandDialog).toBeVisible({ timeout: 5_000 });

    // The command palette should show navigation items (Dashboard, etc.)
    await expect(
      commandDialog.getByText(/dashboard|my issues|settings|projects/i).first(),
    ).toBeVisible({ timeout: 5_000 });
  });

  test("command palette search result navigates to the issue", async ({
    page,
    testCtx,
  }) => {
    const uniqueTitle = `Nav Issue ${Date.now()}`;
    const issue = await createIssueViaApi(
      testCtx.cookies,
      testCtx.workspaceSlug,
      testCtx.projectId,
      { title: uniqueTitle },
    );

    await page.goto(`/${testCtx.workspaceSlug}`);
    await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible(
      { timeout: 10_000 },
    );

    await page.keyboard.press("Control+k");
    const commandDialog = page.getByRole("dialog");
    await expect(commandDialog).toBeVisible({ timeout: 5_000 });

    const searchInput = commandDialog
      .getByRole("combobox")
      .or(commandDialog.getByRole("textbox"));
    await searchInput.fill(uniqueTitle.slice(0, 10));

    const resultItem = commandDialog.getByText(uniqueTitle).first();
    await expect(resultItem).toBeVisible({ timeout: 8_000 });

    await resultItem.click();

    // Should navigate to the issue detail page
    await page.waitForURL(
      (url) => url.pathname.includes(`/issues/${issue.id}`),
      { timeout: 8_000 },
    );
  });
});
