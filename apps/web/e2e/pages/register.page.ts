import { type Page, type Locator, expect } from "@playwright/test";

export class RegisterPage {
  readonly page: Page;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly signInLink: Locator;

  constructor(page: Page) {
    this.page = page;
    this.nameInput = page.getByLabel("Name");
    this.emailInput = page.getByLabel("Email");
    // Password input — exclude the confirm password field via exact label
    this.passwordInput = page.getByLabel("Password", { exact: true });
    this.submitButton = page.getByRole("button", { name: /sign up/i });
    this.signInLink = page.getByRole("link", { name: /sign in/i });
  }

  async goto() {
    await this.page.goto("/register");
    await expect(this.submitButton).toBeVisible();
  }

  async register(name: string, email: string, password: string) {
    await this.nameInput.fill(name);
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    // Confirm password field (if present)
    const confirmInput = this.page.getByLabel("Confirm Password", {
      exact: true,
    });
    if (await confirmInput.isVisible()) {
      await confirmInput.fill(password);
    }
    await this.submitButton.click();
  }

  async registerAndWaitForApp(name: string, email: string, password: string) {
    await this.register(name, email, password);
    await this.page.waitForURL(
      (url) =>
        !url.pathname.includes("/register") && !url.pathname.includes("/login"),
      { timeout: 10_000 },
    );
  }
}
