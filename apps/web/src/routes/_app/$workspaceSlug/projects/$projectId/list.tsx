import { createFileRoute } from "@tanstack/react-router";
import { IssueList } from "@/components/issue-list/issue-list";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSearchSchema } from "@/components/filters/filter-types";

export const Route = createFileRoute(
  "/_app/$workspaceSlug/projects/$projectId/list",
)({
  validateSearch: FilterSearchSchema,
  component: ProjectListPage,
});

function ProjectListPage() {
  const { projectId, workspaceSlug } = Route.useParams();
  const search = Route.useSearch();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <FilterBar projectId={projectId} workspaceSlug={workspaceSlug} />
      <IssueList
        projectId={projectId}
        workspaceSlug={workspaceSlug}
        filters={search}
      />
    </div>
  );
}
