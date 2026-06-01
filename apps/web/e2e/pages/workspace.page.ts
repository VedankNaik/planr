import { type Page, expect } from "@playwright/test";

export class WorkspacePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto(workspaceSlug: string) {
    await this.page.goto(`/${workspaceSlug}`);
  }

  async waitForDashboard() {
    await expect(
      this.page.getByRole("heading", { name: /dashboard/i }),
    ).toBeVisible({ timeout: 10_000 });
  }

  /** Navigate to workspace settings */
  async gotoSettings(workspaceSlug: string) {
    await this.page.goto(`/${workspaceSlug}/settings`);
  }

  /** Navigate to workspace members settings */
  async gotoMembers(workspaceSlug: string) {
    await this.page.goto(`/${workspaceSlug}/settings/members`);
  }
}
