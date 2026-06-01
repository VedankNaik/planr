import { type Page, expect } from "@playwright/test";

export class ProjectPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async goto(workspaceSlug: string, projectId: string) {
    await this.page.goto(`/${workspaceSlug}/projects/${projectId}`);
  }

  async gotoList(workspaceSlug: string, projectId: string) {
    await this.page.goto(`/${workspaceSlug}/projects/${projectId}/list`);
  }

  async gotoSettings(workspaceSlug: string, projectId: string) {
    await this.page.goto(`/${workspaceSlug}/projects/${projectId}/settings`);
  }

  /** Wait for the kanban board to be visible */
  async waitForKanban() {
    // Kanban columns should be present
    await expect(this.page.locator("[data-column-id]").first()).toBeVisible({
      timeout: 15_000,
    });
  }

  /** Open the "Create Issue" modal */
  async openCreateIssueModal() {
    const createButton = this.page.getByRole("button", {
      name: /create issue|new issue|\+ issue/i,
    });
    await createButton.click();
    await expect(this.page.getByRole("dialog")).toBeVisible();
  }
}
