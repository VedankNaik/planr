import { render, screen } from "@testing-library/react";
import { AuthPageShell } from "./auth-page-shell";

describe("AuthPageShell", () => {
  it("renders planr wordmark", () => {
    render(
      <AuthPageShell>
        <div>content</div>
      </AuthPageShell>,
    );
    expect(screen.getByText("planr")).toBeTruthy();
  });

  it("renders children", () => {
    render(
      <AuthPageShell>
        <div data-testid="child">child content</div>
      </AuthPageShell>,
    );
    expect(screen.getByTestId("child")).toBeTruthy();
  });
});
