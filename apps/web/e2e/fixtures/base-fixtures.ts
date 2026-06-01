/**
 * Base Playwright test fixture with pre-authenticated browser context.
 *
 * Usage:
 *   import { test, expect } from '../fixtures/base-fixtures';
 *
 *   test('my test', async ({ page, testCtx }) => {
 *     await page.goto(`/${testCtx.workspaceSlug}`);
 *   });
 *
 * The `testCtx` fixture creates a fresh user + workspace + project via the API
 * before each test, then restores the session cookies so the browser is
 * already authenticated.
 */

import { test as base, type BrowserContext } from "@playwright/test";
import { setupTestContext, type CreatedTestContext } from "./test-helpers";

type PlanrFixtures = {
  /** Pre-authenticated browser context */
  authenticatedContext: BrowserContext;
  /** Isolated test context: user, workspaceSlug, projectId, cookies */
  testCtx: CreatedTestContext;
};

export const test = base.extend<PlanrFixtures>({
  testCtx: async ({}, use) => {
    const ctx = await setupTestContext();
    await use(ctx);
  },

  authenticatedContext: async ({ browser, testCtx }, use) => {
    const context = await browser.newContext({
      storageState: {
        cookies: testCtx.cookies,
        origins: [],
      },
    });
    await use(context);
    await context.close();
  },

  // Override the default `page` to use the authenticated context
  page: async ({ authenticatedContext }, use) => {
    const page = await authenticatedContext.newPage();
    await use(page);
    await page.close();
  },
});

export { expect } from "@playwright/test";
