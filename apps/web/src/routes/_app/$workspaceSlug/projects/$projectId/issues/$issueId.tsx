import { createFileRoute } from "@tanstack/react-router";
import { IssueDetail } from "@/components/issue-detail/issue-detail";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/issues/$issueId",
)({
  component: IssueDetailPage,
});

function IssueDetailPage() {
  const { issueId, projectId, workspaceSlug } = Route.useParams();

  return (
    <IssueDetail
      issueId={issueId}
      projectId={projectId}
      workspaceSlug={workspaceSlug}
    />
  );
}
