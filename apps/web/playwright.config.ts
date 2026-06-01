import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright configuration for Planr E2E tests.
 *
 * Tests run against the local Docker stack:
 *   - API: http://localhost:3000
 *   - Web: http://localhost:5173
 *
 * Auth state is stored in .auth/ (gitignored).
 * Each test suite creates its own isolated user + workspace via the API.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",

  /* Maximum time one test can run */
  timeout: 30_000,

  /* Fail the build on CI if you accidentally left test.only in the source */
  forbidOnly: !!process.env.CI,

  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,

  /* Opt out of parallel tests on CI */
  workers: process.env.CI ? 1 : undefined,

  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],

  use: {
    /* Base URL — all page.goto('/path') calls are relative to this */
    baseURL: process.env.BASE_URL ?? "http://localhost:5173",

    /* Collect trace when retrying a failed test */
    trace: "on-first-retry",

    /* Record video on failure */
    video: "on-first-retry",

    /* Screenshot on failure */
    screenshot: "only-on-failure",

    /* Default navigation timeout */
    navigationTimeout: 15_000,

    /* Action timeout */
    actionTimeout: 10_000,
  },

  projects: [
    /* Desktop Chrome — primary */
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },

    /* Desktop Firefox */
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
    },
  ],

  /* Output folder for test artifacts */
  outputDir: "test-results",
});
