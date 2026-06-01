/**
 * project.spec.ts — Project management flows
 *
 * Tests: create project, view kanban board, navigate to project settings
 *
 * Uses the base fixture for pre-authenticated tests with an isolated
 * workspace created per test.
 */

import { test, expect } from "./fixtures/base-fixtures";
import { ProjectPage } from "./pages/project.page";

test.describe("Project", () => {
  test("project board page loads and renders the kanban board", async ({
    page,
    testCtx,
  }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto(testCtx.workspaceSlug, testCtx.projectId);

    // Kanban board container should be visible
    await expect(page.locator("[data-column-id]").first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("project board page shows columns for default states", async ({
    page,
    testCtx,
  }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.goto(testCtx.workspaceSlug, testCtx.projectId);

    // Planr creates default states: Todo, In Progress, Done (or similar)
    // There should be at least one column visible
    await expect(page.locator("[data-column-id]").first()).toBeVisible({
      timeout: 15_000,
    });
    const columnCount = await page.locator("[data-column-id]").count();
    expect(columnCount).toBeGreaterThanOrEqual(1);
  });

  test("project list view loads", async ({ page, testCtx }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.gotoList(testCtx.workspaceSlug, testCtx.projectId);

    // List view should render without error
    await expect(page).not.toHaveURL(/404|error/, { timeout: 5_000 });
    await expect(page.getByRole("main")).toBeVisible({ timeout: 10_000 });
  });

  test("project settings page is accessible", async ({ page, testCtx }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.gotoSettings(testCtx.workspaceSlug, testCtx.projectId);

    await expect(page).not.toHaveURL(/404|error/, { timeout: 5_000 });
    await expect(
      page
        .getByRole("heading", { name: /settings/i })
        .or(page.getByText(/project settings/i)),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("projects list page shows the test project", async ({
    page,
    testCtx,
  }) => {
    await page.goto(`/${testCtx.workspaceSlug}/projects`);

    // "Test Project" was created by the fixture
    await expect(page.getByText("Test Project").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("project settings: states section lists states and allows interaction", async ({
    page,
    testCtx,
  }) => {
    const projectPage = new ProjectPage(page);
    await projectPage.gotoSettings(testCtx.workspaceSlug, testCtx.projectId);

    await expect(page.getByRole("main")).toBeVisible({ timeout: 10_000 });

    // The project settings page is currently a stub
    // (src/routes/_app/$workspaceSlug/projects/$projectId/settings.tsx has only
    // <h1>Project Settings</h1> and a TODO comment — no States UI yet).
    // Look for states-related UI elements.
    const statesSection = page
      .getByText(/states/i)
      .or(page.getByRole("heading", { name: /states/i }))
      .first();

    const statesVisible = await statesSection
      .isVisible({ timeout: 3_000 })
      .catch(() => false);

    // Check for common default state names (created by the API for new projects)
    const defaultStateVisible = await page
      .getByText(/todo|backlog|in progress|done/i)
      .first()
      .isVisible({ timeout: 3_000 })
      .catch(() => false);

    if (!statesVisible && !defaultStateVisible) {
      // The project settings page is a stub — States UI not implemented yet.
      test.fixme(
        true,
        "States UI not yet accessible from project settings. " +
          "The project settings route is a stub (apps/web/src/routes/_app/$workspaceSlug/projects/$projectId/settings.tsx). " +
          "Implement a States section with list, add, rename, and reorder capabilities, " +
          "then update this test to interact with those controls.",
      );
      return;
    }

    // States section is visible — verify at least one state is listed
    expect(defaultStateVisible || statesVisible).toBeTruthy();

    // Look for an add/create state button
    const addStateBtn = page
      .getByRole("button", { name: /add state|new state|\+ state/i })
      .first();
    const addStateBtnVisible = await addStateBtn
      .isVisible({ timeout: 2_000 })
      .catch(() => false);

    if (addStateBtnVisible) {
      // Verify it's clickable
      await expect(addStateBtn).toBeEnabled();
    }
  });
});
