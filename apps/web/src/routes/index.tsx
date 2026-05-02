import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: IndexPage,
});

function IndexPage() {
  return (
    <main>
      <h1>Planr</h1>
      <p>Sign in to continue.</p>
    </main>
  );
}
