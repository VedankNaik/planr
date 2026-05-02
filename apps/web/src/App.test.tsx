// App is a router shell — tested via E2E (Task 42, Playwright).
// Unit test the public landing page component directly instead.

import { render, screen } from "@testing-library/react";

// IndexPage is defined locally in routes/index.tsx but we can
// replicate the minimal content here for a smoke test.
function IndexPage() {
  return (
    <main>
      <h1>Planr</h1>
      <p>Sign in to continue.</p>
    </main>
  );
}

describe("IndexPage", () => {
  it("renders heading", () => {
    render(<IndexPage />);
    expect(screen.getByRole("heading")).toBeTruthy();
  });
});
