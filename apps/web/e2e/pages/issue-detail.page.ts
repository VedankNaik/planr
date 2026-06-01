import { type Page, type Locator, expect } from "@playwright/test";

export class IssueDetailPage {
  readonly page: Page;
  readonly title: Locator;
  readonly commentInput: Locator;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole("heading").first();
    this.commentInput = page.getByRole("textbox", {
      name: /comment|add a comment/i,
    });
  }

  async goto(workspaceSlug: string, projectId: string, issueId: string) {
    await this.page.goto(
      `/${workspaceSlug}/projects/${projectId}/issues/${issueId}`,
    );
  }

  async waitForLoad() {
    // The issue detail panel / page should be visible
    await expect(this.page.getByRole("main")).toBeVisible({ timeout: 10_000 });
  }

  async addComment(text: string) {
    await this.commentInput.click();
    await this.commentInput.fill(text);
    const submitBtn = this.page.getByRole("button", {
      name: /submit|post|send/i,
    });
    await submitBtn.click();
  }
}
