# Coding Conventions

## TypeScript

- Strict mode enabled everywhere (`strict: true` in all tsconfigs)
- No `any` — use `unknown` and narrow, or define a proper type
- Prefer `type` over `interface` for object shapes (interfaces for extension points)
- Shared non-API types live in `packages/types` — never duplicate them
- Zod schemas live in `packages/schemas` — infer TS types from them with `z.infer<>`
- API contract types come from `packages/contracts` — never hand-write request/response types for contracted endpoints

---

## NestJS Patterns (`apps/api`)

### Module Structure

Every feature domain is one module. The file layout is always:

```
feature/
  feature.module.ts
  feature.controller.ts
  feature.service.ts
  feature.guard.ts        (only if the feature has custom auth/permission logic)
  feature.spec.ts         (unit tests for the service)
```

### Service Pattern

- Services hold ALL business logic
- Controllers only: parse validated input, call service, return result
- Services inject `DatabaseService` (Drizzle client) via constructor DI
- Wrap multi-step writes in `db.transaction()`
- Throw NestJS `HttpException` subclasses (`NotFoundException`, `ForbiddenException`, etc.) — never return error shapes manually

### Guard Pattern

- `AuthGuard` verifies the Better Auth session cookie and attaches `req.user`
- Feature guards (e.g., `WorkspaceMemberGuard`) extend `CanActivate` and check membership via the database
- Apply guards with `@UseGuards()` at controller or handler level — prefer controller level

### Drizzle Usage

- Schema in `packages/db/src/schema/` — one file per domain table
- Query with Drizzle query builder only — no raw SQL strings
- `db.select().from(table).where(eq(table.id, id))` style
- Transactions: `db.transaction(async (tx) => { ... })`
- After schema changes: `pnpm db:generate` (creates migration file), then `pnpm db:migrate`
- Commit generated migration files to git

### Environment Variables

- Declare all env vars in `apps/api/src/config/env.schema.ts` with Zod
- Access via injected `ConfigService` only — never `process.env` in business logic files
- `.env` files are gitignored — use `.env.example` as the template

---

## ts-rest Usage

### Defining Contracts (`packages/contracts`)

```ts
// packages/contracts/src/issues.contract.ts
import { initContract } from "@ts-rest/core";
import { z } from "zod";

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

### Binding to NestJS Controllers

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

### Frontend Client

```ts
// apps/web/src/lib/api.ts
import { initQueryClient } from "@ts-rest/react-query";
import { contract } from "@planr/contracts";

export const api = initQueryClient(contract, {
  baseUrl: import.meta.env.VITE_API_URL,
  baseHeaders: {},
  credentials: "include", // send httpOnly cookies
});

// Usage in components
const { data } = api.issues.list.useQuery({ params: { workspaceId } });
```

---

## TanStack Patterns (`apps/web`)

### Router (File-Based Routing)

- Routes live in `apps/web/src/routes/` — TanStack Router generates the route tree
- Use `createFileRoute` in every route file
- Loaders prefetch data: `loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(...)`
- Type-safe navigation with `useNavigate` and `Link` — never raw `<a>` for internal links

### Query (Server State — REST-only endpoints)

- Use the ts-rest query client (`api.<resource>.<endpoint>.useQuery`) for all contracted endpoints
- Use plain `useQuery` / `useMutation` from TanStack Query for non-contracted fetches (rare)
- Query keys follow the pattern `[resource, id?, filters?]`
- Invalidate on mutation: `queryClient.invalidateQueries({ queryKey: ['issues', workspaceId] })`

### DB (Synced / Local-First State)

- Use TanStack DB for all data that ElectricSQL syncs: issues, projects, comments, members
- Define a `Collection` per synced table; Electric shape provides the sync stream
- Queries are reactive — components re-render on local data change, no polling needed
- Optimistic mutations: call `collection.insert/update/delete` directly — Electric reconciles server state

### Form

- Use `useForm` from TanStack Form for all forms
- Validate with Zod via `zodValidator` adapter
- Never use uncontrolled forms for data that gets submitted to the API

### Store (UI State)

- Use TanStack Store for global UI state (sidebar open/closed, active filters, modal state)
- Keep store atoms small and co-located with the feature that owns them
- Do not put server state in the store — that belongs in TanStack Query or DB

### Virtual

- Use TanStack Virtual for any list with potentially 50+ items (issue lists, activity feeds)

---

## Drizzle Workflow

```bash
# 1. Edit schema in packages/db/src/schema/
# 2. Generate migration
pnpm db:generate

# 3. Review generated SQL in packages/db/drizzle/
# 4. Apply to local DB
pnpm db:migrate

# 5. Explore data
pnpm db:studio
```

Always commit the generated migration files alongside the schema change.

---

## Testing Rules

### NestJS Unit Tests (Jest)

- File: `feature.spec.ts` next to the file under test
- Use `@nestjs/testing` `Test.createTestingModule()`
- Mock all dependencies — test the service in isolation
- Aim for coverage of all service methods and error branches

### React Unit Tests (Vitest + Testing Library)

- File: `Component.test.tsx` next to the component
- Render with `render()` from `@testing-library/react`
- Test user behaviour, not implementation details
- Wrap with necessary providers (Router, QueryClient) using a shared `renderWithProviders` helper

### E2E Tests (Playwright)

- Live in `apps/web/e2e/`
- Test critical user journeys: sign-up, create workspace, create issue, assign, complete
- Use `page.getByRole` / `page.getByText` selectors — avoid CSS selectors
- Run against a local Docker stack with seeded data

---

## Code Style

- Prettier handles formatting — `editor.formatOnSave` is on (see `.vscode/settings.json`)
- ESLint for lint rules — config in `packages/config/eslint/`
- No default exports in library code — named exports only (exception: React route/page components)
- Imports ordered: external → internal (`@planr/*`) → relative
- No barrel `index.ts` re-exports that import everything — only export what external consumers need
- Boolean prop names prefixed with `is`, `has`, `can`, `should`
- Event handler props named `on<Event>` (e.g., `onClose`, `onSubmit`)
- Do not commit `console.log` — use `logger.debug()` in NestJS, remove from frontend

---

## Git Conventions

- Conventional commits: `feat:`, `fix:`, `chore:`, `ci:`, `docs:`, `refactor:`, `test:`
- Scope optionally in parens: `feat(issues): add priority field`
- One logical change per commit — no "WIP" commits on main
- Never commit `.env` files
- Branch naming: `feature/<slug>`, `fix/<slug>`, `chore/<slug>`
