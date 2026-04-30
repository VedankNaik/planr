# ts-rest Conventions

## Defining Contracts (`packages/contracts`)

```ts
// packages/contracts/src/issues.contract.ts
import { initContract } from "@ts-rest/core";
import { IssueSchema, CreateIssueSchema } from "@planr/schemas";

const c = initContract();

export const issuesContract = c.router({
  list: {
    method: "GET",
    path: "/workspaces/:workspaceId/issues",
    responses: { 200: z.array(IssueSchema) },
    query: z.object({ status: z.string().optional() }),
  },
  create: {
    method: "POST",
    path: "/workspaces/:workspaceId/issues",
    body: CreateIssueSchema,
    responses: { 201: IssueSchema },
  },
});
```

- Contracts import Zod schemas from `@planr/schemas` — never inline schema definitions
- Use `201` for create, `200` for read/update, `204` for delete
- Group related routes into sub-routers, combine into `appContract` in `index.ts`

## Binding to NestJS Controllers

```ts
@Controller()
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @TsRestHandler(issuesContract.list)
  async list() {
    return tsRestHandler(issuesContract.list, async ({ params, query }) => {
      const issues = await this.issuesService.list(params.workspaceId, query);
      return { status: 200, body: issues };
    });
  }
}
```

## Frontend Client

```ts
// apps/web/src/lib/api.ts
import { initQueryClient } from "@ts-rest/react-query";
import { appContract } from "@planr/contracts";

export const api = initQueryClient(appContract, {
  baseUrl: import.meta.env.VITE_API_URL,
  baseHeaders: {},
  credentials: "include", // send httpOnly cookies
});

// Usage in components
const { data } = api.issues.list.useQuery({ params: { workspaceId } });
```

- All API calls go through the ts-rest query client — never raw `fetch()`
- TypeScript errors on both sides if contract diverges from implementation
