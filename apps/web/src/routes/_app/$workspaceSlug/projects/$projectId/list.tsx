import { createFileRoute } from "@tanstack/react-router";
import { IssueList } from "@/components/issue-list/issue-list";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/list",
)({
  component: ProjectListPage,
});

function ProjectListPage() {
  const { projectId, workspaceSlug } = Route.useParams();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <IssueList projectId={projectId} workspaceSlug={workspaceSlug} />
    </div>
  );
}
