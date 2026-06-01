import { type Page, type Locator, expect } from "@playwright/test";

export class OnboardingPage {
  readonly page: Page;
  readonly workspaceNameInput: Locator;
  readonly workspaceSlugInput: Locator;
  readonly continueButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.workspaceNameInput = page.getByLabel(/workspace name/i);
    this.workspaceSlugInput = page.getByLabel(/slug|url/i);
    this.continueButton = page.getByRole("button", {
      name: /continue|next|create/i,
    });
  }

  async waitForLoad() {
    await expect(this.page.getByText(/set up your workspace/i)).toBeVisible({
      timeout: 10_000,
    });
  }

  async createWorkspace(name: string, slug: string) {
    await this.workspaceNameInput.fill(name);
    // Slug may be auto-filled — clear and fill
    await this.workspaceSlugInput.clear();
    await this.workspaceSlugInput.fill(slug);
    await this.continueButton.click();
  }

  async skipProjectStep() {
    const skipBtn = this.page.getByRole("button", { name: /skip/i });
    if (await skipBtn.isVisible()) {
      await skipBtn.click();
    } else {
      // Fill minimal project info and continue
      const projectNameInput = this.page.getByLabel(/project name/i);
      if (await projectNameInput.isVisible()) {
        await projectNameInput.fill("My Project");
        await this.page
          .getByRole("button", { name: /continue|create/i })
          .click();
      }
    }
  }

  async skipInviteStep() {
    const skipBtn = this.page.getByRole("button", { name: /skip|later/i });
    if (await skipBtn.isVisible()) {
      await skipBtn.click();
    }
  }
}
